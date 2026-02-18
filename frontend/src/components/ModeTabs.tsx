interface Props {
  readonly modes: string[];
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly labels?: Record<string, string>;
}

const COLOR_MAP: Record<string, string> = {
  auto: "border-slate-900 text-slate-900",
  bm25: "border-amber-500 text-amber-700",
  semantic: "border-emerald-500 text-emerald-700",
  hybrid: "border-blue-500 text-blue-700",
  mmr: "border-violet-500 text-violet-700",
  rule: "border-slate-600 text-slate-700",
  llm: "border-rose-500 text-rose-600",
};

export default function ModeTabs({ modes, value, onChange, labels }: Props) {
  return (
    <div className="flex flex-wrap gap-2">
      {modes.map((mode) => {
        const isActive = value === mode;
        const colors = COLOR_MAP[mode] ?? "border-slate-300 text-slate-700";
        return (
          <button
            key={mode}
            type="button"
            onClick={() => onChange(mode)}
            className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-all ${
              isActive ? `${colors} bg-white shadow-sm` : "border-slate-200 text-slate-500 hover:border-slate-300"
            }`}
          >
            {labels?.[mode] ?? mode.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
