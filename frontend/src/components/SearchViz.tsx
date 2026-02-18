import { useCallback, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { AskResponse, ChunkSummary, RankingItem } from "../lib/api";
import QueryExpansionPanel from "./QueryExpansionPanel";

interface Props {
  readonly response: AskResponse | null;
  readonly loading: boolean;
  readonly query: string;
}

type ViewMode = "bm25" | "semantic" | "hybrid" | "mmr" | "compare";

const MODE_META: Record<ViewMode, { color: string; label: string; desc: string }> = {
  bm25: { color: "#f59e0b", label: "BM25", desc: "Keyword matching -- highlights exact word overlaps between query and chunks" },
  semantic: { color: "#22c55e", label: "Semantic", desc: "Vector similarity -- finds K nearest neighbors in embedding space" },
  hybrid: { color: "#3b82f6", label: "Hybrid", desc: "Combines BM25 keyword scores with semantic vector scores" },
  mmr: { color: "#8b5cf6", label: "MMR", desc: "Maximal Marginal Relevance -- balances relevance with diversity" },
  compare: { color: "#ec4899", label: "Compare", desc: "Side-by-side: see how BM25 and Semantic rank the same chunks differently" },
};

function seededRandom(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 49297;
  return x - Math.floor(x);
}

export default function SearchViz({ response, loading, query }: Props) {
  const [mode, setMode] = useState<ViewMode>("bm25");
  const [feedbackMap, setFeedbackMap] = useState<Record<string, 1 | -1>>({});

  const toggleFeedback = useCallback((chunkId: string, val: 1 | -1) => {
    setFeedbackMap((prev) => {
      if (prev[chunkId] === val) {
        const next = { ...prev };
        delete next[chunkId];
        return next;
      }
      return { ...prev, [chunkId]: val };
    });
  }, []);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
          className="w-12 h-12 rounded-full border-2 border-transparent border-t-orange-500"
        />
        <span className="ml-4 text-slate-400">Searching...</span>
      </div>
    );
  }

  if (!response) {
    return (
      <div className="h-full flex items-center justify-center text-slate-500">
        Run the RAG pipeline to see search results
      </div>
    );
  }

  const meta = MODE_META[mode];

  return (
    <div className="h-full flex flex-col p-4 max-w-[1600px] mx-auto">
      {/* Mode tabs + query */}
      <div className="flex items-center justify-between shrink-0 mb-3">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1 bg-slate-900/60 rounded-lg p-0.5 border border-slate-800/40">
            {(Object.keys(MODE_META) as ViewMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`relative px-3 py-1.5 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
                  mode === m ? "text-white" : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {mode === m && (
                  <motion.div
                    layoutId="searchModeTab"
                    className="absolute inset-0 rounded-md"
                    style={{ background: meta.color }}
                    transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
                  />
                )}
                <span className="relative">{MODE_META[m].label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="text-[11px] text-slate-500 font-mono">
          query: &quot;{query.slice(0, 60)}{query.length > 60 ? "..." : ""}&quot;
        </div>
      </div>

      {/* Mode decision reasoning */}
      <motion.div
        initial={{ opacity: 0, y: -5 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-3 mb-2 px-3 py-2 rounded-lg bg-slate-900/50 border border-slate-800/40 shrink-0"
      >
        <div className="flex items-center gap-2">
          <span className="text-[9px] text-slate-500 uppercase font-semibold">Mode selected:</span>
          <span
            className="px-2 py-0.5 rounded-md text-[10px] font-bold text-white"
            style={{ background: MODE_META[response.search_mode as ViewMode]?.color ?? "#475569" }}
          >
            {response.search_mode.toUpperCase()}
          </span>
          <span className="text-[9px] text-slate-600">
            via {response.decision.strategy === "manual" ? "manual override" : `auto (${response.decision.strategy})`}
          </span>
        </div>
        {response.decision.reason && (
          <div className="flex-1 text-[10px] text-slate-400 italic border-l border-slate-700/50 pl-3 ml-1">
            &ldquo;{response.decision.reason}&rdquo;
          </div>
        )}
      </motion.div>

      {/* Query expansion panel */}
      <QueryExpansionPanel expansion={response.query_expansion} />

      {/* Description */}
      <div className="text-[11px] text-slate-500 mb-3 px-1">{meta.desc}</div>

      {/* Main visualization area */}
      <div className="flex-1 min-h-0 flex gap-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="flex-1 min-h-0 flex gap-4"
          >
            {mode === "bm25" && <BM25View response={response} query={query} />}
            {mode === "semantic" && <SemanticView response={response} />}
            {mode === "hybrid" && <HybridView response={response} query={query} />}
            {mode === "mmr" && <MMRView response={response} />}
            {mode === "compare" && <CompareView response={response} />}
          </motion.div>
        </AnimatePresence>

        {/* Rankings sidebar */}
        <div className="w-[260px] shrink-0 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              {mode === "compare" ? "Feedback" : `${meta.label} Rankings`}
            </h3>
            {Object.keys(feedbackMap).length > 0 && (
              <button
                type="button"
                onClick={() => setFeedbackMap({})}
                className="text-[9px] text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                clear
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            <RankingList
              rankings={mode === "compare" ? (response.rankings.semantic ?? []) : (response.rankings[mode] ?? [])}
              chunks={response.chunks}
              color={meta.color}
              selectedIds={response.context.selected_ids}
              feedbackMap={feedbackMap}
              onFeedback={toggleFeedback}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function BM25View({ response, query }: { readonly response: AskResponse; readonly query: string }) {
  const queryWords = useMemo(
    () => query.toLowerCase().split(/\s+/).filter((w) => w.length > 2),
    [query],
  );
  const topChunks = useMemo(() => {
    const ranking = response.rankings.bm25 ?? [];
    return ranking.slice(0, 8).map((r) => {
      const chunk = response.chunks.find((c) => c.id === r.chunk_id);
      return { ...r, chunk };
    });
  }, [response]);

  return (
    <div className="flex-1 grid grid-cols-2 gap-2 overflow-y-auto pr-1">
      {topChunks.map((item, idx) => {
        if (!item.chunk) return null;
        const words = item.chunk.text.split(/(\s+)/);
        return (
          <motion.div
            key={item.chunk_id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.08 }}
            className="bg-slate-900/60 border border-slate-800/50 rounded-lg p-3 flex flex-col"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-semibold text-amber-400">#{idx + 1}</span>
              <span className="text-[9px] text-slate-500 font-mono">{item.chunk.title}</span>
              <span className="text-[10px] font-mono text-amber-400/80">{item.score.toFixed(3)}</span>
            </div>
            <p className="text-[10px] leading-relaxed text-slate-400 line-clamp-3">
              {words.map((word, wi) => {
                const isMatch = queryWords.some((qw) => word.toLowerCase().includes(qw));
                if (isMatch) {
                  return (
                    <span key={`${item.chunk_id}-w-${wi}`} className="bg-amber-500/30 text-amber-300 rounded px-0.5">
                      {word}
                    </span>
                  );
                }
                return <span key={`${item.chunk_id}-w-${wi}`}>{word}</span>;
              })}
            </p>
          </motion.div>
        );
      })}
    </div>
  );
}

function SemanticView({ response }: { readonly response: AskResponse }) {
  const points = useMemo(() => {
    return response.chunks.map((chunk, i) => ({
      x: 40 + seededRandom(i * 3) * 460,
      y: 30 + seededRandom(i * 3 + 1) * 310,
      score: chunk.scores.semantic,
      id: chunk.id,
      title: chunk.title,
      idx: i,
    }));
  }, [response.chunks]);

  const ranking = response.rankings.semantic ?? [];
  const topIds = new Set(ranking.slice(0, 6).map((r) => r.chunk_id));

  const queryX = 270;
  const queryY = 185;

  return (
    <div className="flex-1 min-h-0">
      <svg viewBox="0 0 540 380" className="w-full h-full">
        <rect x="0" y="0" width="540" height="380" rx="12" fill="#0f172a" stroke="#1e293b" strokeWidth="1" />

        {/* KNN radius circle */}
        <motion.circle
          cx={queryX}
          cy={queryY}
          r="0"
          fill="none"
          stroke="#22c55e"
          strokeWidth="1.5"
          strokeDasharray="4 3"
          strokeOpacity="0.4"
          animate={{ r: 140 }}
          transition={{ duration: 0.8, delay: 0.3 }}
        />

        {/* Connection lines to top K */}
        {points.filter((p) => topIds.has(p.id)).map((pt) => (
          <motion.line
            key={`line-${pt.id}`}
            x1={queryX}
            y1={queryY}
            x2={pt.x}
            y2={pt.y}
            stroke="#22c55e"
            strokeWidth="1"
            strokeOpacity="0.4"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.5, delay: 0.5 }}
          />
        ))}

        {/* Chunk dots */}
        {points.map((pt) => {
          const isTop = topIds.has(pt.id);
          return (
            <motion.circle
              key={pt.id}
              cx={pt.x}
              cy={pt.y}
              fill={isTop ? "#22c55e" : "#475569"}
              fillOpacity={isTop ? 0.9 : 0.3}
              initial={{ r: 0 }}
              animate={{ r: isTop ? 7 : 4 }}
              transition={{ delay: pt.idx * 0.02, type: "spring", stiffness: 200 }}
            />
          );
        })}

        {/* Top chunk labels */}
        {points.filter((p) => topIds.has(p.id)).map((pt) => (
          <motion.text
            key={`label-${pt.id}`}
            x={pt.x}
            y={pt.y - 10}
            textAnchor="middle"
            fill="#22c55e"
            fontSize="8"
            fontWeight="600"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
          >
            {pt.score.toFixed(2)}
          </motion.text>
        ))}

        {/* Query vector */}
        <motion.g initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300 }}>
          <circle cx={queryX} cy={queryY} r="12" fill="#22c55e" fillOpacity="0.2" stroke="#22c55e" strokeWidth="2" />
          <text x={queryX} y={queryY + 3.5} textAnchor="middle" fill="#22c55e" fontSize="8" fontWeight="700">Q</text>
        </motion.g>

        <text x="270" y="370" textAnchor="middle" fill="#475569" fontSize="9" fontFamily="monospace">
          K nearest neighbors in embedding space
        </text>
      </svg>
    </div>
  );
}

function HybridView({ response, query }: { readonly response: AskResponse; readonly query: string }) {
  const queryWords = useMemo(
    () => query.toLowerCase().split(/\s+/).filter((w) => w.length > 2),
    [query],
  );
  const topChunks = useMemo(() => {
    const ranking = response.rankings.hybrid ?? [];
    return ranking.slice(0, 6).map((r) => {
      const chunk = response.chunks.find((c) => c.id === r.chunk_id);
      return { ...r, chunk };
    });
  }, [response]);

  return (
    <div className="flex-1 flex flex-col gap-2 overflow-y-auto pr-1">
      {topChunks.map((item, idx) => {
        if (!item.chunk) return null;
        const bm25Score = item.chunk.scores.bm25;
        const semScore = item.chunk.scores.semantic;
        const hybScore = item.chunk.scores.hybrid;
        const maxScore = Math.max(bm25Score, semScore, hybScore, 0.01);
        const bm25Pct = (bm25Score / maxScore) * 100;
        const semPct = (semScore / maxScore) * 100;
        const hybPct = (hybScore / maxScore) * 100;

        return (
          <motion.div
            key={item.chunk_id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="bg-slate-900/60 border border-slate-800/50 rounded-lg p-3"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-semibold text-blue-400">#{idx + 1} {item.chunk?.title}</span>
              <span className="text-[10px] font-mono text-blue-300">{hybScore.toFixed(3)}</span>
            </div>
            <p className="text-[9px] text-slate-500 mb-2 line-clamp-2">
              {item.chunk.text.split(/(\s+)/).map((word, wi) => {
                const isMatch = queryWords.some((qw) => word.toLowerCase().includes(qw));
                if (isMatch) {
                  return <span key={`${item.chunk_id}-hw-${wi}`} className="text-amber-400 font-semibold">{word}</span>;
                }
                return <span key={`${item.chunk_id}-hw-${wi}`}>{word}</span>;
              })}
            </p>
            <div className="space-y-1">
              <ScoreBar label="BM25" pct={bm25Pct} color="#f59e0b" value={bm25Score} />
              <ScoreBar label="Semantic" pct={semPct} color="#22c55e" value={semScore} />
              <ScoreBar label="Hybrid" pct={hybPct} color="#3b82f6" value={hybScore} />
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

function MMRView({ response }: { readonly response: AskResponse }) {
  const points = useMemo(() => {
    return response.chunks.map((chunk, i) => ({
      x: 40 + seededRandom(i * 3) * 460,
      y: 30 + seededRandom(i * 3 + 1) * 310,
      score: chunk.scores.semantic,
      id: chunk.id,
      title: chunk.title,
      idx: i,
    }));
  }, [response.chunks]);

  const ranking = response.rankings.mmr ?? [];
  const topIds = ranking.slice(0, 6).map((r) => r.chunk_id);
  const topSet = new Set(topIds);

  const queryX = 270;
  const queryY = 185;

  return (
    <div className="flex-1 min-h-0">
      <svg viewBox="0 0 540 380" className="w-full h-full">
        <rect x="0" y="0" width="540" height="380" rx="12" fill="#0f172a" stroke="#1e293b" strokeWidth="1" />

        {/* Diversity repulsion circles around selected chunks */}
        {points.filter((p) => topSet.has(p.id)).map((pt) => (
          <motion.circle
            key={`repel-${pt.id}`}
            cx={pt.x}
            cy={pt.y}
            fill="none"
            stroke="#8b5cf6"
            strokeWidth="1"
            strokeDasharray="3 3"
            strokeOpacity="0.25"
            initial={{ r: 0 }}
            animate={{ r: 35 }}
            transition={{ duration: 0.6, delay: 0.5 }}
          />
        ))}

        {/* Connection lines from query to selected */}
        {points.filter((p) => topSet.has(p.id)).map((pt, i) => (
          <motion.line
            key={`mline-${pt.id}`}
            x1={queryX}
            y1={queryY}
            x2={pt.x}
            y2={pt.y}
            stroke="#8b5cf6"
            strokeWidth="1.5"
            strokeOpacity="0.5"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.4, delay: i * 0.15 + 0.3 }}
          />
        ))}

        {/* All chunk dots */}
        {points.map((pt) => {
          const isTop = topSet.has(pt.id);
          return (
            <motion.circle
              key={pt.id}
              cx={pt.x}
              cy={pt.y}
              fill={isTop ? "#8b5cf6" : "#475569"}
              fillOpacity={isTop ? 0.9 : 0.3}
              initial={{ r: 0 }}
              animate={{ r: isTop ? 7 : 4 }}
              transition={{ delay: pt.idx * 0.02, type: "spring", stiffness: 200 }}
            />
          );
        })}

        {/* Rank labels on selected */}
        {topIds.map((id, rank) => {
          const pt = points.find((p) => p.id === id);
          if (!pt) return null;
          return (
            <motion.text
              key={`rank-${id}`}
              x={pt.x}
              y={pt.y - 12}
              textAnchor="middle"
              fill="#c4b5fd"
              fontSize="9"
              fontWeight="700"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: rank * 0.15 + 0.5 }}
            >
              #{rank + 1}
            </motion.text>
          );
        })}

        {/* Query vector */}
        <motion.g initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300 }}>
          <circle cx={queryX} cy={queryY} r="12" fill="#8b5cf6" fillOpacity="0.2" stroke="#8b5cf6" strokeWidth="2" />
          <text x={queryX} y={queryY + 3.5} textAnchor="middle" fill="#c4b5fd" fontSize="8" fontWeight="700">Q</text>
        </motion.g>

        <text x="270" y="370" textAnchor="middle" fill="#475569" fontSize="9" fontFamily="monospace">
          MMR: relevance balanced with diversity (dashed = repulsion zones)
        </text>
      </svg>
    </div>
  );
}

function ScoreBar({ label, pct, color, value }: {
  readonly label: string;
  readonly pct: number;
  readonly color: string;
  readonly value: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[9px] w-14 text-right text-slate-500">{label}</span>
      <div className="flex-1 h-2 rounded-full bg-slate-800/80 overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(pct, 2)}%` }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
      </div>
      <span className="text-[8px] font-mono w-10 text-slate-500">{value.toFixed(3)}</span>
    </div>
  );
}

