from __future__ import annotations

import asyncio
from typing import Any

import httpx

from config import OLLAMA_EMBED_MODEL, OLLAMA_LLM_MODEL, OLLAMA_URL


async def _post_json(path: str, payload: dict[str, Any]) -> dict[str, Any]:
    async with httpx.AsyncClient(base_url=OLLAMA_URL, timeout=120) as client:
        response = await client.post(path, json=payload)
        response.raise_for_status()
        return response.json()


async def embed_texts(texts: list[str], concurrency: int = 4) -> list[list[float]]:
    semaphore = asyncio.Semaphore(concurrency)

    async def _embed_one(text: str) -> list[float]:
        async with semaphore:
            data = await _post_json("/api/embeddings", {"model": OLLAMA_EMBED_MODEL, "prompt": text})
            return data["embedding"]

    tasks = [asyncio.create_task(_embed_one(text)) for text in texts]
    return await asyncio.gather(*tasks)


async def generate_completion(prompt: str, system: str | None = None) -> str:
    payload: dict[str, Any] = {
        "model": OLLAMA_LLM_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {"temperature": 0.2},
    }
    if system:
        payload["system"] = system
    data = await _post_json("/api/generate", payload)
    return data.get("response", "")
