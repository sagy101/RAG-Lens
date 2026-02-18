import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { ChunkSummary, StatusResponse } from "../lib/api";
import ChunkOverlapPanel from "./ChunkOverlapPanel";

interface Props {
  readonly stats: { docCount: number; chunkCount: number; tokenCount: number };
  readonly status: StatusResponse | null;
  readonly loading: boolean;
  readonly askLoading: boolean;
  readonly query: string;
  readonly searchMode: string;
  readonly autoMode: string;
  readonly useReranker: boolean;
  readonly topK: number;
  readonly budget: number;
  readonly prompts: { title: string; text: string }[];
  readonly searchModes: string[];
  readonly autoModes: string[];
  readonly onQueryChange: (v: string) => void;
  readonly onSearchModeChange: (v: string) => void;
  readonly onAutoModeChange: (v: string) => void;
  readonly onRerankerToggle: () => void;
  readonly onTopKChange: (v: number) => void;
  readonly onBudgetChange: (v: number) => void;
  readonly onDemoIngest: () => void;
  readonly onUploadClick: () => void;
  readonly onClear: () => void;
  readonly onAsk: () => void;
  readonly ingestReady: boolean;
  readonly storedChunks: ChunkSummary[];
  readonly ingestApiDone: boolean;
  readonly onSkipAnimation: () => void;
}

const MODE_COLORS: Record<string, string> = {
  auto: "border-slate-500 text-slate-300",
  bm25: "border-amber-500 text-amber-400",
  semantic: "border-emerald-500 text-emerald-400",
  hybrid: "border-blue-500 text-blue-400",
  mmr: "border-violet-500 text-violet-400",
  rule: "border-slate-500 text-slate-300",
  llm: "border-rose-500 text-rose-400",
};

const DOC_COLORS = [
  "#6366f1", "#8b5cf6", "#ec4899", "#f97316",
  "#eab308", "#22c55e", "#06b6d4", "#f43f5e",
  "#14b8a6", "#a855f7",
];