function RankingList({ rankings, chunks, color, selectedIds, feedbackMap, onFeedback }: {
  readonly rankings: RankingItem[];
  readonly chunks: ChunkSummary[];
  readonly color: string;
  readonly selectedIds: string[];
  readonly feedbackMap?: Record<string, 1 | -1>;
  readonly onFeedback?: (chunkId: string, val: 1 | -1) => void;
}) {
  const selectedSet = new Set(selectedIds);
  const fb = feedbackMap ?? {};

  const sorted = useMemo(() => {
    if (Object.keys(fb).length === 0) return rankings.slice(0, 12);
    const items = rankings.slice(0, 12).map((r) => ({
      ...r,
      adjustedScore: r.score + (fb[r.chunk_id] === 1 ? 0.3 : fb[r.chunk_id] === -1 ? -0.3 : 0),
    }));
    items.sort((a, b) => b.adjustedScore - a.adjustedScore);
    return items;
  }, [rankings, fb]);

  return (
    <>
      {sorted.map((item, idx) => {
        const chunk = chunks.find((c) => c.id === item.chunk_id);
        if (!chunk) return null;
        const isSelected = selectedSet.has(chunk.id);
        const feedback = fb[item.chunk_id];
        return (
          <motion.div
            key={item.chunk_id}
            layout
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.05 }}
            className={`rounded-lg p-2 border ${
              feedback === 1 ? "bg-emerald-900/20 border-emerald-800/40" :
              feedback === -1 ? "bg-red-900/20 border-red-800/40" :
              isSelected ? "bg-slate-800/80 border-slate-700/60" :
              "bg-slate-900/40 border-slate-800/30"
            }`}
          >
            <div className="flex items-center justify-between mb-0.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold" style={{ color }}>#{idx + 1}</span>
                {isSelected && (
                  <span className="px-1 py-0 rounded text-[8px] bg-emerald-900/40 text-emerald-400 border border-emerald-800/40">
                    ctx
                  </span>
                )}
                {feedback === 1 && <span className="text-[8px] text-emerald-400">boosted</span>}
                {feedback === -1 && <span className="text-[8px] text-red-400">penalized</span>}
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[9px] font-mono text-slate-500">{item.score.toFixed(3)}</span>
                {onFeedback && (
                  <div className="flex gap-0.5 ml-1">
                    <button
                      type="button"
                      onClick={() => onFeedback(item.chunk_id, 1)}
                      className={`w-4 h-4 rounded text-[8px] cursor-pointer transition-colors flex items-center justify-center ${
                        feedback === 1 ? "bg-emerald-700 text-white" : "bg-slate-800 text-slate-500 hover:text-emerald-400"
                      }`}
                    >+</button>
                    <button
                      type="button"
                      onClick={() => onFeedback(item.chunk_id, -1)}
                      className={`w-4 h-4 rounded text-[8px] cursor-pointer transition-colors flex items-center justify-center ${
                        feedback === -1 ? "bg-red-700 text-white" : "bg-slate-800 text-slate-500 hover:text-red-400"
                      }`}
                    >-</button>
                  </div>
                )}
              </div>
            </div>
            <p className="text-[9px] text-slate-500 truncate">{chunk.title}: {chunk.text.slice(0, 60)}...</p>
          </motion.div>
        );
      })}
    </>
  );
}

