import { useMemo } from "react";
import { motion } from "framer-motion";
import type { AskResponse } from "../lib/api";

interface Props {
  readonly response: AskResponse | null;
}

export default function RerankViz({ response }: Props) {
  const reranker = response?.reranker;

  if (!response || !reranker?.enabled) {
    return (
      <div className="h-full flex items-center justify-center text-slate-500 text-sm">
        Reranker was not enabled for this query
      </div>
    );
  }

  const before = reranker.before ?? [];
  const after = reranker.after ?? [];
  const candidateCount = reranker.candidate_count ?? before.length;

  return (
    <div className="h-full flex flex-col p-4 max-w-[1600px] mx-auto">
      <div className="flex items-center justify-between mb-4 shrink-0">
        <div>
          <h2 className="text-sm font-semibold text-white">Cross-Encoder Reranking</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Top {candidateCount} candidates rescored and reordered by cross-encoder
          </p>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-slate-500 font-mono">
          <span className="px-2 py-0.5 rounded bg-slate-900/60 border border-slate-800/40">
            candidates: {candidateCount}
          </span>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex gap-8 items-start overflow-y-auto">
        {/* Before column */}
        <div className="flex-1">
          <h3 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Before Reranking
          </h3>
          <div className="space-y-2">
            {before.map((item, idx) => (
              <BeforeCard
                key={item.chunk_id}
                item={item}
                rank={idx + 1}
                chunk={response.chunks.find((c) => c.id === item.chunk_id)}
                afterRank={getNewRank(item.chunk_id, after)}
              />
            ))}
          </div>
        </div>

        {/* Arrow column */}
        <div className="flex flex-col items-center justify-center pt-8 shrink-0 gap-2">
          <ReorderArrows before={before} after={after} />
        </div>

        {/* After column */}
        <div className="flex-1">
          <h3 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-3">
            After Reranking
          </h3>
          <div className="space-y-2">
            {after.map((item, idx) => (
              <AfterCard
                key={item.chunk_id}
                item={item}
                rank={idx + 1}
                chunk={response.chunks.find((c) => c.id === item.chunk_id)}
                oldRank={getOldRank(item.chunk_id, before)}
                topK={response.context.selected_ids.length}
                isInContext={response.context.selected_ids.includes(item.chunk_id)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function getNewRank(chunkId: string, after: { chunk_id: string; score: number }[]): number {
  const idx = after.findIndex((a) => a.chunk_id === chunkId);
  return idx >= 0 ? idx + 1 : -1;
}

function getOldRank(chunkId: string, before: { chunk_id: string; score: number; rank: number }[]): number {
  const idx = before.findIndex((b) => b.chunk_id === chunkId);
  return idx >= 0 ? idx + 1 : -1;
}

function BeforeCard({ item, rank, chunk, afterRank }: {
  readonly item: { chunk_id: string; score: number; rank: number };
  readonly rank: number;
  readonly chunk: { title: string; text: string } | undefined;
  readonly afterRank: number;
}) {
  const change = afterRank > 0 ? rank - afterRank : 0;
  let changeColor = "text-slate-500";
  let changeText = "--";
  if (change > 0) { changeColor = "text-emerald-400"; changeText = `+${change}`; }
  else if (change < 0) { changeColor = "text-red-400"; changeText = `${change}`; }
  else if (afterRank > 0) { changeText = "="; }

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: rank * 0.08 }}
      className="bg-slate-900/60 border border-slate-800/50 rounded-lg p-3 flex items-start gap-3"
    >
      <div className="flex flex-col items-center shrink-0">
        <span className="text-sm font-bold text-slate-400">#{rank}</span>
        <span className={`text-[10px] font-bold mt-1 ${changeColor}`}>{changeText}</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold text-slate-300 truncate">{chunk?.title ?? "Unknown"}</span>
          <span className="text-[9px] font-mono text-slate-500">{item.score.toFixed(3)}</span>
        </div>
        <p className="text-[9px] text-slate-500 mt-1 line-clamp-2">{chunk?.text.slice(0, 120)}...</p>
      </div>
    </motion.div>
  );
}

function AfterCard({ item, rank, chunk, oldRank, topK, isInContext }: {
  readonly item: { chunk_id: string; score: number };
  readonly rank: number;
  readonly chunk: { title: string; text: string } | undefined;
  readonly oldRank: number;
  readonly topK: number;
  readonly isInContext: boolean;
}) {
  const isTruncated = rank > topK;
  const change = oldRank > 0 ? oldRank - rank : 0;
  let changeColor = "text-slate-500";
  let changeText = "--";
  if (change > 0) { changeColor = "text-emerald-400"; changeText = `+${change}`; }
  else if (change < 0) { changeColor = "text-red-400"; changeText = `${change}`; }
  else if (oldRank > 0) { changeText = "="; }

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: isTruncated ? 0.4 : 1, x: 0 }}
      transition={{ delay: rank * 0.08 }}
      className={`rounded-lg p-3 flex items-start gap-3 ${
        isTruncated
          ? "bg-slate-900/30 border border-slate-800/20"
          : "bg-slate-900/60 border border-emerald-800/30"
      }`}
    >
      <div className="flex flex-col items-center shrink-0">
        <span className={`text-sm font-bold ${isTruncated ? "text-slate-600" : "text-emerald-400"}`}>#{rank}</span>
        <span className={`text-[10px] font-bold mt-1 ${changeColor}`}>{changeText}</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[10px] font-semibold text-slate-300 truncate">{chunk?.title ?? "Unknown"}</span>
            {isInContext && (
              <span className="px-1 py-0 rounded text-[8px] bg-emerald-900/40 text-emerald-400 border border-emerald-800/40 shrink-0">
                context
              </span>
            )}
            {isTruncated && (
              <span className="px-1 py-0 rounded text-[8px] bg-red-900/30 text-red-400 border border-red-800/30 shrink-0">
                truncated
              </span>
            )}
          </div>
          <span className="text-[9px] font-mono text-emerald-400/80 shrink-0">{item.score.toFixed(3)}</span>
        </div>
        <p className="text-[9px] text-slate-500 mt-1 line-clamp-2">{chunk?.text.slice(0, 120)}...</p>
      </div>
    </motion.div>
  );
}

function ReorderArrows({ before, after }: {
  readonly before: { chunk_id: string; score: number; rank: number }[];
  readonly after: { chunk_id: string; score: number }[];
}) {
  const mapping = useMemo(() => {
    return before.map((b, fromIdx) => {
      const toIdx = after.findIndex((a) => a.chunk_id === b.chunk_id);
      return { fromIdx, toIdx, chunkId: b.chunk_id };
    });
  }, [before, after]);

  const rowH = 72;
  const svgH = Math.max(before.length, after.length) * rowH;

  return (
    <svg width="80" height={svgH} viewBox={`0 0 80 ${svgH}`}>
      {mapping.map(({ fromIdx, toIdx, chunkId }) => {
        if (toIdx < 0) return null;
        const y1 = fromIdx * rowH + rowH / 2;
        const y2 = toIdx * rowH + rowH / 2;
        const moved = fromIdx !== toIdx;
        return (
          <motion.path
            key={chunkId}
            d={`M 0,${y1} C 40,${y1} 40,${y2} 80,${y2}`}
            fill="none"
            stroke={moved ? "#f59e0b" : "#334155"}
            strokeWidth={moved ? 2 : 1}
            strokeOpacity={moved ? 0.7 : 0.3}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.6, delay: fromIdx * 0.1 }}
          />
        );
      })}
    </svg>
  );
}
