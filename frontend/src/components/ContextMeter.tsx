interface Props {
  readonly label: string;
  readonly used: number;
  readonly total: number;
  readonly accent?: string;
  readonly suffix?: string;
}

export default function ContextMeter({ label, used, total, accent, suffix }: Props) {
  const ratio = total > 0 ? Math.min(used / total, 1) : 0;
  const percent = Math.round(ratio * 100);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span>{label}</span>
        <span>
          {used}/{total} {suffix ?? "tokens"} ({percent}%)
        </span>
      </div>
      <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{ width: `${percent}%`, background: accent ?? "#1f8a70" }}
        />
      </div>
    </div>
  );
}
