import { useMemo } from "react";
import { motion } from "framer-motion";
import type { AskResponse } from "../lib/api";

interface Props {
  readonly response: AskResponse | null;
}

const CHUNK_COLORS = [
  "#6366f1", "#8b5cf6", "#ec4899", "#f97316",
  "#eab308", "#22c55e", "#06b6d4", "#f43f5e",
];

export default function AnswerViz({ response }: Props) {
  if (!response) {
    return (
      <div className="h-full flex items-center justify-center text-slate-500 text-sm">
        Run the RAG pipeline to see the LLM answer
      </div>
    );
  }

  const blocks = response.context.blocks ?? [];
  const timings = response.timings;

  return (
    <div className="h-full flex flex-col p-4 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 shrink-0">
        <div>
          <h2 className="text-sm font-semibold text-white">LLM Answer Generation</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            The model reasons over {blocks.length} context chunks to produce an answer
          </p>
        </div>
        <div className="flex items-center gap-3">
          <TimingChip label="Embed" value={`${timings.embedding_s}s`} />
          <TimingChip label="Retrieve" value={`${timings.retrieve_s}s`} />
          <TimingChip label="LLM" value={`${timings.llm_s}s`} />
          <TimingChip label="Total" value={`${timings.total_s}s`} highlight />
        </div>
      </div>

      {/* Query block on top */}
      <div className="bg-slate-900/60 border border-slate-800/50 rounded-lg px-4 py-2.5 mb-3 shrink-0 flex items-center gap-3">
        <span className="text-[10px] font-semibold text-orange-400 uppercase tracking-wider shrink-0">Query</span>
        <span className="text-sm text-slate-300">{response.query}</span>
      </div>

      <div className="flex-1 min-h-0 flex gap-4">
        {/* Left: Source chunks the LLM sees */}
        <div className="w-[280px] shrink-0 flex flex-col">
          <h3 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Source Chunks ({blocks.length})
          </h3>
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {blocks.map((block, idx) => (
              <SourceChunk
                key={block.id}
                block={block}
                index={idx}
                color={CHUNK_COLORS[idx % CHUNK_COLORS.length]}
                answer={response.answer}
              />
            ))}
          </div>
        </div>

        {/* Center: Connection lines (SVG) */}
        <div className="w-[60px] shrink-0 flex items-center justify-center">
          <ConnectionLines count={blocks.length} />
        </div>

        {/* Right: Answer (compact) + Reasoning */}
        <div className="flex-1 flex flex-col min-w-0 gap-3">
          {/* Answer */}
          <div className="bg-slate-900/60 border border-slate-800/50 rounded-xl p-4 shrink-0 max-h-[45%] overflow-y-auto">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-5 h-5 rounded-md bg-orange-600/20 border border-orange-500/30 flex items-center justify-center text-orange-400 text-[9px] font-bold">
                AI
              </div>
              <h3 className="text-[11px] font-semibold text-slate-300">Generated Answer</h3>
            </div>
            <HighlightedAnswer answer={response.answer} blocks={blocks} />
          </div>

          {/* Reasoning summary */}
          {response.reasoning_summary.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="bg-slate-900/60 border border-violet-800/30 rounded-xl p-4 flex-1 overflow-y-auto"
            >
              <h3 className="text-[11px] font-semibold text-violet-400 uppercase tracking-wider mb-2">
                Reasoning Steps
              </h3>
              <div className="space-y-1.5">
                {response.reasoning_summary.map((step, idx) => (
                  <motion.div
                    key={`step-${idx}-${step.slice(0, 20)}`}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.6 + idx * 0.1 }}
                    className="flex items-start gap-2"
                  >
                    <span className="text-[9px] font-bold text-violet-400 mt-0.5 shrink-0">{idx + 1}.</span>
                    <p className="text-[10px] text-slate-400 leading-relaxed">{step}</p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

function SourceChunk({ block, index, color, answer }: {
  readonly block: { id: string; title: string; text: string; token_count: number };
  readonly index: number;
  readonly color: string;
  readonly answer: string;
}) {
  const relevanceHint = useMemo(() => {
    const words = block.text.toLowerCase().split(/\s+/).filter((w) => w.length > 4);
    const answerLower = answer.toLowerCase();
    const matchCount = words.filter((w) => answerLower.includes(w)).length;
    return words.length > 0 ? Math.min((matchCount / words.length) * 100, 100) : 0;
  }, [block.text, answer]);

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
      className="bg-slate-900/60 border rounded-lg p-3"
      style={{ borderColor: `${color}44` }}
    >
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: color }} />
          <span className="text-[10px] font-semibold" style={{ color }}>{block.title}</span>
        </div>
        <span className="text-[9px] font-mono text-slate-500">{block.token_count} tok</span>
      </div>
      <p className="text-[9px] text-slate-500 leading-relaxed line-clamp-3">{block.text}</p>
      <div className="mt-2 flex items-center gap-2">
        <div className="flex-1 h-1 rounded-full bg-slate-800/60 overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{ background: color }}
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(relevanceHint, 5)}%` }}
            transition={{ duration: 0.5, delay: index * 0.1 + 0.3 }}
          />
        </div>
        <span className="text-[8px] text-slate-600">{Math.round(relevanceHint)}% overlap</span>
      </div>
    </motion.div>
  );
}

function ConnectionLines({ count }: { readonly count: number }) {
  const lineCount = Math.min(count, 8);
  const svgH = 400;
  const spacing = svgH / (lineCount + 1);

  return (
    <svg width="60" height={svgH} viewBox={`0 0 60 ${svgH}`} className="h-full max-h-[500px]">
      {Array.from({ length: lineCount }, (_, i) => {
        const leftY = (i + 1) * spacing;
        const rightY = svgH / 2 + (i - lineCount / 2) * 20;
        return (
          <motion.path
            key={`conn-${i}-${lineCount}`}
            d={`M 0,${leftY} C 30,${leftY} 30,${rightY} 60,${rightY}`}
            fill="none"
            stroke={CHUNK_COLORS[i % CHUNK_COLORS.length]}
            strokeWidth="1.5"
            strokeOpacity="0.4"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.5, delay: i * 0.1 }}
          />
        );
      })}
    </svg>
  );
}

function HighlightedAnswer({ answer, blocks }: {
  readonly answer: string;
  readonly blocks: { id: string; title: string; text: string }[];
}) {
  const titleWords = useMemo(() => {
    const words = new Set<string>();
    for (const block of blocks) {
      for (const w of block.title.toLowerCase().split(/\s+/)) {
        if (w.length > 3) words.add(w);
      }
    }
    return words;
  }, [blocks]);

  const parts = answer.split(/(\s+)/);

  return (
    <div className="text-sm text-slate-300 leading-relaxed">
      {parts.map((part, idx) => {
        const isTitle = titleWords.has(part.toLowerCase().replaceAll(/[.,;:!?]/g, ""));
        if (isTitle) {
          return (
            <span key={`ans-${idx}-${part.slice(0, 5)}`} className="text-orange-400 font-semibold">{part}</span>
          );
        }
        return <span key={`ans-${idx}-${part.slice(0, 5)}`}>{part}</span>;
      })}
    </div>
  );
}

function TimingChip({ label, value, highlight }: {
  readonly label: string;
  readonly value: string;
  readonly highlight?: boolean;
}) {
  return (
    <div className={`px-2.5 py-1 rounded-lg border text-center ${
      highlight
        ? "bg-orange-900/20 border-orange-800/40"
        : "bg-slate-900/60 border-slate-800/40"
    }`}>
      <div className="text-[9px] text-slate-500">{label}</div>
      <div className={`text-[11px] font-bold font-mono ${highlight ? "text-orange-400" : "text-slate-300"}`}>
        {value}
      </div>
    </div>
  );
}
