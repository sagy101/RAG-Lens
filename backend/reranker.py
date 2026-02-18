from __future__ import annotations

from sentence_transformers import CrossEncoder

from config import RERANKER_MODEL

_reranker: CrossEncoder | None = None


def get_reranker() -> CrossEncoder:
    global _reranker
    if _reranker is None:
        _reranker = CrossEncoder(RERANKER_MODEL)
    return _reranker


def rerank_scores(query: str, passages: list[str]) -> list[float]:
    model = get_reranker()
    pairs: list[list[str]] = [[query, passage] for passage in passages]
    scores = model.predict(pairs)
    return [float(score) for score in scores]
