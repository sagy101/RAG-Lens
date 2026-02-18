import type { PromptInfo } from "../lib/api";

interface Props {
  readonly prompt: PromptInfo | null;
}

export default function PromptPanel({ prompt }: Props) {
  if (!prompt) {
    return <p className="text-xs text-slate-500">Run a query to see the assembled prompt.</p>;
  }

  return (
    <div className="space-y-3 text-[11px]">
      <details open className="rounded-lg border border-slate-200 bg-white/70 p-3">
        <summary className="cursor-pointer font-semibold text-slate-700">System</summary>
        <p className="text-slate-600 mt-2 whitespace-pre-wrap">{prompt.system}</p>
      </details>
      <details open className="rounded-lg border border-slate-200 bg-white/70 p-3">
        <summary className="cursor-pointer font-semibold text-slate-700">Context</summary>
        <p className="text-slate-600 mt-2 whitespace-pre-wrap">{prompt.context}</p>
      </details>
      <details open className="rounded-lg border border-slate-200 bg-white/70 p-3">
        <summary className="cursor-pointer font-semibold text-slate-700">User</summary>
        <p className="text-slate-600 mt-2 whitespace-pre-wrap">{prompt.user}</p>
      </details>
    </div>
  );
}