export default function IngestViz({
  stats, status, loading, askLoading, query, searchMode, autoMode,
  useReranker, topK, budget, prompts, searchModes, autoModes, storedChunks,
  ingestApiDone, onSkipAnimation,
  onQueryChange, onSearchModeChange, onAutoModeChange,
  onRerankerToggle, onTopKChange, onBudgetChange,
  onDemoIngest, onUploadClick, onClear, onAsk, ingestReady,
}: Props) {
  const hasData = stats.docCount > 0;
  const demoFiles = status?.demo_files ?? [];

  return (
    <div className="h-full flex gap-4 p-4 max-w-[1600px] mx-auto">
      {/* ── Left: Corpus + Controls ─────────────────── */}
      <div className="w-[340px] shrink-0 flex flex-col gap-3 overflow-y-auto">
        <Panel title="Load Corpus">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onDemoIngest}
              disabled={loading}
              className="flex-1 px-3 py-2 rounded-lg bg-orange-600/90 text-white text-xs font-semibold hover:bg-orange-500 disabled:opacity-50 cursor-pointer transition-colors"
            >
              {loading ? "Ingesting..." : "Load Demo"}
            </button>
            <button
              type="button"
              onClick={onUploadClick}
              disabled={loading}
              className="flex-1 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 hover:border-slate-600 disabled:opacity-50 cursor-pointer transition-colors"
            >
              Upload Files
            </button>
          </div>
          {hasData && (
            <button
              type="button"
              onClick={onClear}
              className="mt-2 w-full px-3 py-1.5 rounded-lg bg-red-900/30 border border-red-800/40 text-xs text-red-400 hover:bg-red-900/50 cursor-pointer transition-colors"
            >
              Clear corpus
            </button>
          )}
          <div className="flex gap-2 mt-2 text-[10px] text-slate-500">
            <span className="px-2 py-0.5 rounded bg-slate-800/60 border border-slate-700/30">TXT / MD / PDF</span>
            <span className="px-2 py-0.5 rounded bg-slate-800/60 border border-slate-700/30">
              Chunk {status?.chunk_size ?? 180}w
            </span>
          </div>
        </Panel>

        <Panel title="Query">
          <textarea
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            rows={2}
            className="w-full rounded-lg bg-slate-800/80 border border-slate-700/60 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-orange-500/50 resize-none"
            placeholder="Ask about the loaded documents..."
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {prompts.map((p) => (
              <button
                key={p.title}
                type="button"
                onClick={() => onQueryChange(p.text)}
                className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-800/60 border border-slate-700/40 text-slate-400 hover:text-slate-300 hover:border-slate-600 cursor-pointer transition-colors"
              >
                {p.title}
              </button>
            ))}
          </div>
        </Panel>

        <Panel title="Search Mode">
          <div className="flex flex-wrap gap-1.5">
            {searchModes.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onSearchModeChange(m)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-semibold border cursor-pointer transition-all ${
                  searchMode === m
                    ? `${MODE_COLORS[m] ?? "border-slate-500 text-slate-300"} bg-slate-800/80`
                    : "border-slate-700/40 text-slate-500 hover:text-slate-400"
                }`}
              >
                {m.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5 mt-2">
            {autoModes.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onAutoModeChange(m)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-semibold border cursor-pointer transition-all ${
                  autoMode === m
                    ? `${MODE_COLORS[m] ?? "border-slate-500 text-slate-300"} bg-slate-800/80`
                    : "border-slate-700/40 text-slate-500 hover:text-slate-400"
                }`}
              >
                Auto: {m.toUpperCase()}
              </button>
            ))}
          </div>
        </Panel>

        <Panel title="Options">
          <button
            type="button"
            onClick={onRerankerToggle}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border-2 cursor-pointer transition-all mb-2 ${
              useReranker
                ? "border-violet-500 bg-violet-900/20 shadow-[0_0_12px_rgba(139,92,246,0.15)]"
                : "border-slate-700 bg-slate-900/40 hover:border-slate-600"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="text-sm">{useReranker ? "\u26A1" : "\u2699\uFE0F"}</span>
              <div className="text-left">
                <span className={`text-[11px] font-bold ${useReranker ? "text-violet-300" : "text-slate-400"}`}>Cross-Encoder Reranker</span>
                <p className="text-[8px] text-slate-500 mt-0.5">Reorders results by relevance</p>
              </div>
            </div>
            <div className={`w-10 h-5 rounded-full flex items-center px-0.5 transition-colors ${
              useReranker ? "bg-violet-600 justify-end" : "bg-slate-700 justify-start"
            }`}>
              <div className={`w-4 h-4 rounded-full transition-colors ${useReranker ? "bg-white" : "bg-slate-500"}`} />
            </div>
          </button>
          <div className="mt-2">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>Top-K</span><span>{topK}</span>
            </div>
            <input type="range" min={3} max={10} value={topK} onChange={(e) => onTopKChange(Number(e.target.value))}
              className="w-full mt-1 accent-orange-500" />
          </div>
          <div className="mt-2">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>Context budget</span><span>{budget} tok</span>
            </div>
            <input type="range" min={300} max={1600} step={50} value={budget} onChange={(e) => onBudgetChange(Number(e.target.value))}
              className="w-full mt-1 accent-orange-500" />
          </div>
        </Panel>

        <button
          type="button"
          onClick={onAsk}
          disabled={askLoading || !ingestReady}
          className="px-4 py-2.5 rounded-lg bg-orange-600 text-white text-sm font-bold hover:bg-orange-500 disabled:opacity-40 cursor-pointer transition-colors"
        >
          {askLoading ? "Running RAG pipeline..." : "Run RAG Pipeline"}
        </button>
      </div>

      {/* ── Center: Pipeline visualization ────────── */}
      <div className="flex-1 flex items-center justify-center min-w-0">
        <AnimatePresence mode="wait">
          {renderCenterContent(hasData, loading, demoFiles, stats, storedChunks, status?.chunk_overlap ?? 40, ingestApiDone, onSkipAnimation)}
        </AnimatePresence>
      </div>
    </div>
  );
}

