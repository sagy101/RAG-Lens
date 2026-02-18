from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any
import re
import uuid

import numpy as np
from rank_bm25 import BM25Okapi

WORD_RE = re.compile(r"[A-Za-z0-9]+")


def tokenize(text: str) -> list[str]:
    return WORD_RE.findall(text.lower())


def approx_token_count(text: str) -> int:
    return max(1, len(text.split()))


@dataclass
class Document:
    id: str
    title: str
    text: str
    source: str
    token_count: int
    metadata: dict[str, Any]


@dataclass
class Chunk:
    id: str
    doc_id: str
    text: str
    token_count: int
    order: int
    metadata: dict[str, Any]


class RagStore:
    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        self.documents: list[Document] = []
        self.chunks: list[Chunk] = []
        self.embeddings: list[np.ndarray] = []
        self._bm25: BM25Okapi | None = None
        self._tokenized_chunks: list[list[str]] = []
        self.last_ingest: datetime | None = None

    def add_document(self, title: str, text: str, source: str, metadata: dict[str, Any]) -> Document:
        doc_id = uuid.uuid4().hex
        doc = Document(
            id=doc_id,
            title=title,
            text=text,
            source=source,
            token_count=approx_token_count(text),
            metadata=metadata,
        )
        self.documents.append(doc)
        return doc

    def add_chunks(self, doc: Document, chunks: list[str], metadata: dict[str, Any]) -> list[Chunk]:
        chunk_objs: list[Chunk] = []
        for idx, chunk_text in enumerate(chunks):
            chunk_objs.append(
                Chunk(
                    id=uuid.uuid4().hex,
                    doc_id=doc.id,
                    text=chunk_text,
                    token_count=approx_token_count(chunk_text),
                    order=idx,
                    metadata=metadata,
                )
            )
        self.chunks.extend(chunk_objs)
        return chunk_objs

    def add_embeddings(self, embeddings: list[list[float]]) -> None:
        for embedding in embeddings:
            self.embeddings.append(np.array(embedding, dtype=np.float32))

    def rebuild_bm25(self) -> None:
        self._tokenized_chunks = [tokenize(chunk.text) for chunk in self.chunks]
        self._bm25 = BM25Okapi(self._tokenized_chunks) if self._tokenized_chunks else None

    def set_ingest_time(self) -> None:
        self.last_ingest = datetime.utcnow()

    @property
    def bm25(self) -> BM25Okapi | None:
        return self._bm25

    @property
    def tokenized_chunks(self) -> list[list[str]]:
        return self._tokenized_chunks

    def stats(self) -> dict[str, Any]:
        return {
            "doc_count": len(self.documents),
            "chunk_count": len(self.chunks),
            "token_count": sum(doc.token_count for doc in self.documents),
            "last_ingest": self.last_ingest.isoformat() + "Z" if self.last_ingest else None,
        }
