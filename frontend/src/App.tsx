import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { AskResponse, AutoMode, ChunkSummary, SearchMode, StatusResponse } from "./lib/api";
import {
  askQuestion,
  clearCorpus,
  fetchChunks,
  fetchStatus,
  ingestDemo,
  ingestFiles,
} from "./lib/api";
import IngestViz from "./components/IngestViz";
import SearchViz from "./components/SearchViz";
import RerankViz from "./components/RerankViz";
import ContextViz from "./components/ContextViz";
import AnswerViz from "./components/AnswerViz";

type Tab = "ingest" | "search" | "rerank" | "context" | "answer";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "ingest", label: "Ingest", icon: "1" },
  { id: "search", label: "Retrieve", icon: "2" },
  { id: "rerank", label: "Rerank", icon: "3" },
  { id: "context", label: "Context", icon: "4" },
  { id: "answer", label: "Answer", icon: "5" },
];

const SEARCH_MODES: SearchMode[] = ["auto", "bm25", "semantic", "hybrid", "mmr"];
const AUTO_MODES: AutoMode[] = ["rule", "llm"];

function tabButtonStyle(isActive: boolean): string {
  return isActive ? "text-white" : "text-slate-400 hover:text-slate-300";
}

const PROMPTS = [
  { title: "Product spec", text: "Which signals does the HelioBand track during endurance training?" },
  { title: "Energy grid", text: "How does demand response help stabilize the grid during peak load?" },
  { title: "Climate policy", text: "Summarize the policy tools mentioned for cutting emissions." },
  { title: "Clinical guidance", text: "What steps are recommended for acute migraine triage?" },
  { title: "Legal briefing", text: "What is the holding in Riverstone v. Atlas regarding material breach?" },
];