function renderCenterContent(
  hasData: boolean,
  loading: boolean,
  demoFiles: string[],
  stats: { docCount: number; chunkCount: number; tokenCount: number },
  storedChunks: ChunkSummary[],
  chunkOverlap: number,
  ingestApiDone: boolean,
  onSkipAnimation: () => void,
) {
  if (!hasData && !loading) {
    return (
      <motion.div
        key="empty"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="text-center"
      >
        <div className="text-6xl mb-4 opacity-20">&#x1F4C4;</div>
        <p className="text-slate-500 text-sm">Load a corpus to see the ingestion pipeline</p>
      </motion.div>
    );
  }
  if (loading) {
    return (
      <motion.div
        key="loading"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="w-full h-full"
      >
        <IngestPipelineAnim fileNames={demoFiles} apiDone={ingestApiDone} onSkip={onSkipAnimation} />
      </motion.div>
    );
  }
  return (
    <motion.div
      key="ready"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      className="w-full max-w-[900px]"
    >
      <CorpusPipeline
        docCount={stats.docCount}
        chunkCount={stats.chunkCount}
        tokenCount={stats.tokenCount}
        fileNames={demoFiles}
        storedChunks={storedChunks}
        chunkOverlap={chunkOverlap}
      />
    </motion.div>
  );
}

type DocStage = "waiting" | "chunking" | "embedding" | "stored";

const FIRST_DOC_MS = 12000;
const LAST_DOC_MS = 1500;

function getDocMs(idx: number, total: number): number {
  if (total <= 1) return FIRST_DOC_MS;
  const ratio = Math.pow(LAST_DOC_MS / FIRST_DOC_MS, 1 / (total - 1));
  return FIRST_DOC_MS * Math.pow(ratio, idx);
}