type CompareMode = "bm25" | "semantic" | "hybrid" | "mmr";

const COMPARE_OPTIONS: { id: CompareMode; label: string; color: string }[] = [
  { id: "bm25", label: "BM25", color: "#f59e0b" },
  { id: "semantic", label: "Semantic", color: "#22c55e" },
  { id: "hybrid", label: "Hybrid", color: "#3b82f6" },
  { id: "mmr", label: "MMR", color: "#8b5cf6" },
];

function CompareView({ response }: { readonly response: AskResponse }) {
  const [leftMode, setLeftMode] = useState<CompareMode>("bm25");
  const [rightMode, setRightMode] = useState<CompareMode>("semantic");

  const leftMeta = COMPARE_OPTIONS.find((o) => o.id === leftMode);
  const rightMeta = COMPARE_OPTIONS.find((o) => o.id === rightMode);

  const leftRankings = response.rankings[leftMode] ?? [];
  const rightRankings = response.rankings[rightMode] ?? [];

  const topLeft = leftRankings.slice(0, 8);
  const topRight = rightRankings.slice(0, 8);

  const mapping = useMemo(() => {
    return topLeft.map((b, fromIdx) => {
      const toIdx = topRight.findIndex((s) => s.chunk_id === b.chunk_id);
      return { fromIdx, toIdx, chunkId: b.chunk_id };
    });
  }, [topLeft, topRight]);

  const rowH = 44;
  const svgH = 8 * rowH;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto">
      {/* Mode selectors */}
      <div className="flex items-center gap-4 shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] text-slate-500 font-semibold uppercase">Left:</span>
          {COMPARE_OPTIONS.map((opt) => (
            <button
              key={`left-${opt.id}`}
              type="button"
              onClick={() => setLeftMode(opt.id)}
              className={`px-2 py-0.5 rounded text-[9px] font-semibold cursor-pointer transition-colors border ${
                leftMode === opt.id
                  ? "text-white border-current"
                  : "text-slate-500 border-slate-700/40 hover:text-slate-300"
              }`}
              style={leftMode === opt.id ? { color: opt.color, borderColor: opt.color } : undefined}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <span className="text-slate-600">vs</span>
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] text-slate-500 font-semibold uppercase">Right:</span>
          {COMPARE_OPTIONS.map((opt) => (
            <button
              key={`right-${opt.id}`}
              type="button"
              onClick={() => setRightMode(opt.id)}
              className={`px-2 py-0.5 rounded text-[9px] font-semibold cursor-pointer transition-colors border ${
                rightMode === opt.id
                  ? "text-white border-current"
                  : "text-slate-500 border-slate-700/40 hover:text-slate-300"
              }`}
              style={rightMode === opt.id ? { color: opt.color, borderColor: opt.color } : undefined}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-start gap-2">
        {/* Left column */}
        <div className="w-[240px] shrink-0 space-y-1">
          <h3 className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: leftMeta?.color }}>
            {leftMeta?.label}
          </h3>
          {topLeft.map((item, idx) => {
            const chunk = response.chunks.find((c) => c.id === item.chunk_id);
            return (
              <motion.div
                key={item.chunk_id}
                initial={{ opacity: 0, x: -15 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.06 }}
                className="bg-slate-900/60 rounded px-2 py-1.5"
                style={{ height: rowH - 4, borderWidth: 1, borderColor: `${leftMeta?.color}33` }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold" style={{ color: leftMeta?.color }}>#{idx + 1}</span>
                  <span className="text-[8px] font-mono text-slate-500">{item.score.toFixed(3)}</span>
                </div>
                <p className="text-[8px] text-slate-500 truncate">{chunk?.title}</p>
              </motion.div>
            );
          })}
        </div>

        {/* Rank shift arrows */}
        <div className="shrink-0 flex items-start pt-5">
          <svg width="80" height={svgH} viewBox={`0 0 80 ${svgH}`}>
            {mapping.map(({ fromIdx, toIdx, chunkId }) => {
              if (toIdx < 0) return null;
              const y1 = fromIdx * rowH + rowH / 2;
              const y2 = toIdx * rowH + rowH / 2;
              const moved = fromIdx !== toIdx;
              const movedUp = toIdx < fromIdx;
              return (
                <motion.path
                  key={chunkId}
                  d={`M 0,${y1} C 40,${y1} 40,${y2} 80,${y2}`}
                  fill="none"
                  stroke={moved ? (movedUp ? "#22c55e" : "#ef4444") : "#334155"}
                  strokeWidth={moved ? 2 : 1}
                  strokeOpacity={moved ? 0.7 : 0.3}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.5, delay: fromIdx * 0.08 }}
                />
              );
            })}
          </svg>
        </div>

        {/* Right column */}
        <div className="w-[240px] shrink-0 space-y-1">
          <h3 className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: rightMeta?.color }}>
            {rightMeta?.label}
          </h3>
          {topRight.map((item, idx) => {
            const chunk = response.chunks.find((c) => c.id === item.chunk_id);
            const leftRank = topLeft.findIndex((b) => b.chunk_id === item.chunk_id);
            const shift = leftRank >= 0 ? leftRank - idx : 0;
            return (
              <motion.div
                key={item.chunk_id}
                initial={{ opacity: 0, x: 15 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.06 }}
                className="bg-slate-900/60 rounded px-2 py-1.5"
                style={{ height: rowH - 4, borderWidth: 1, borderColor: `${rightMeta?.color}33` }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <span className="text-[9px] font-bold" style={{ color: rightMeta?.color }}>#{idx + 1}</span>
                    {shift > 0 && <span className="text-[8px] text-emerald-400">+{shift}</span>}
                    {shift < 0 && <span className="text-[8px] text-red-400">{shift}</span>}
                  </div>
                  <span className="text-[8px] font-mono text-slate-500">{item.score.toFixed(3)}</span>
                </div>
                <p className="text-[8px] text-slate-500 truncate">{chunk?.title}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
