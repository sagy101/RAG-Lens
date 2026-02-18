# Agentic RAG Notes - Strategy Snapshot

Agents use retrieval to ground planning and tool selection. A common pattern is **plan -> retrieve -> reason -> act -> verify**, where each retrieval step updates the working context and prevents hallucination.

In practice, agents often run *multiple searches* in parallel:
- Keyword search for exact constraints or API details
- Semantic search for conceptual context and examples
- Hybrid scoring to balance recall and precision

Once results return, agents may apply MMR-style filtering to diversify sources, then pack the final context into a token budget. The final answer should reference the highest-signal snippets and include a short evidence summary.