function IngestPipelineAnim({ fileNames, apiDone, onSkip }: {
  readonly fileNames: string[];
  readonly apiDone: boolean;
  readonly onSkip: () => void;
}) {
  const [activeDoc, setActiveDoc] = useState(0);
  const [docStage, setDocStage] = useState<DocStage>("chunking");
  const [storedVectors, setStoredVectors] = useState<number[]>([]);

  const files = useMemo(() => fileNames.slice(0, 20), [fileNames]);
  const totalDocs = files.length;

  // Auto-skip when animation finishes all docs AND API is done
  const animDone = activeDoc >= totalDocs;
  useEffect(() => {
    if (animDone && apiDone) onSkip();
  }, [animDone, apiDone, onSkip]);

  useEffect(() => {
    if (activeDoc >= totalDocs) return;
    const docMs = getDocMs(activeDoc, totalDocs);
    const stageMs = docMs * 0.33;

    const t1 = globalThis.setTimeout(() => setDocStage("chunking"), 0);
    const t2 = globalThis.setTimeout(() => setDocStage("embedding"), stageMs);
    const t3 = globalThis.setTimeout(() => {
      setDocStage("stored");
      setStoredVectors((prev) => [...prev, activeDoc]);
    }, stageMs * 2);
    const t4 = globalThis.setTimeout(() => {
      setActiveDoc((prev) => prev + 1);
      setDocStage("chunking");
    }, docMs);
    return () => { [t1, t2, t3, t4].forEach((t) => globalThis.clearTimeout(t)); };
  }, [activeDoc, totalDocs]);

  const vecPoints = useMemo(
    () => storedVectors.map((di) => ({
      x: 15 + seededRandom(di * 2) * 370,
      y: 15 + seededRandom(di * 2 + 1) * 260,
      color: DOC_COLORS[di % DOC_COLORS.length],
    })),
    [storedVectors],
  );

  const activeColor = activeDoc < totalDocs ? DOC_COLORS[activeDoc % DOC_COLORS.length] : "#475569";
  const isChunking = docStage === "chunking";
  const isEmbedding = docStage === "embedding";
  const isStored = docStage === "stored";
  const showEmbed = isEmbedding || isStored;

  return (
    <div className="h-full flex flex-col gap-2">
      {/* Progress */}
      <div className="flex items-center gap-3 shrink-0">
        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider whitespace-nowrap">
          Processing {Math.min(activeDoc + 1, totalDocs)} / {totalDocs}
        </span>
        <div className="flex-1 h-2 rounded-full bg-slate-800/60 overflow-hidden">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-orange-500 via-emerald-500 to-blue-500"
            animate={{ width: `${totalDocs > 0 ? (Math.min(activeDoc + 1, totalDocs) / totalDocs) * 100 : 0}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
        {apiDone && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={onSkip}
            className="px-3 py-1 rounded-md bg-emerald-600 text-white text-[10px] font-semibold cursor-pointer hover:bg-emerald-500 transition-colors whitespace-nowrap"
          >
            Skip Animation &rarr;
          </motion.button>
        )}
      </div>

      <div className="flex-1 min-h-0 flex gap-4">
        {/* Documents queue - extra left padding to prevent cut */}
        <div className="w-[200px] shrink-0 flex flex-col pl-1">
          <h3 className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">Documents</h3>
          <div className="flex-1 overflow-y-auto space-y-1 pr-1">
            {files.map((name, i) => {
              const isActive = i === activeDoc;
              const isDone = i < activeDoc;
              const color = DOC_COLORS[i % DOC_COLORS.length];
              return (
                <motion.div
                  key={name}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: isDone ? 0.3 : 1, x: 0 }}
                  transition={{ delay: i * 0.03, duration: 0.3 }}
                  className="px-3 py-1.5 rounded-md text-[9px] font-mono flex items-center gap-2 overflow-hidden"
                  style={{
                    border: isActive ? `2px solid ${color}` : `1px solid ${color}33`,
                    color: isActive ? color : isDone ? "#475569" : `${color}88`,
                    background: isActive ? `${color}15` : "transparent",
                  }}
                >
                  {isDone && <span className="text-emerald-500 text-[8px] shrink-0">&#x2713;</span>}
                  {isActive && (
                    <motion.span animate={{ opacity: [1, 0.3, 1] }} transition={{ repeat: Infinity, duration: 0.8 }} className="text-[8px] shrink-0">&#x25B6;</motion.span>
                  )}
                  <span className="truncate">{name}</span>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Center: Visual pipeline - all elements always present for stable layout */}
        <div className="flex-1 flex flex-col items-center justify-center gap-2 min-w-0">
          <AnimatePresence mode="wait">
            {activeDoc < totalDocs ? (
              <motion.div key={`pipe-${activeDoc}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-2 w-full max-w-[480px]">
                {/* Stage 1: CHUNK */}
                <div className="flex items-center gap-2 w-full">
                  <motion.div
                    className="flex-1 rounded-lg border px-3 py-2 min-h-[56px] overflow-hidden relative"
                    style={{ borderColor: `${activeColor}44`, background: `${activeColor}08` }}
                    animate={{ borderColor: isChunking ? activeColor : `${activeColor}44` }}
                  >
                    <div className="text-[8px] font-semibold mb-0.5 truncate" style={{ color: activeColor }}>{files[activeDoc]}</div>
                    <div className="text-[8px] text-slate-500 leading-relaxed">
                      The document text flows here and gets processed by the chunker into smaller overlapping segments...
                    </div>
                    {isChunking && (
                      <motion.div
                        className="absolute right-0 top-0 bottom-0 w-0.5 bg-orange-500"
                        initial={{ top: "0%" }}
                        animate={{ top: ["0%", "100%"], opacity: [0, 1, 1, 0] }}
                        transition={{ duration: 1.2, ease: "linear" }}
                      />
                    )}
                  </motion.div>
                  <motion.div animate={{ opacity: isChunking ? 1 : 0.25 }} className="text-lg shrink-0">&#x2702;</motion.div>
                  <div className="flex flex-col gap-1 w-[90px] shrink-0">
                    {[0, 1, 2].map((b) => (
                      <motion.div
                        key={`ch-${activeDoc}-${b}`}
                        className="rounded border px-1.5 py-0.5 text-[7px] font-mono"
                        style={{ borderColor: `${activeColor}55`, color: activeColor, background: `${activeColor}0a` }}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.15 + b * 0.15 }}
                      >
                        chunk_{b + 1}
                      </motion.div>
                    ))}
                  </div>
                </div>

                {/* Arrow down - centered */}
                <motion.svg width="140" height="20" viewBox="0 0 140 20" className="shrink-0" animate={{ opacity: showEmbed ? 1 : 0.2 }}>
                  <line x1="70" y1="0" x2="70" y2="14" stroke="#22c55e" strokeWidth="2" />
                  <polygon points="64,14 70,20 76,14" fill="#22c55e" />
                </motion.svg>

                {/* Stage 2: EMBED - brain centered, vector output below */}
                <motion.div
                  className="w-[140px] h-[64px] rounded-xl border-2 flex flex-col items-center justify-center relative overflow-hidden"
                  animate={{
                    borderColor: isEmbedding ? "#22c55e" : "#334155",
                    background: isEmbedding ? "rgba(34,197,94,0.06)" : "rgba(15,23,42,0.6)",
                  }}
                  transition={{ duration: 0.15 }}
                >
                  <span className="text-xl">&#x1F9E0;</span>
                  <span className="text-[7px] text-emerald-400 font-bold">nomic-embed-text</span>
                  {isEmbedding && (
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-r from-transparent via-emerald-500/10 to-transparent"
                      animate={{ x: ["-100%", "100%"] }}
                      transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                    />
                  )}
                </motion.div>

                {showEmbed && (
                  <motion.div
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded border border-blue-500/40 px-2 py-1 text-[7px] font-mono text-blue-400 bg-blue-900/10"
                  >
                    {isEmbedding ? (
                      <motion.span animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 0.6 }}>
                        [0.23, 0.87, -0.14, ...]
                      </motion.span>
                    ) : (
                      <span>[0.23, 0.87, -0.14, ...]</span>
                    )}
                  </motion.div>
                )}

                {/* Arrow down to store - centered */}
                <motion.svg width="140" height="20" viewBox="0 0 140 20" className="shrink-0" animate={{ opacity: isStored ? 1 : 0.2 }}>
                  <line x1="70" y1="0" x2="70" y2="14" stroke="#3b82f6" strokeWidth="2" />
                  <polygon points="64,14 70,20 76,14" fill="#3b82f6" />
                </motion.svg>

                {/* Stage 3: STORE - with arrow pointing right toward vector space */}
                <div className="flex items-center gap-3 justify-center h-[36px]">
                  {isStored ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex items-center gap-2"
                    >
                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-blue-500/40 bg-blue-900/10">
                        <span className="text-blue-400 text-sm">&#x1F5C4;</span>
                        <span className="text-[8px] text-blue-400 font-semibold">Stored</span>
                        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-emerald-400 text-[10px]">&#x2713;</motion.span>
                      </div>
                      <motion.svg
                        width="60" height="20" viewBox="0 0 60 20"
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.2 }}
                      >
                        <line x1="0" y1="10" x2="45" y2="10" stroke="#3b82f6" strokeWidth="2" strokeDasharray="4 3" />
                        <polygon points="45,5 55,10 45,15" fill="#3b82f6" />
                      </motion.svg>
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: [0, 1.3, 1] }}
                        transition={{ delay: 0.3, duration: 0.4 }}
                        className="w-4 h-4 rounded-full"
                        style={{ background: activeColor, boxShadow: `0 0 8px ${activeColor}` }}
                      />
                    </motion.div>
                  ) : (
                    <div className="h-[36px]" />
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
                <div className="text-4xl mb-2">&#x2705;</div>
                <p className="text-emerald-400 text-sm font-semibold">All documents ingested</p>
                <p className="text-slate-500 text-[10px] mt-1">Waiting for server to finish...</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Vector space */}
        <div className="w-[300px] shrink-0 flex flex-col">
          <h3 className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Vector Store ({storedVectors.length} embedded)
          </h3>
          <div className="flex-1 min-h-0">
            <svg viewBox="0 0 400 300" className="w-full h-full" style={{ minHeight: 220 }}>
              <rect x="0" y="0" width="400" height="300" rx="10" fill="#0f172a" stroke="#1e293b" strokeWidth="1.5" />
              {[80, 160, 240, 320].map((gx) => (
                <line key={`gx-${gx}`} x1={gx} y1="0" x2={gx} y2="300" stroke="#1e293b" strokeWidth="0.5" strokeDasharray="4 4" />
              ))}
              {[75, 150, 225].map((gy) => (
                <line key={`gy-${gy}`} x1="0" y1={gy} x2="400" y2={gy} stroke="#1e293b" strokeWidth="0.5" strokeDasharray="4 4" />
              ))}
              {vecPoints.map((pt, i) => (
                <motion.circle
                  key={`sv-${storedVectors[i]}`}
                  cx={pt.x} cy={pt.y}
                  fill={pt.color} fillOpacity="0.8"
                  stroke={pt.color} strokeWidth="1" strokeOpacity="0.3"
                  initial={{ r: 0, opacity: 0 }}
                  animate={{ r: 8, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 12 }}
                />
              ))}
              {storedVectors.length > 0 && (() => {
                const last = vecPoints.at(-1);
                if (!last) return null;
                return (
                  <motion.circle
                    key={`pulse-${storedVectors.at(-1)}`}
                    cx={last.x} cy={last.y} fill="none"
                    stroke={last.color} strokeWidth="2"
                    initial={{ r: 8, opacity: 1 }}
                    animate={{ r: 28, opacity: 0 }}
                    transition={{ duration: 0.8 }}
                  />
                );
              })()}
              <text x="200" y="292" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="monospace">
                embedding vector space
              </text>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}

