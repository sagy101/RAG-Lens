import type { AskResponse } from "../lib/api";

interface Props {
  readonly response: AskResponse | null;
}

export default function AnswerPanel({ response }: Props) {
  if (!response) {
    return <p className="text-xs text-slate-500">Ask a question to see the LLM response.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white/80 p-4">
        <h4 className="text-sm font-semibold text-slate-900 mb-2">Answer</h4>
        <p className="text-sm text-slate-700 whitespace-pre-wrap">{response.answer}</p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white/80 p-4">
        <h4 className="text-sm font-semibold text-slate-900 mb-2">Support Summary</h4>
        {response.reasoning_summary.length ? (
          <ul className="text-xs text-slate-600 list-disc pl-4 space-y-1">
            {response.reasoning_summary.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-slate-500">No summary provided.</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2 text-[10px] text-slate-500">
        <span className="px-2 py-1 rounded-full bg-slate-100">Embed {response.timings.embedding_s}s</span>
        <span className="px-2 py-1 rounded-full bg-slate-100">Retrieve {response.timings.retrieve_s}s</span>
        <span className="px-2 py-1 rounded-full bg-slate-100">LLM {response.timings.llm_s}s</span>
        <span className="px-2 py-1 rounded-full bg-slate-100">Total {response.timings.total_s}s</span>
      </div>
    </div>
  );
}
