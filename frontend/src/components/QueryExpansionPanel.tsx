import { motion } from "framer-motion";
import type { QueryExpansion } from "../lib/api";

interface Props {
  readonly expansion: QueryExpansion | null | undefined;
}

export default function QueryExpansionPanel({ expansion }: Props) {
  if (!expansion || expansion.original === expansion.expanded) return null;

  const addedTerms = expansion.added_terms ?? [];
  const originalWords = new Set(expansion.original.toLowerCase().split(/\s+/));

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      className="bg-gradient-to-r from-violet-950/40 via-slate-900/60 to-violet-950/40 border border-violet-700/40 rounded-xl px-5 py-4 mb-3 shrink-0 relative overflow-hidden"
    >
      {/* Background shimmer */}
      <motion.div
        className="absolute inset-0 bg-gradient-to-r from-transparent via-violet-500/5 to-transparent"
        animate={{ x: ["-100%", "100%"] }}
        transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
      />

      <div className="relative flex items-stretch gap-0">
        {/* Original query */}
        <div className="flex-1 min-w-0 pr-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-lg">&#x1F50D;</span>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Original Query</span>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed font-medium">{expansion.original}</p>
        </div>

        {/* Visual transform arrow */}
        <div className="shrink-0 flex flex-col items-center justify-center px-3">
          <svg width="80" height="40" viewBox="0 0 80 40">
            <defs>
              <linearGradient id="expandGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.2" />
                <stop offset="50%" stopColor="#a78bfa" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#7c3aed" />
              </linearGradient>
            </defs>
            <motion.line
              x1="0" y1="20" x2="60" y2="20"
              stroke="url(#expandGrad)" strokeWidth="3" strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.8 }}
            />
            <motion.polygon
              points="58,12 74,20 58,28"
              fill="#7c3aed"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6 }}
            />
          </svg>
          <div className="flex items-center gap-1 mt-0.5">
            <span className="text-xs">&#x1F9E0;</span>
            <span className="text-[9px] text-violet-400 font-bold uppercase tracking-wider">LLM Expand</span>
          </div>
        </div>

        {/* Expanded query */}
        <div className="flex-1 min-w-0 pl-4 border-l border-violet-700/30">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-lg">&#x2728;</span>
            <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider">Expanded Query</span>
          </div>
          <p className="text-sm leading-relaxed">
            {expansion.expanded.split(/(\s+)/).map((word, i) => {
              const clean = word.toLowerCase().replaceAll(/[.,;:!?]/g, "");
              const isNew = clean.length > 2 && !originalWords.has(clean);
              return (
                <span
                  key={`eq-${i}-${word.slice(0, 4)}`}
                  className={isNew ? "text-violet-300 font-bold bg-violet-500/15 px-0.5 rounded" : "text-slate-300"}
                >
                  {word}
                </span>
              );
            })}
          </p>
        </div>

        {/* Added terms badges */}
        {addedTerms.length > 0 && (
          <div className="shrink-0 w-[160px] pl-4 border-l border-violet-700/30 flex flex-col">
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-2">New Terms</span>
            <div className="flex flex-wrap gap-1.5">
              {addedTerms.slice(0, 8).map((term, idx) => (
                <motion.span
                  key={term}
                  initial={{ scale: 0, rotate: -10 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: idx * 0.08, type: "spring", stiffness: 300 }}
                  className="px-2 py-1 rounded-md text-[10px] font-mono font-bold bg-violet-900/40 border border-violet-600/40 text-violet-300 shadow-[0_0_6px_rgba(139,92,246,0.15)]"
                >
                  +{term}
                </motion.span>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