function CorpusPipeline({
  docCount, chunkCount, tokenCount, fileNames, storedChunks, chunkOverlap,
}: {
  readonly docCount: number;
  readonly chunkCount: number;
  readonly tokenCount: number;
  readonly fileNames: string[];
  readonly storedChunks: ChunkSummary[];
  readonly chunkOverlap: number;
}) {
  const [showOverlap, setShowOverlap] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        {/* Documents column */}
        <div className="flex-1">
          <h3 className="text-[11px] font-semibold text-slate-400 mb-2 uppercase tracking-wider">Documents ({docCount})</h3>
          <div className="grid grid-cols-2 gap-1">
            {fileNames.map((name, i) => (
              <motion.div
                key={name}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                className="px-1.5 py-1 rounded text-[8px] font-mono border truncate"
                style={{
                  borderColor: `${DOC_COLORS[i % DOC_COLORS.length]}44`,
                  color: DOC_COLORS[i % DOC_COLORS.length],
                  background: `${DOC_COLORS[i % DOC_COLORS.length]}0a`,
                }}
              >
                {name}
              </motion.div>
            ))}
          </div>
        </div>

        {/* Arrow */}
        <div className="flex flex-col items-center justify-center pt-8 shrink-0">
          <svg width="50" height="24" viewBox="0 0 50 24">
            <line x1="0" y1="12" x2="40" y2="12" stroke="#f97316" strokeWidth="2" strokeOpacity="0.6" />
            <polygon points="40,6 50,12 40,18" fill="#f97316" />
          </svg>
          <span className="text-[9px] text-orange-400 mt-1">chunk</span>
        </div>

        {/* Chunks column */}
        <div className="flex-1">
          <h3 className="text-[11px] font-semibold text-slate-400 mb-2 uppercase tracking-wider">Chunks ({chunkCount})</h3>
          <div className="flex flex-wrap gap-1 max-h-[200px] overflow-y-auto pr-1">
            {Array.from({ length: Math.min(chunkCount, 60) }, (_, i) => (
              <motion.div
                key={`chunk-${i}`}
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.02, type: "spring", stiffness: 300 }}
                className="w-6 h-6 rounded-sm border border-slate-700/40 bg-slate-800/60 flex items-center justify-center text-[7px] text-slate-500 font-mono"
              >
                {i + 1}
              </motion.div>
            ))}
          </div>
        </div>

        {/* Arrow */}
        <div className="flex flex-col items-center justify-center pt-8 shrink-0">
          <svg width="50" height="24" viewBox="0 0 50 24">
            <line x1="0" y1="12" x2="40" y2="12" stroke="#22c55e" strokeWidth="2" strokeOpacity="0.6" />
            <polygon points="40,6 50,12 40,18" fill="#22c55e" />
          </svg>
          <span className="text-[9px] text-emerald-400 mt-1">embed</span>
        </div>

        {/* Vectors column */}
        <div className="flex-1">
          <h3 className="text-[11px] font-semibold text-slate-400 mb-2 uppercase tracking-wider">Vectors ({tokenCount} tok)</h3>
          <VectorCloud count={Math.min(chunkCount, 40)} />
        </div>
      </div>

      {/* Chunk overlap toggle */}
      {storedChunks.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowOverlap(!showOverlap)}
            className="text-[10px] text-orange-400 hover:text-orange-300 cursor-pointer flex items-center gap-1"
          >
            <span>{showOverlap ? "\u25BC" : "\u25B6"}</span>
            <span>Show chunk overlap detail</span>
          </button>
          {showOverlap && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="mt-2"
            >
              <ChunkOverlapPanel chunks={storedChunks} chunkOverlap={chunkOverlap} />
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
}

