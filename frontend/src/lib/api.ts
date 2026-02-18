export type SearchMode = "auto" | "bm25" | "semantic" | "hybrid" | "mmr";
export type AutoMode = "rule" | "llm";

export interface CorpusStats {
  doc_count: number;
  chunk_count: number;
  token_count: number;
  last_ingest: string | null;
}

export interface StatusResponse {
  status: string;
  stats: CorpusStats;
  chunk_size: number;
  chunk_overlap: number;
  context_budget: number;
  reranker_model?: string;
  rerank_candidates?: number;
  demo_files: string[];
}

export interface IngestResponse {
  status: string;
  stats: CorpusStats;
  files: string[];
  chunk_size: number;
  chunk_overlap: number;
}

export interface RankingItem {
  chunk_id: string;
  score: number;
  rank: number;
}

export interface ChunkSummary {
  id: string;
  doc_id: string;
  title: string;
  text: string;
  token_count: number;
  scores: {
    bm25: number;
    semantic: number;
    hybrid: number;
    reranker?: number | null;
  };
}

export interface ContextBlock {
  id: string;
  doc_id: string;
  title: string;
  text: string;
  token_count: number;
}

export interface ContextInfo {
  selected_ids: string[];
  token_count: number;
  budget: number;
  total_tokens: number;
  savings_pct: number;
  blocks: ContextBlock[];
}

export interface PromptInfo {
  system: string;
  user: string;
  context: string;
}

export interface QueryExpansion {
  original: string;
  expanded: string;
  added_terms: string[];
}

export interface AskResponse {
  query: string;
  search_mode: SearchMode;
  auto_mode: AutoMode;
  decision: {
    requested: SearchMode;
    strategy: AutoMode | "manual";
    reason: string;
    selected: SearchMode;
  };
  rankings: Record<string, RankingItem[]>;
  reranker?: {
    enabled: boolean;
    candidate_count?: number;
    before?: RankingItem[];
    after?: RankingItem[];
    scores?: { chunk_id: string; score: number }[];
    error?: string;
  } | null;
  chunks: ChunkSummary[];
  context: ContextInfo;
  prompt: PromptInfo;
  answer: string;
  reasoning_summary: string[];
  timings: {
    embedding_s: number;
    retrieve_s: number;
    llm_s: number;
    total_s: number;
  };
  query_expansion?: QueryExpansion | null;
}

export interface AskRequest {
  query: string;
  search_mode: SearchMode;
  auto_mode: AutoMode;
  top_k: number;
  context_budget: number;
  use_reranker: boolean;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, options);
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || "Request failed");
  }
  return response.json();
}

export async function fetchStatus(): Promise<StatusResponse> {
  return request("/api/status");
}

export async function clearCorpus(): Promise<void> {
  await request("/api/clear", { method: "POST" });
}

export async function ingestDemo(reset = true): Promise<IngestResponse> {
  const form = new FormData();
  form.append("use_demo", "true");
  form.append("reset", String(reset));
  return request("/api/ingest", { method: "POST", body: form });
}

export async function ingestFiles(files: File[], reset = true): Promise<IngestResponse> {
  const form = new FormData();
  form.append("use_demo", "false");
  form.append("reset", String(reset));
  files.forEach((file) => form.append("files", file));
  return request("/api/ingest", { method: "POST", body: form });
}

export async function fetchChunks(): Promise<ChunkSummary[]> {
  return request("/api/chunks");
}

export async function askQuestion(payload: AskRequest): Promise<AskResponse> {
  return request("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
