import type { ContextInfo } from "../lib/api";

interface Props {
  readonly context: ContextInfo | null;
}

export default function PromptPreview({ context }: Props) {
  if (!context) {
    return <p className="text-xs text-slate-500">Context pack appears after a query.</p>;
  }

  return (
    <div className="space-y-3">
      {context.blocks.map((block, idx) => (
        <div key={block.id} className="rounded-lg border border-slate-200 bg-white/70 p-3">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-semibold text-slate-700">[{idx + 1}] {block.title}</div>
            <div className="text-[10px] text-slate-500">{block.token_count} tokens</div>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 line-clamp-3">{block.text}</p>
        </div>
      ))}
    </div>
  );
}
