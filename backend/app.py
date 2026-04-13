"""
FastAPI backend for RAG Lens.

Endpoints:
  GET  /api/status  - corpus stats
  POST /api/ingest  - upload + ingest docs
  POST /api/ask     - run retrieval + LLM
  POST /api/clear   - reset corpus
"""
from __future__ import annotations

import io
import logging
import os
import time
from typing import Any

import numpy as np
from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pypdf import PdfReader

from config import (
    AUTO_RULE_THRESHOLD,
    CHUNK_OVERLAP,
    CHUNK_SIZE,
    CONTEXT_BUDGET,
    DEFAULT_TOP_K,
    RERANK_CANDIDATES,
    RERANKER_MODEL,
)
from ollama_client import embed_texts, generate_completion
from rag_store import RagStore, tokenize
from reranker import rerank_scores

logger = logging.getLogger("rag-lens")
logging.basicConfig(level=logging.INFO)


class _SuppressExternalPolling(logging.Filter):
    """Drop uvicorn access-log lines for paths our app doesn't serve."""
    def filter(self, record: logging.LogRecord) -> bool:
        return "/api/runs/" not in record.getMessage()


app = FastAPI(title="RAG Lens API")


@app.on_event("startup")
async def _apply_log_filters():
    logging.getLogger("uvicorn.access").addFilter(_SuppressExternalPolling())

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

store = RagStore()

DEMO_DIR = os.path.join(os.path.dirname(__file__), "..", "demo_data")

SYSTEM_PROMPT = (
    "You are RAG Lens, a helpful assistant explaining answers using provided context. "
    "Use only the context snippets. If the answer is not in the context, say you don't know. "
    "Return a concise answer and a short summary of supporting points."
)

ANSWER_TAG = "ANSWER:"
SUMMARY_TAG = "SUMMARY:"

ANSWER_TEMPLATE = (
    "Context:\n{context}\n\n"
    "Question: {question}\n\n"
    "Respond in this format:\n"
    "ANSWER: <concise answer>\n"
    "SUMMARY: <1-3 short bullets explaining which context items support the answer>"
)


class IngestResponse(BaseModel):
    status: str
    stats: dict[str, Any]
    files: list[str]
    chunk_size: int
    chunk_overlap: int


class AskRequest(BaseModel):
    query: str = Field(..., min_length=2)
    search_mode: str = "auto"  # auto|bm25|semantic|hybrid|mmr
    auto_mode: str = "rule"    # rule|llm
    top_k: int = DEFAULT_TOP_K
    context_budget: int = CONTEXT_BUDGET
    use_reranker: bool = False


class AskResponse(BaseModel):
    query: str
    search_mode: str
    auto_mode: str
    decision: dict[str, Any]
    rankings: dict[str, list[dict[str, Any]]]
    reranker: dict[str, Any] | None = None
    chunks: list[dict[str, Any]]
    context: dict[str, Any]
    prompt: dict[str, Any]
    answer: str
    reasoning_summary: list[str]
    timings: dict[str, float]
    query_expansion: dict[str, Any] | None = None


class ClearResponse(BaseModel):
    status: str


def _read_pdf(content: bytes) -> str:
    reader = PdfReader(io.BytesIO(content))
    pages = []
    for page in reader.pages:
        text = page.extract_text() or ""
        pages.append(text)
    return "\n".join(pages)


def _read_text_from_upload(file: UploadFile, content: bytes) -> str:
    if file.filename.lower().endswith(".pdf"):
        return _read_pdf(content)
    return content.decode("utf-8", errors="ignore")


def _chunk_text(text: str, chunk_size: int, overlap: int) -> list[str]:
    words = text.split()
    if not words:
        return []
    chunks = []
    start = 0
    while start < len(words):
        end = min(start + chunk_size, len(words))
        chunk = " ".join(words[start:end])
        if chunk:
            chunks.append(chunk)
        if end == len(words):
            break
        start = max(0, end - overlap)
    return chunks