export default function App() {
  const [tab, setTab] = useState<Tab>("ingest");
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searchMode, setSearchMode] = useState<SearchMode>("auto");
  const [autoMode, setAutoMode] = useState<AutoMode>("rule");
  const [topK, setTopK] = useState(6);
  const [budget, setBudget] = useState(800);
  const [useReranker, setUseReranker] = useState(false);
  const [response, setResponse] = useState<AskResponse | null>(null);
  const [storedChunks, setStoredChunks] = useState<ChunkSummary[]>([]);
  const [ingestLoading, setIngestLoading] = useState(false);
  const [ingestApiDone, setIngestApiDone] = useState(false);
  const [askLoading, setAskLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const ingestReady = (status?.stats.doc_count ?? 0) > 0;

  const stats = useMemo(() => ({
    docCount: status?.stats.doc_count ?? 0,
    chunkCount: status?.stats.chunk_count ?? 0,
    tokenCount: status?.stats.token_count ?? 0,
  }), [status]);

  const refreshStatus = useCallback(async () => {
    try {
      const data = await fetchStatus();
      setStatus(data);
    } catch (err) {
      setError((err as Error).message || "Failed to load status.");
    }
  }, []);

  useEffect(() => { refreshStatus(); }, [refreshStatus]);

  const handleDemoIngest = async () => {
    setIngestLoading(true);
    setIngestApiDone(false);
    setError(null);
    try {
      await ingestDemo(true);
      await refreshStatus();
      fetchChunks().then(setStoredChunks).catch(() => {});
      setIngestApiDone(true);
    } catch (err) {
      setError((err as Error).message || "Demo ingest failed.");
      setIngestLoading(false);
    }
  };

  const handleSkipAnimation = useCallback(() => {
    setIngestLoading(false);
    setIngestApiDone(false);
  }, []);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIngestLoading(true);
    setIngestApiDone(false);
    setError(null);
    try {
      await ingestFiles(Array.from(files), true);
      await refreshStatus();
      fetchChunks().then(setStoredChunks).catch(() => {});
      setIngestApiDone(true);
    } catch (err) {
      setError((err as Error).message || "Upload ingest failed.");
      setIngestLoading(false);
    }
  };

  const handleClear = async () => {
    setError(null);
    try {
      await clearCorpus();
      setResponse(null);
      await refreshStatus();
    } catch (err) {
      setError((err as Error).message || "Failed to clear corpus.");
    }
  };

  const handleAsk = async () => {
    if (!query.trim()) { setError("Enter a question first."); return; }
    if (!ingestReady) { setError("Ingest documents first."); return; }
    setAskLoading(true);
    setError(null);
    setTab("search");
    try {
      const data = await askQuestion({
        query: query.trim(),
        search_mode: searchMode,
        auto_mode: autoMode,
        top_k: topK,
        context_budget: budget,
        use_reranker: useReranker,
      });
      setResponse(data);
    } catch (err) {
      setError((err as Error).message || "Query failed.");
      setTab("ingest");
    } finally {
      setAskLoading(false);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleUploadFiles(event.target.files);
  };

  const canAdvance = (t: Tab): boolean => {
    if (t === "ingest") return true;
    if (!response) return false;
    if (t === "rerank") return !!response.reranker?.enabled;
    return true;
  };

  return (
    <div className="h-screen flex flex-col bg-[#0b0f1a] text-slate-200">
      {/* ── Header ─────────────────────────────────────── */}
      <header className="border-b border-slate-800/60 px-4 py-2.5 shrink-0">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-4">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-600/20 border border-orange-500/30 flex items-center justify-center text-orange-400 text-sm font-bold">
              RL
            </div>
            <div>
              <h1 className="text-base font-bold text-white tracking-tight">RAG Lens</h1>
              <p className="text-[10px] text-slate-500">Retrieval pipeline visualizer</p>
            </div>
          </div>

          {/* Pipeline tabs */}
          <div className="flex items-center gap-0.5 bg-slate-900/60 rounded-lg p-0.5 border border-slate-800/40">
            {TABS.map((t) => {
              const disabled = !canAdvance(t.id);
              return (
                <button
                  key={t.id}
                  onClick={() => !disabled && setTab(t.id)}
                  disabled={disabled}
                  className={`relative px-3.5 py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                    disabled
                      ? "text-slate-600 cursor-not-allowed"
                      : tabButtonStyle(tab === t.id)
                  }`}
                >
                  {tab === t.id && (
                    <motion.div
                      layoutId="activeTab"
                      className="absolute inset-0 bg-orange-600/90 rounded-md"
                      transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
                    />
                  )}
                  <span className="relative flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-slate-800/60 border border-slate-700/40 text-[9px] flex items-center justify-center font-bold">
                      {t.icon}
                    </span>
                    {t.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Stats chips */}
          <div className="flex items-center gap-2 text-[10px] text-slate-500 font-mono">
            <span className="px-2 py-0.5 rounded bg-slate-900/60 border border-slate-800/40">
              {stats.docCount} docs
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-900/60 border border-slate-800/40">
              {stats.chunkCount} chunks
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-900/60 border border-slate-800/40">
              {stats.tokenCount} tokens
            </span>
          </div>
        </div>
      </header>

      {/* ── Error banner ───────────────────────────────── */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-red-500/10 border-b border-red-500/30 px-4 py-2 text-sm text-red-400 text-center shrink-0"
          >
            {error}
            <button type="button" onClick={() => setError(null)} className="ml-3 text-red-300 hover:text-red-200 underline text-xs cursor-pointer">dismiss</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Tab content ────────────────────────────────── */}
      <main className="flex-1 min-h-0 overflow-hidden">
        <AnimatePresence mode="wait">
          {tab === "ingest" && (
            <TabPane key="ingest" direction={0}>
              <IngestViz
                stats={stats}
                status={status}
                loading={ingestLoading}
                askLoading={askLoading}
                query={query}
                searchMode={searchMode}
                autoMode={autoMode}
                useReranker={useReranker}
                topK={topK}
                budget={budget}
                prompts={PROMPTS}
                searchModes={SEARCH_MODES}
                autoModes={AUTO_MODES}
                storedChunks={storedChunks}
                ingestApiDone={ingestApiDone}
                onSkipAnimation={handleSkipAnimation}
                onQueryChange={setQuery}
                onSearchModeChange={(v: string) => setSearchMode(v as SearchMode)}
                onAutoModeChange={(v: string) => setAutoMode(v as AutoMode)}
                onRerankerToggle={() => setUseReranker((p: boolean) => !p)}
                onTopKChange={setTopK}
                onBudgetChange={setBudget}
                onDemoIngest={handleDemoIngest}
                onUploadClick={() => fileInputRef.current?.click()}
                onClear={handleClear}
                onAsk={handleAsk}
                ingestReady={ingestReady}
              />
            </TabPane>
          )}
          {tab === "search" && (
            <TabPane key="search" direction={1}>
              <SearchViz
                response={response}
                loading={askLoading}
                query={query}
              />
            </TabPane>
          )}
          {tab === "rerank" && (
            <TabPane key="rerank" direction={2}>
              <RerankViz
                response={response}
              />
            </TabPane>
          )}
          {tab === "context" && (
            <TabPane key="context" direction={3}>
              <ContextViz
                response={response}
                budget={budget}
                totalTokens={stats.tokenCount}
              />
            </TabPane>
          )}
          {tab === "answer" && (
            <TabPane key="answer" direction={4}>
              <AnswerViz
                response={response}
              />
            </TabPane>
          )}
        </AnimatePresence>
      </main>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".txt,.md,.pdf"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}

function TabPane({ children, direction }: { readonly children: React.ReactNode; readonly direction: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: direction > 0 ? 30 : -30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: direction > 0 ? -30 : 30 }}
      transition={{ duration: 0.25 }}
      className="h-full"
    >
      {children}
    </motion.div>
  );
}
