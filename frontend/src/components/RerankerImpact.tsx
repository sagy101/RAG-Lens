import type { AskResponse, ChunkSummary } from "../lib/api";

interface Props {
  readonly response: AskResponse | null;
  readonly chunks: ChunkSummary[];
  readonly enabled: boolean;
  readonly modelName?: string;
  readonly candidateCount?: number;
}

export default function RerankerImpact({ response, chunks, enabled, modelName, candidateCount }: Props) {
  if (!enabled) {
    return <p className="text-xs text-slate-500">Toggle reranker ON to see how cross-encoder scoring reorders results.</p>;
  }

  if (!response?.reranker) {
    return <p className="text-xs text-slate-500">Run a query to see reranker impact.</p>;
  }

  if (response.reranker.error) {
    return (
      <div className="text-xs text-rose-600">Reranker error: {response.reranker.error}</div>
    );
  }

  if (!response.reranker.enabled) {
    return <p className="text-xs text-slate-500">Reranker disabled for this run.</p>;
  }

  const before = response.reranker.before ?? [];
  const after = response.reranker.after ?? [];
  const scores = response.reranker.scores ?? [];
  const beforeMap = new Map(before.map((item) => [item.chunk_id, item.rank]));
  const scoreMap = new Map(scores.map((item) => [item.chunk_id, item.score]));
  const chunkMap = new Map(chunks.map((chunk) => [chunk.id, chunk]));

  if (!after.length) {
    return <p className="text-xs text-slate-500">No reranker data returned yet.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="text-[11px] text-slate-500">
        Model: <span className="font-semibold text-slate-700">{modelName ?? "cross-encoder/ms-marco-MiniLM-L-6-v2"}</span>
        {" "} | Candidates: {candidateCount ?? after.length}
      </div>
      {after.map((item) => {
        const chunk = chunkMap.get(item.chunk_id);
        if (!chunk) return null;
        const beforeRank = beforeMap.get(item.chunk_id) ?? item.rank;
        const delta = beforeRank - item.rank;
        const score = scoreMap.get(item.chunk_id);
        let movement = "no change";
        let color = "border-slate-200 bg-white/70";
        if (delta > 0) {
          movement = `up ${delta}`;
          color = "border-emerald-200 bg-emerald-50/70";
        } else if (delta < 0) {
          movement = `down ${Math.abs(delta)}`;
          color = "border-rose-200 bg-rose-50/70";
        }
        const scoreLabel = typeof score === "number" ? `Score ${score.toFixed(2)}` : "Score n/a";

        return (
          <div key={item.chunk_id} className={`rounded-xl border p-3 ${color}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] text-slate-500">Before #{beforeRank} to After #{item.rank}</div>
                <div className="text-sm font-semibold text-slate-900">{chunk.title}</div>
                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{chunk.text}</p>
              </div>
              <div className="text-[11px] font-semibold text-slate-700">{scoreLabel}</div>
            </div>
            <div className="text-[10px] text-slate-500 mt-2">Shift: {movement}</div>
          </div>
        );
      })}
    </div>
  );
}