def _load_demo_files() -> list[tuple[str, str]]:
    if not os.path.isdir(DEMO_DIR):
        return []
    files = []
    for fname in sorted(os.listdir(DEMO_DIR)):
        if not fname.lower().endswith((".txt", ".md", ".pdf")):
            continue
        path = os.path.join(DEMO_DIR, fname)
        with open(path, "rb") as f:
            content = f.read()
        if fname.lower().endswith(".pdf"):
            text = _read_pdf(content)
        else:
            text = content.decode("utf-8", errors="ignore")
        files.append((fname, text))
    return files


async def _collect_documents(
    use_demo: bool,
    files: list[UploadFile] | None,
) -> tuple[list[tuple[Any, str]], list[str]]:
    docs_added: list[tuple[Any, str]] = []
    ingested_files: list[str] = []

    if use_demo:
        for fname, text in _load_demo_files():
            if not text.strip():
                continue
            doc = store.add_document(fname, text, source="demo", metadata={"filename": fname})
            docs_added.append((doc, text))
            ingested_files.append(fname)

    if files:
        for file in files:
            content = await file.read()
            text = _read_text_from_upload(file, content)
            if not text.strip():
                continue
            doc = store.add_document(file.filename, text, source="upload", metadata={"filename": file.filename})
            docs_added.append((doc, text))
            ingested_files.append(file.filename)

    return docs_added, ingested_files


async def _index_documents(docs_added: list[tuple[Any, str]]) -> None:
    all_chunk_texts: list[str] = []
    for doc, text in docs_added:
        chunks = _chunk_text(text, CHUNK_SIZE, CHUNK_OVERLAP)
        store.add_chunks(doc, chunks, metadata={"doc_title": doc.title})
        all_chunk_texts.extend(chunks)

    if not all_chunk_texts:
        return

    try:
        embeddings = await embed_texts(all_chunk_texts)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Ollama embedding failed: {exc}") from exc
    store.add_embeddings(embeddings)
    store.rebuild_bm25()
    store.set_ingest_time()


def _cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
    denom = (np.linalg.norm(a) * np.linalg.norm(b))
    if denom == 0:
        return 0.0
    return float(np.dot(a, b) / denom)


def _normalize(scores: list[float]) -> list[float]:
    if not scores:
        return []
    min_score = min(scores)
    max_score = max(scores)
    if max_score - min_score < 1e-6:
        return [0.0 for _ in scores]
    return [(s - min_score) / (max_score - min_score) for s in scores]


def _select_mode_rule(query: str) -> str:
    tokens = tokenize(query)
    if any(ch in query for ch in ('"', "'")) or len(tokens) <= 3:
        return "bm25"
    if any(word in query.lower() for word in ("why", "how", "explain", "summarize")):
        return "semantic"
    if len(tokens) >= AUTO_RULE_THRESHOLD:
        return "hybrid"
    return "semantic"


async def _select_mode_llm(query: str) -> str:
    prompt = (
        "Choose best retrieval mode for the query. "
        "Options: bm25, semantic, hybrid, mmr. Respond with just one word.\n"
        f"Query: {query}"
    )
    response = await generate_completion(prompt, system="You are a search mode classifier.")
    response = response.strip().lower()
    for mode in ("bm25", "semantic", "hybrid", "mmr"):
        if mode in response:
            return mode
    return "semantic"


async def _expand_query(query: str) -> dict[str, Any]:
    """Use the LLM to expand/rewrite the query for better retrieval."""
    prompt = (
        "Rewrite the following search query to improve retrieval. "
        "Add relevant synonyms, related terms, and rephrase for clarity. "
        "Return ONLY the rewritten query, nothing else.\n\n"
        f"Original query: {query}\n"
        "Rewritten query:"
    )
    try:
        expanded = await generate_completion(prompt, system="You are a search query optimizer.")
        expanded = expanded.strip().strip('"')
        original_terms = set(query.lower().split())
        expanded_terms = set(expanded.lower().split())
        added_terms = list(expanded_terms - original_terms)
        return {
            "original": query,
            "expanded": expanded,
            "added_terms": added_terms[:10],
        }
    except Exception:
        return {
            "original": query,
            "expanded": query,
            "added_terms": [],
        }


def _build_prompt(question: str, context_blocks: list[dict[str, Any]]) -> tuple[str, str, str]:
    context_parts = []
    for idx, chunk in enumerate(context_blocks, start=1):
        label = f"[{idx}] {chunk['title']}"
        context_parts.append(f"{label}\n{chunk['text']}")
    context_text = "\n\n".join(context_parts) if context_parts else "(no context)"
    user_prompt = ANSWER_TEMPLATE.format(context=context_text, question=question)
    return SYSTEM_PROMPT, user_prompt, context_text


