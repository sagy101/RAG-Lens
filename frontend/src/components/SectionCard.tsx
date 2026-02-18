import type { ReactNode } from "react";

interface Props {
  readonly title: string;
  readonly subtitle?: string;
  readonly action?: ReactNode;
  readonly className?: string;
  readonly children: ReactNode;
}

export default function SectionCard({ title, subtitle, action, className, children }: Props) {
  return (
    <section className={`glass-panel rounded-2xl p-5 ${className ?? ""}`.trim()}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-1 max-w-xs">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}
