import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { ChunkSummary } from "../lib/api";

interface Props {
  readonly chunks: ChunkSummary[];
  readonly chunkOverlap: number;
}

export default function ChunkOverlapPanel({ chunks, chunkOverlap }: Props) {
  const [selectedDoc, setSelectedDoc] = useState<string | null>(null);
  const [pairIdx, setPairIdx] = useState(0);

  const docGroups = useMemo(() => {
    const groups: Record<string, ChunkSummary[]> = {};
    for (const chunk of chunks) {
      const key = chunk.doc_id;
      if (!groups[key]) groups[key] = [];
      groups[key].push(chunk);
    }
    return groups;
  }, [chunks]);

  const docNames = useMemo(() => {
    const names: Record<string, string> = {};
    for (const chunk of chunks) {
      names[chunk.doc_id] = chunk.title;
    }
    return names;
  }, [chunks]);

  const docIds = Object.keys(docGroups);
  const activeDoc = selectedDoc ?? docIds[0] ?? null;
  const activeChunks = activeDoc ? (docGroups[activeDoc] ?? []) : [];
  const maxPair = Math.max(0, activeChunks.length - 2);
  const safePairIdx = Math.min(pairIdx, maxPair);

  if (chunks.length === 0) return null;

  const leftChunk = activeChunks[safePairIdx];
  const rightChunk = activeChunks[safePairIdx + 1];

  const leftWords = leftChunk?.text.split(/\s+/) ?? [];
  const rightWords = rightChunk?.text.split(/\s+/) ?? [];
  const overlapStart = Math.max(0, leftWords.length - chunkOverlap);
  const overlapFromLeft = leftWords.slice(overlapStart).join(" ");
  const overlapFromRight = rightWords.slice(0, chunkOverlap).join(" ");
  const leftUnique = leftWords.slice(0, overlapStart).join(" ");
  const rightUnique = rightWords.slice(chunkOverlap).join(" ");

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between mb-2 shrink-0">
        <h3 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Chunk Overlap</h3>
        <span className="text-[9px] text-orange-400 font-mono">{chunkOverlap} words overlap</span>
      </div>

      {/* Doc selector */}
      <div className="flex flex-wrap gap-1 mb-2 shrink-0">
        {docIds.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => { setSelectedDoc(id); setPairIdx(0); }}
            className={`px-2 py-0.5 rounded text-[9px] font-mono cursor-pointer transition-colors border ${
              activeDoc === id
                ? "border-orange-500/60 text-orange-400 bg-orange-900/20"
                : "border-slate-700/40 text-slate-500 hover:text-slate-300"
            }`}
          >
            {docNames[id]} <span className="text-slate-600">({docGroups[id].length})</span>
          </button>
        ))}
      </div>

      {/* Pair navigator */}
      {activeChunks.length > 1 && (
        <div className="flex items-center gap-2 mb-3 shrink-0">
          <button
            type="button"
            onClick={() => setPairIdx((p) => Math.max(0, p - 1))}
            disabled={safePairIdx === 0}
            className="px-2 py-0.5 rounded text-[10px] font-semibold border border-slate-700/40 text-slate-400 cursor-pointer disabled:opacity-30 hover:text-white transition-colors"
          >
            &larr;
          </button>
          <span className="text-[10px] text-slate-400">
            Chunk <span className="text-white font-bold">{safePairIdx + 1}</span> &amp; <span className="text-white font-bold">{safePairIdx + 2}</span> of {activeChunks.length}
          </span>
          <button
            type="button"
            onClick={() => setPairIdx((p) => Math.min(maxPair, p + 1))}
            disabled={safePairIdx >= maxPair}
            className="px-2 py-0.5 rounded text-[10px] font-semibold border border-slate-700/40 text-slate-400 cursor-pointer disabled:opacity-30 hover:text-white transition-colors"
          >
            &rarr;
          </button>
        </div>
      )}

      {/* Single chunk - no overlap possible */}
      {activeChunks.length === 1 && (
        <div className="rounded-lg border border-slate-700/40 bg-slate-900/60 p-3 text-[10px] text-slate-500 leading-relaxed">
          <span className="text-slate-400 font-semibold">This document has only 1 chunk</span> — no overlap to visualize. Try a larger document.
        </div>
      )}

      {/* Side-by-side overlap view */}
      {leftChunk && rightChunk && (
        <AnimatePresence mode="wait">
          <motion.div
            key={`pair-${safePairIdx}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex gap-0 items-stretch"
          >
            {/* Left chunk */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="w-2 h-2 rounded-full bg-blue-500" />
                <span className="text-[10px] font-bold text-blue-400">Chunk {safePairIdx + 1}</span>
                <span className="text-[8px] text-slate-600 font-mono">{leftChunk.token_count} tok</span>
              </div>
              <div className="rounded-l-lg border border-r-0 border-slate-700/40 bg-slate-900/60 p-3 text-[10px] leading-relaxed min-h-[80px]">
                <span className="text-slate-400">{leftUnique} </span>
                <span className="bg-orange-500/20 text-orange-300 px-0.5 rounded border-b-2 border-orange-500/60">
                  {overlapFromLeft}
                </span>
              </div>
            </div>

            {/* Center overlap indicator */}
            <div className="w-[60px] shrink-0 flex flex-col items-center justify-center relative">
              <div className="absolute top-8 bottom-0 w-full bg-orange-500/8 border-y border-orange-500/20" />
              <div className="relative z-10 bg-orange-600/90 text-white text-[8px] font-bold px-2 py-1 rounded-full shadow-lg mt-6">
                OVERLAP
              </div>
              <svg className="relative z-10 mt-1" width="40" height="30" viewBox="0 0 40 30">
                <path d="M 5,15 L 15,8 L 15,22 Z" fill="#f97316" opacity="0.6" />
                <path d="M 35,15 L 25,8 L 25,22 Z" fill="#f97316" opacity="0.6" />
              </svg>
            </div>

            {/* Right chunk */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="w-2 h-2 rounded-full bg-violet-500" />
                <span className="text-[10px] font-bold text-violet-400">Chunk {safePairIdx + 2}</span>
                <span className="text-[8px] text-slate-600 font-mono">{rightChunk.token_count} tok</span>
              </div>
              <div className="rounded-r-lg border border-l-0 border-slate-700/40 bg-slate-900/60 p-3 text-[10px] leading-relaxed min-h-[80px]">
                <span className="bg-orange-500/20 text-orange-300 px-0.5 rounded border-b-2 border-orange-500/60">
                  {overlapFromRight}
                </span>
                <span className="text-slate-400"> {rightUnique}</span>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