def _parse_response(text: str) -> tuple[str, list[str]]:
    answer = text.strip()
    summary: list[str] = []
    if SUMMARY_TAG in text:
        before, after = text.split(SUMMARY_TAG, 1)
        answer = before.replace(ANSWER_TAG, "").strip()
        for line in after.splitlines():
            line = line.strip().lstrip("-*").strip()
            if line:
                summary.append(line)
    elif text.startswith(ANSWER_TAG):
        answer = text.replace(ANSWER_TAG, "").strip()
    return answer, summary


def _rank_scores(chunk_ids: list[str], scores: list[float]) -> list[dict[str, Any]]:
    indexed = list(enumerate(scores))
    indexed.sort(key=lambda x: x[1], reverse=True)
    return [
        {"chunk_id": chunk_ids[i], "score": float(score), "rank": rank + 1}
        for rank, (i, score) in enumerate(indexed)
    ]


def _mmr_rankings(
    chunk_ids: list[str],
    embeddings: list[np.ndarray],
    semantic_scores: list[float],
    top_k: int,
    lambda_mult: float = 0.7,
) -> list[dict[str, Any]]:
    if not embeddings:
        return []
    selected: list[int] = []
    candidates = list(range(len(embeddings)))
    rankings: list[dict[str, Any]] = []
    while candidates and len(selected) < top_k:
        best_idx = None
        best_score = -1e9
        for idx in candidates:
            sim_to_query = semantic_scores[idx]
            sim_to_selected = 0.0
            if selected:
                sim_to_selected = max(
                    _cosine_similarity(embeddings[idx], embeddings[s]) for s in selected
                )
            mmr_score = lambda_mult * sim_to_query - (1 - lambda_mult) * sim_to_selected
            if mmr_score > best_score:
                best_score = mmr_score
                best_idx = idx
        if best_idx is None:
            break
        selected.append(best_idx)
        candidates.remove(best_idx)
        rankings.append(
            {"chunk_id": chunk_ids[best_idx], "score": float(best_score), "rank": len(selected)}
        )
    return rankings


def _rule_reason(query: str) -> str:
    tokens = tokenize(query)
    if any(ch in query for ch in ('"', "'")) or len(tokens) <= 3:
        return "short_or_exact_phrase"
    if any(word in query.lower() for word in ("why", "how", "explain", "summarize")):
        return "abstract_question"
    if len(tokens) >= AUTO_RULE_THRESHOLD:
        return "long_query"
    return "default_semantic"


async def _resolve_mode(
    requested_mode: str,
    auto_mode: str,
    query: str,
    available_modes: set[str],
) -> tuple[str, dict[str, Any]]:
    decision = {"requested": requested_mode, "strategy": "manual", "reason": "user_selected"}
    selected_mode = requested_mode
    if requested_mode == "auto":
        decision["strategy"] = auto_mode
        if auto_mode == "llm":
            try:
                selected_mode = await _select_mode_llm(query)
                decision["reason"] = "llm_classifier"
            except Exception:
                selected_mode = _select_mode_rule(query)
                decision["reason"] = "llm_failed_fallback"
        else:
            selected_mode = _select_mode_rule(query)
            decision["reason"] = _rule_reason(query)
    if selected_mode not in available_modes:
        selected_mode = "semantic"
        decision["reason"] = "fallback_semantic"
    decision["selected"] = selected_mode
    return selected_mode, decision


def _select_context_blocks(
    ranking: list[dict[str, Any]],
    chunk_map: dict[str, Any],
    doc_titles: dict[str, str],
    top_k: int,
    budget: int,
) -> tuple[list[dict[str, Any]], int]:
    context_blocks: list[dict[str, Any]] = []
    token_count = 0
    for item in ranking:
        chunk = chunk_map.get(item["chunk_id"])
        if not chunk:
            continue
        if token_count + chunk.token_count > budget:
            continue
        token_count += chunk.token_count
        context_blocks.append({
            "id": chunk.id,
            "doc_id": chunk.doc_id,
            "title": doc_titles.get(chunk.doc_id, "Untitled"),
            "text": chunk.text,
            "token_count": chunk.token_count,
        })
        if len(context_blocks) >= top_k:
            break
    return context_blocks, token_count


