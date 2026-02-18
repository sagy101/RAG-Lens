import type { AskResponse } from "../lib/api";

interface Props {
  readonly response: AskResponse | null;
}

export default function DecisionCard({ response }: Props) {
  if (!response) {
    return (
      <div className="text-xs text-slate-500">
        No decision yet. Run a query to see how auto-selection works.
      </div>
    );
  }

  const { decision } = response;

  return (
    <div className="space-y-2 text-xs text-slate-600">
      <div className="flex items-center justify-between">
        <span className="text-slate-500">Requested</span>
        <span className="font-semibold text-slate-900">{decision.requested}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-slate-500">Strategy</span>
        <span className="font-semibold text-slate-900">{decision.strategy}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-slate-500">Selected</span>
        <span className="font-semibold text-slate-900">{decision.selected}</span>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white/70 p-3 text-[11px] text-slate-500">
        Reason: <span className="font-medium text-slate-700">{decision.reason}</span>
      </div>
    </div>
  );
}
