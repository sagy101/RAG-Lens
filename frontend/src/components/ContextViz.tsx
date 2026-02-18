import { useMemo } from "react";
import { motion } from "framer-motion";
import type { AskResponse } from "../lib/api";

interface Props {
  readonly response: AskResponse | null;
  readonly budget: number;
  readonly totalTokens: number;
}

const BLOCK_COLORS = [
  "#6366f1", "#8b5cf6", "#ec4899", "#f97316",
  "#eab308", "#22c55e", "#06b6d4", "#f43f5e",
];

export default function ContextViz({ response, budget, totalTokens }: Props) {
  if (!response) {
    return (
      <div className="h-full flex items-center justify-center text-slate-500 text-sm">
        Run the RAG pipeline to see context packing
      </div>
    );
  }

  const ctx = response.context;
  const blocks = ctx.blocks ?? [];
  const usedTokens = ctx.token_count;
  const budgetTotal = ctx.budget || budget;
  const corpusTotal = ctx.total_tokens || totalTokens;
  const savingsPct = ctx.savings_pct ?? 0;
  const fillPct = budgetTotal > 0 ? Math.min((usedTokens / budgetTotal) * 100, 100) : 0;

  return (
    <div className="h-full flex flex-col p-4 max-w-[1600px] mx-auto">
      {/* Header stats */}
      <div className="flex items-center justify-between mb-4 shrink-0">
        <div>
          <h2 className="text-sm font-semibold text-white">Context Window Packing</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {blocks.length} chunks packed into the context window
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatChip label="Used" value={`${usedTokens} tok`} color="#22c55e" />
          <StatChip label="Budget" value={`${budgetTotal} tok`} color="#3b82f6" />
          <StatChip label="Corpus" value={`${corpusTotal} tok`} color="#8b5cf6" />
          <StatChip label="Saved" value={`${savingsPct}%`} color="#f59e0b" />
        </div>
      </div>

      <div className="flex-1 min-h-0 flex gap-6">
        {/* Left: Visual budget bar */}
        <div className="w-[300px] shrink-0 flex flex-col">
          <h3 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-3">Budget Fill</h3>

          {/* Big budget meter */}
          <div className="flex-1 bg-slate-900/60 border border-slate-800/50 rounded-xl p-4 flex flex-col">
            <BudgetBar blocks={blocks} budgetTotal={budgetTotal} />

            <div className="mt-4 text-center">
              <div className="text-3xl font-bold text-white">{Math.round(fillPct)}%</div>
              <div className="text-[10px] text-slate-500 mt-1">of budget used</div>
            </div>

            {/* Savings visualization */}
            <div className="mt-4">
              <div className="text-[10px] text-slate-500 mb-1">Corpus coverage</div>
              <div className="h-3 rounded-full bg-slate-800/80 overflow-hidden relative">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${corpusTotal > 0 ? Math.max((usedTokens / corpusTotal) * 100, 2) : 0}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                />
              </div>
              <div className="flex items-center justify-between text-[9px] text-slate-500 mt-1">
                <span>{usedTokens} used</span>
                <span>{corpusTotal - usedTokens} skipped ({savingsPct}% saved)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Context blocks stacking visualization */}
        <div className="flex-1 flex flex-col min-w-0">
          <h3 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-3">Context Blocks</h3>
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {blocks.map((block, idx) => (
              <ContextBlock
                key={block.id}
                block={block}
                index={idx}
                color={BLOCK_COLORS[idx % BLOCK_COLORS.length]}
                budgetTotal={budgetTotal}
              />
            ))}
          </div>
        </div>

        {/* Far right: Prompt preview */}
        <div className="w-[280px] shrink-0 flex flex-col">
          <h3 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-3">Prompt Preview</h3>
          <div className="flex-1 bg-slate-900/60 border border-slate-800/50 rounded-xl overflow-hidden flex flex-col">
            <div className="px-3 py-2 border-b border-slate-800/40">
              <span className="text-[9px] font-semibold text-blue-400 uppercase">System</span>
            </div>
            <div className="px-3 py-2 text-[9px] text-slate-500 leading-relaxed max-h-20 overflow-y-auto border-b border-slate-800/40">
              {response.prompt.system.slice(0, 200)}...
            </div>
            <div className="px-3 py-2 border-b border-slate-800/40">
              <span className="text-[9px] font-semibold text-emerald-400 uppercase">Context</span>
            </div>
            <div className="flex-1 px-3 py-2 text-[9px] text-slate-500 leading-relaxed overflow-y-auto">
              {blocks.map((block, idx) => (
                <div key={block.id} className="mb-2">
                  <span className="font-semibold" style={{ color: BLOCK_COLORS[idx % BLOCK_COLORS.length] }}>
                    [{block.title}]
                  </span>
                  <span className="ml-1">{block.text.slice(0, 100)}...</span>
                </div>
              ))}
            </div>
            <div className="px-3 py-2 border-t border-slate-800/40">
              <span className="text-[9px] font-semibold text-orange-400 uppercase">User Query</span>
              <p className="text-[9px] text-slate-400 mt-0.5">{response.query}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function BudgetBar({ blocks, budgetTotal }: {
  readonly blocks: { id: string; token_count: number; title: string }[];
  readonly budgetTotal: number;
}) {
  const segments = useMemo(() => {
    const result: { id: string; pct: number; start: number; title: string; tokens: number; color: string }[] = [];
    let running = 0;
    for (let idx = 0; idx < blocks.length; idx++) {
      const block = blocks[idx];
      const pct = budgetTotal > 0 ? (block.token_count / budgetTotal) * 100 : 0;
      result.push({ id: block.id, pct, start: running, title: block.title, tokens: block.token_count, color: BLOCK_COLORS[idx % BLOCK_COLORS.length] });
      running += pct;
    }
    return result;
  }, [blocks, budgetTotal]);

  return (
    <div className="flex flex-col gap-1">
      <div className="h-8 rounded-lg bg-slate-800/80 overflow-hidden flex relative">
        {segments.map((seg, idx) => (
          <motion.div
            key={seg.id}
            className="h-full relative group"
            style={{ background: seg.color }}
            initial={{ width: 0 }}
            animate={{ width: `${seg.pct}%` }}
            transition={{ duration: 0.5, delay: idx * 0.1, ease: "easeOut" }}
            title={`${seg.title}: ${seg.tokens} tokens`}
          >
            {seg.pct > 8 && (
              <span className="absolute inset-0 flex items-center justify-center text-[7px] text-white font-bold">
                {seg.tokens}
              </span>
            )}
          </motion.div>
        ))}
      </div>
      <div className="flex items-center justify-between text-[8px] text-slate-600">
        <span>0</span>
        <span>{budgetTotal} tokens</span>
      </div>
    </div>
  );
}

function ContextBlock({ block, index, color, budgetTotal }: {
  readonly block: { id: string; title: string; text: string; token_count: number };
  readonly index: number;
  readonly color: string;
  readonly budgetTotal: number;
}) {
  const widthPct = budgetTotal > 0 ? Math.max((block.token_count / budgetTotal) * 100, 5) : 10;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scaleY: 0.8 }}
      animate={{ opacity: 1, y: 0, scaleY: 1 }}
      transition={{ delay: index * 0.1, type: "spring", stiffness: 200 }}
      className="bg-slate-900/60 border rounded-lg p-3 flex items-start gap-3"
      style={{ borderColor: `${color}44` }}
    >
      <div
        className="w-1.5 self-stretch rounded-full shrink-0"
        style={{ background: color }}
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] font-semibold" style={{ color }}>{block.title}</span>
          <span className="text-[9px] font-mono text-slate-500">{block.token_count} tok</span>
        </div>
        <p className="text-[9px] text-slate-500 line-clamp-2">{block.text}</p>
        <div className="mt-1.5 h-1.5 rounded-full bg-slate-800/60 overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{ background: color }}
            initial={{ width: 0 }}
            animate={{ width: `${widthPct}%` }}
            transition={{ duration: 0.5, delay: index * 0.1 + 0.2 }}
          />
        </div>
      </div>
    </motion.div>
  );
}

function StatChip({ label, value, color }: {
  readonly label: string;
  readonly value: string;
  readonly color: string;
}) {
  return (
    <div className="px-2.5 py-1 rounded-lg bg-slate-900/60 border border-slate-800/40 text-center">
      <div className="text-[9px] text-slate-500">{label}</div>
      <div className="text-[11px] font-bold font-mono" style={{ color }}>{value}</div>
    </div>
  );
}