def _build_chunks_payload(
    chunks: list[Any],
    doc_titles: dict[str, str],
    scores: dict[str, list[float]],
    rerank_scores_list: list[float] | None = None,
) -> list[dict[str, Any]]:
    payload = []
    for idx, chunk in enumerate(chunks):
        rerank_score = None
        if rerank_scores_list is not None and idx < len(rerank_scores_list):
            rerank_score = float(rerank_scores_list[idx])
        payload.append({
            "id": chunk.id,
            "doc_id": chunk.doc_id,
            "title": doc_titles.get(chunk.doc_id, "Untitled"),
            "text": chunk.text,
            "token_count": chunk.token_count,
            "scores": {
                "bm25": float(scores["bm25"][idx]),
                "semantic": float(scores["semantic"][idx]),
                "hybrid": float(scores["hybrid"][idx]),
                "reranker": rerank_score,
            },
        })
    return payload


def _apply_reranker(
    query: str,
    ranking: list[dict[str, Any]],
    chunk_map: dict[str, Any],
    candidate_count: int,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    if not ranking:
        return ranking, []
    top_candidates = ranking[:candidate_count]
    passages = [chunk_map[item["chunk_id"]].text for item in top_candidates]
    scores = rerank_scores(query, passages)
    reranked = []
    for item, score in zip(top_candidates, scores):
        reranked.append({
            "chunk_id": item["chunk_id"],
            "score": float(score),
        })
    reranked.sort(key=lambda x: x["score"], reverse=True)
    reordered = []
    for idx, item in enumerate(reranked, start=1):
        reordered.append({
            "chunk_id": item["chunk_id"],
            "score": item["score"],
            "rank": idx,
        })
    return reordered, reranked


@app.get("/api/status")
def status() -> dict[str, Any]:
    return {
        "status": "ok",
        "stats": store.stats(),
        "chunk_size": CHUNK_SIZE,
        "chunk_overlap": CHUNK_OVERLAP,
        "context_budget": CONTEXT_BUDGET,
        "reranker_model": RERANKER_MODEL,
        "rerank_candidates": RERANK_CANDIDATES,
        "demo_files": [f for f, _ in _load_demo_files()],
    }


@app.get("/api/chunks")
def get_chunks() -> list[dict[str, Any]]:
    """Return all stored chunks with text for overlap visualization."""
    doc_titles = {doc.id: doc.title for doc in store.documents}
    return [
        {
            "id": chunk.id,
            "doc_id": chunk.doc_id,
            "title": doc_titles.get(chunk.doc_id, "Untitled"),
            "text": chunk.text,
            "token_count": chunk.token_count,
        }
        for chunk in store.chunks
    ]


@app.post("/api/clear", response_model=ClearResponse)
def clear() -> ClearResponse:
    store.reset()
    return ClearResponse(status="cleared")


@app.post("/api/ingest", response_model=IngestResponse)
async def ingest(
    use_demo: bool = Form(False),
    reset: bool = Form(True),
    files: list[UploadFile] | None = File(default=None),
) -> IngestResponse:
    if reset:
        store.reset()
    docs_added, ingested_files = await _collect_documents(use_demo, files)
    await _index_documents(docs_added)

    return IngestResponse(
        status="ok",
        stats=store.stats(),
        files=ingested_files,
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP,
    )


@app.post("/api/ask", response_model=AskResponse)
async def ask(payload: AskRequest) -> AskResponse:
    if not store.chunks:
        raise HTTPException(status_code=400, detail="No documents ingested")

    start_time = time.perf_counter()

    query = payload.query.strip()
    auto_mode = payload.auto_mode
    requested_mode = payload.search_mode

    query_tokens = tokenize(query)

    query_expansion_data = await _expand_query(query)

    embeddings_start = time.perf_counter()
    try:
        query_embedding_list = await embed_texts([query])
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Ollama embedding failed: {exc}") from exc
    query_embedding = np.array(query_embedding_list[0], dtype=np.float32)
    embed_time = time.perf_counter() - embeddings_start

    retrieval_start = time.perf_counter()
    if store.bm25:
        bm25_scores = list(store.bm25.get_scores(query_tokens))
    else:
        bm25_scores = [0.0 for _ in store.chunks]

    semantic_scores = [_cosine_similarity(query_embedding, emb) for emb in store.embeddings]
    bm25_norm = _normalize(bm25_scores)
    semantic_norm = _normalize(semantic_scores)
    hybrid_scores = [0.45 * b + 0.55 * s for b, s in zip(bm25_norm, semantic_norm)]
    retrieve_time = time.perf_counter() - retrieval_start

    chunk_ids = [chunk.id for chunk in store.chunks]
    rankings = {
        "bm25": _rank_scores(chunk_ids, bm25_scores),
        "semantic": _rank_scores(chunk_ids, semantic_scores),
        "hybrid": _rank_scores(chunk_ids, hybrid_scores),
    }
    rankings["mmr"] = _mmr_rankings(chunk_ids, store.embeddings, semantic_scores, payload.top_k)

    selected_mode, decision = await _resolve_mode(
        requested_mode,
        auto_mode,
        query,
        set(rankings.keys()),
    )

    selected_ranking = rankings[selected_mode]
    chunk_map = {chunk.id: chunk for chunk in store.chunks}
    doc_titles = {doc.id: doc.title for doc in store.documents}

    reranker_payload = None
    rerank_scores_list: list[float] | None = None
    if payload.use_reranker:
        try:
            reranked, rerank_raw = _apply_reranker(
                query,
                selected_ranking,
                chunk_map,
                RERANK_CANDIDATES,
            )
            selected_ranking = reranked + selected_ranking[len(reranked):]
            reranker_payload = {
                "enabled": True,
                "candidate_count": min(RERANK_CANDIDATES, len(rerank_raw)),
                "before": rankings[selected_mode][:len(reranked)],
                "after": reranked,
                "scores": rerank_raw,
            }
            rerank_scores_list = [0.0 for _ in store.chunks]
            for item in rerank_raw:
                chunk_id = item["chunk_id"]
                idx = chunk_ids.index(chunk_id)
                rerank_scores_list[idx] = float(item["score"])
        except Exception as exc:
            reranker_payload = {"enabled": False, "error": str(exc)}
    context_blocks, context_token_count = _select_context_blocks(
        selected_ranking,
        chunk_map,
        doc_titles,
        payload.top_k,
        payload.context_budget,
    )

    total_tokens = sum(chunk.token_count for chunk in store.chunks)
    savings_pct = 0.0
    if total_tokens:
        savings_pct = max(0.0, 1 - (context_token_count / total_tokens))

    system_prompt, user_prompt, context_text = _build_prompt(query, context_blocks)

    llm_start = time.perf_counter()
    try:
        raw_answer = await generate_completion(user_prompt, system=system_prompt)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Ollama generation failed: {exc}") from exc
    llm_time = time.perf_counter() - llm_start

    answer, summary = _parse_response(raw_answer)

    score_pack = {
        "bm25": bm25_scores,
        "semantic": semantic_scores,
        "hybrid": hybrid_scores,
    }
    chunks_payload = _build_chunks_payload(store.chunks, doc_titles, score_pack, rerank_scores_list)

    total_time = time.perf_counter() - start_time

    return AskResponse(
        query=query,
        search_mode=selected_mode,
        auto_mode=auto_mode,
        decision=decision,
        rankings=rankings,
        reranker=reranker_payload,
        chunks=chunks_payload,
        context={
            "selected_ids": [c["id"] for c in context_blocks],
            "token_count": context_token_count,
            "budget": payload.context_budget,
            "total_tokens": total_tokens,
            "savings_pct": round(savings_pct * 100, 1),
            "blocks": context_blocks,
        },
        prompt={
            "system": system_prompt,
            "user": user_prompt,
            "context": context_text,
        },
        answer=answer,
        reasoning_summary=summary,
        timings={
            "embedding_s": round(embed_time, 3),
            "retrieve_s": round(retrieve_time, 3),
            "llm_s": round(llm_time, 3),
            "total_s": round(total_time, 3),
        },
        query_expansion=query_expansion_data,
    )
