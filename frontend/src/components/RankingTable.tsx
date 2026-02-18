import type { ChunkSummary, RankingItem, SearchMode } from "../lib/api";

interface Props {
  readonly mode: SearchMode;
  readonly rankings: Record<string, RankingItem[]>;
  readonly chunks: ChunkSummary[];
  readonly selectedIds: string[];
}

const MODE_LABELS: Record<SearchMode, string> = {
  auto: "Auto",
  bm25: "BM25",
  semantic: "Semantic",
  hybrid: "Hybrid",
  mmr: "MMR",
};

const MODE_COLORS: Record<SearchMode, string> = {
  auto: "text-slate-700",
  bm25: "text-amber-700",
  semantic: "text-emerald-700",
  hybrid: "text-blue-700",
  mmr: "text-violet-700",
};

export default function RankingTable({ mode, rankings, chunks, selectedIds }: Props) {
  const chunkMap = new Map(chunks.map((chunk) => [chunk.id, chunk]));
  const ranking = (rankings[mode] ?? []).slice(0, 6);

  if (!ranking.length) {
    return <p className="text-xs text-slate-500">No ranking data yet. Run a query to see results.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {ranking.map((item) => {
        const chunk = chunkMap.get(item.chunk_id);
        if (!chunk) return null;
        const isSelected = selectedIds.includes(item.chunk_id);
        return (
          <div
            key={item.chunk_id}
            className={`rounded-xl border p-3 transition-all ${
              isSelected ? "border-emerald-400 bg-emerald-50/70" : "border-slate-200 bg-white/60"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold text-slate-500">Rank #{item.rank}</div>
                <div className="text-sm font-semibold text-slate-900">{chunk.title}</div>
                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{chunk.text}</p>
              </div>
              <div className={`text-xs font-semibold ${MODE_COLORS[mode]}`}>{MODE_LABELS[mode]}</div>
            </div>
            <div className="flex flex-wrap gap-2 mt-3 text-[10px]">
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                BM25 {chunk.scores.bm25.toFixed(2)}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                Semantic {chunk.scores.semantic.toFixed(2)}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                Hybrid {chunk.scores.hybrid.toFixed(2)}
              </span>
              {typeof chunk.scores.reranker === "number" && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                  Rerank {chunk.scores.reranker.toFixed(2)}
                </span>
              )}
              {isSelected && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700">
                  Selected for context
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
