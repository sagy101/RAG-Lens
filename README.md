# RAG Lens

**Interactive RAG Pipeline Visualizer -- see every step of Retrieval-Augmented Generation in real time.**

RAG Lens breaks open the "black box" of RAG. Watch documents get chunked and embedded, compare BM25 vs. semantic vs. hybrid search in a live vector space, see a cross-encoder reranker reshuffle results, and inspect exactly what context reaches the LLM -- all running **100% locally** with **Ollama**.

Built for presentations, demos, and teaching.

## Pipeline Walkthrough

RAG Lens is a **5-tab pipeline visualizer**. Each tab is a full-screen, animated stage:

### 1. Ingest

Documents flow through **Chunker → Embedder → Vector Store** with a rich animation: text is visually split, chunks enter the embedding model, vectors emerge and fly into a 2D vector space. Speed ramps from slow (~12s for the first doc) to fast (~1.5s). Chunk overlap visualization shows shared text at boundaries.

<p align="center"><img src="screenshots/ingest.png" width="720" alt="Ingest tab" /></p>

*Corpus loaded — documents, chunks, and vector space at a glance.*

<p align="center"><img src="screenshots/ingest_anim.png" width="720" alt="Ingestion animation" /></p>

*Live animation — each document flows through chunking → embedding → vector storage.*

### 2. Retrieve

Switch between **BM25** (keyword matches), **Semantic** (KNN in vector space), **Hybrid** (dual scores), **MMR** (diversity), and **Compare** (side-by-side rank shifts between any two modes). Query expansion panel shows LLM-rewritten query with highlighted new terms. Relevance feedback thumbs let you boost/penalize chunks live.

<p align="center"><img src="screenshots/search.png" width="720" alt="Search - BM25 view" /></p>

*BM25 keyword search — matching terms highlighted, ranked by TF-IDF scores.*

<p align="center"><img src="screenshots/search_semantic.png" width="720" alt="Search - Semantic view" /></p>

*Semantic search — nearest neighbors in embedding space with radius visualization.*

### 3. Rerank

Before/After columns with animated Bezier curves showing how a cross-encoder reshuffles rankings. Score deltas and "truncated" badges for items below top-K.

<p align="center"><img src="screenshots/rerank.png" width="720" alt="Rerank tab" /></p>

### 4. Context

Budget fill bar with colored segments per chunk. See exactly how chunks pack into the context window and what percentage of the corpus is skipped.

<p align="center"><img src="screenshots/context.png" width="720" alt="Context tab" /></p>

### 5. Answer

Query at the top, source chunks on the left with relevance bars, connection lines to the AI answer panel, and reasoning steps below.

<p align="center"><img src="screenshots/answer.png" width="720" alt="Answer tab" /></p>

## Architecture

```
Input Documents (TXT / MD / PDF)
     |
[Chunker] ──> word-level splitting with overlap
     |
[Embedder] ──> nomic-embed-text (Ollama)
     |
[BM25 Index] + [Vector Store] (in-memory NumPy)
     |
Query ──> [Auto Mode Selector] (rule-based or LLM-picked)
               |
          [BM25 | Semantic | Hybrid | MMR] retrieval
               |
          Top-K candidates
               |
          [Cross-Encoder Reranker] (optional)
               |
          [Context Window Packing] ──> token budget enforcement
               |
          [Prompt Builder] ──> system + context + user
               |
          [Local LLM] (qwen2.5:0.5b-instruct) ──> Answer + Reasoning
```

**Models** (all local, no API keys):
- **LLM**: `qwen2.5:0.5b-instruct` via Ollama
- **Embeddings**: `nomic-embed-text` via Ollama
- **Reranker**: `cross-encoder/ms-marco-MiniLM-L-6-v2` via SentenceTransformers

## Quick Start

### Prerequisites

- **Python 3.10+** and **Node.js 18+**
- **Homebrew** (macOS) -- used to auto-install Ollama if missing

### One-command start

```bash
git clone https://github.com/sagy101/rag-lens.git
cd rag-lens
make install   # installs Ollama + models, Python venv, npm deps
make dev       # starts Ollama, backend (:8000), frontend (:5174)
```

`make install` automatically:
1. Installs **Ollama** via Homebrew (if not already installed)
2. Pulls **qwen2.5:0.5b-instruct** and **nomic-embed-text** models
3. Creates a Python venv and installs backend dependencies
4. Runs `npm install` for the frontend

Open **http://localhost:5174** -- load the demo corpus, ask a question, and click through the 5 pipeline tabs.

### Manual Setup

```bash
# 1. Backend
python3 -m venv backend/.venv
source backend/.venv/bin/activate
pip install -r backend/requirements.txt
cd backend && uvicorn app:app --reload --port 8000

# 2. Frontend (in a new terminal)
cd frontend
npm install
npm run dev
```

## Configuration

Copy `.env.example` to `.env` to override defaults:

```ini
OLLAMA_URL=http://localhost:11434
OLLAMA_LLM_MODEL=qwen2.5:0.5b-instruct
OLLAMA_EMBED_MODEL=nomic-embed-text
CHUNK_SIZE=180
CHUNK_OVERLAP=40
CONTEXT_BUDGET=800
RERANKER_MODEL=cross-encoder/ms-marco-MiniLM-L-6-v2
RERANK_CANDIDATES=8
```

## Controls

All controls live in the **Ingest tab** left panel:

- **Search mode**: Auto / BM25 / Semantic / Hybrid / MMR
- **Auto selector**: Rule-based or LLM-picked mode
- **Reranker toggle**: Enable/disable cross-encoder rescoring
- **Top-K**: Number of chunks to retrieve (3-10)
- **Context budget**: Max tokens for the context window (300-1600)
- **Prompt presets**: Quick-fill queries for different demo domains

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Python 3.12, FastAPI, NumPy |
| **Search** | Rank-BM25, Cosine similarity, MMR |
| **Reranker** | SentenceTransformers CrossEncoder |
| **LLM / Embed** | Ollama (100% local inference) |
| **Frontend** | React 19, TypeScript, Vite 7, TailwindCSS 4 |
| **Animations** | Framer Motion |
| **Theme** | Dark UI, full-viewport tabs, no scrolling |

## Project Structure

```
rag-lens/
├── backend/
│   ├── app.py             # FastAPI server, RAG pipeline, all endpoints
│   ├── config.py          # Environment config
│   ├── rag_store.py       # Document/chunk storage, BM25 index
│   ├── reranker.py        # Cross-encoder reranker
│   ├── ollama_client.py   # Ollama embedding + generation
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.tsx        # Tab-based shell with 5 pipeline stages
│   │   ├── components/
│   │   │   ├── IngestViz.tsx   # Animated ingestion pipeline
│   │   │   ├── SearchViz.tsx   # BM25/Semantic/Hybrid/MMR/Compare visuals
│   │   │   ├── QueryExpansionPanel.tsx  # LLM query rewriting viz
│   │   │   ├── ChunkOverlapPanel.tsx    # Chunk boundary overlap viz
│   │   │   ├── RerankViz.tsx   # Before/after reranking animation
│   │   │   ├── ContextViz.tsx  # Context budget packing
│   │   │   └── AnswerViz.tsx   # LLM answer + reasoning
│   │   └── lib/api.ts     # API client + types
│   └── ...
├── demo_data/             # 20 multi-domain demo documents
├── Makefile               # install, dev, clean
└── README.md
```

## License

[MIT](LICENSE)
