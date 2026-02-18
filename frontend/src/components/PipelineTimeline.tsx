import { motion } from "framer-motion";

export type PipelineStage = "idle" | "retrieving" | "rerank" | "context" | "llm" | "done";

interface Props {
  readonly stage: PipelineStage;
  readonly ingestReady: boolean;
}

const STEPS = [
  { id: "ingest", label: "Ingest", desc: "Chunk + embed" },
  { id: "retrieve", label: "Retrieve", desc: "BM25 + vector" },
  { id: "rerank", label: "Re-rank", desc: "Hybrid / MMR" },
  { id: "context", label: "Context Pack", desc: "Budget + select" },
  { id: "llm", label: "LLM", desc: "Answer synthesis" },
];

export default function PipelineTimeline({ stage, ingestReady }: Props) {
  const stageIndexMap: Record<PipelineStage, number> = {
    idle: -1,
    retrieving: 1,
    rerank: 2,
    context: 3,
    llm: 4,
    done: 5,
  };

  const activeIndex = stageIndexMap[stage];

  const stepState = (index: number) => {
    if (index === 0) {
      return ingestReady ? "done" : "pending";
    }
    if (activeIndex === -1) return "pending";
    if (index < activeIndex) return "done";
    if (index === activeIndex) return "active";
    return "pending";
  };

  return (
    <div className="card-strong rounded-2xl p-6">
      <div className="flex items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">RAG Flow Timeline</h2>
          <p className="text-xs text-slate-500 mt-1">Watch how your query moves through retrieval and synthesis.</p>
        </div>
        <div className="text-xs font-medium text-slate-600 bg-slate-100/70 px-3 py-1 rounded-full">
          {ingestReady ? "Corpus ready" : "Awaiting ingest"}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {STEPS.map((step, idx) => {
          const status = stepState(idx);
          const isActive = status === "active";
          const isDone = status === "done";
          return (
            <div key={step.id} className="relative flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-full border flex items-center justify-center text-xs font-semibold ${
                    isDone
                      ? "bg-emerald-500/15 border-emerald-500 text-emerald-700"
                      : isActive
                        ? "bg-orange-500/15 border-orange-500 text-orange-700"
                        : "bg-slate-100 border-slate-200 text-slate-500"
                  }`}
                >
                  {idx + 1}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{step.label}</p>
                  <p className="text-[11px] text-slate-500">{step.desc}</p>
                </div>
              </div>
              {isActive && (
                <motion.div
                  className="absolute -top-1 -left-1 w-10 h-10 rounded-full border border-orange-400"
                  animate={{ opacity: [0.4, 0], scale: [1, 1.4] }}
                  transition={{ duration: 1.2, repeat: Infinity }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