function seededRandom(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 49297;
  return x - Math.floor(x);
}

function VectorCloud({ count }: { readonly count: number }) {
  const points = Array.from({ length: count }, (_, i) => ({
    x: 20 + seededRandom(i * 2) * 260,
    y: 10 + seededRandom(i * 2 + 1) * 180,
    color: DOC_COLORS[i % DOC_COLORS.length],
  }));

  return (
    <svg viewBox="0 0 300 200" className="w-full h-auto max-h-[calc(100vh-220px)]">
      <rect x="0" y="0" width="300" height="200" rx="8" fill="#0f172a" stroke="#1e293b" strokeWidth="1" />
      {points.map((pt, i) => (
        <motion.circle
          key={`vec-${i}`}
          cx={pt.x}
          cy={pt.y}
          r="4"
          fill={pt.color}
          fillOpacity="0.6"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 0.7 }}
          transition={{ delay: i * 0.03, type: "spring", stiffness: 200 }}
        />
      ))}
      <text x="150" y="195" textAnchor="middle" fill="#475569" fontSize="8" fontFamily="monospace">
        vector space
      </text>
    </svg>
  );
}

function Panel({ title, children }: { readonly title: string; readonly children: React.ReactNode }) {
  return (
    <div className="bg-slate-900/50 border border-slate-800/50 rounded-xl p-3">
      <h3 className="text-[11px] font-semibold text-slate-300 mb-2">{title}</h3>
      {children}
    </div>
  );
}
