import type { ReactNode } from 'react'

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#6b7a72]">
            <span className="h-px w-5 bg-[#a9b8b0]" aria-hidden="true" />
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-[25px] font-semibold leading-tight tracking-[-0.025em] text-[var(--foreground)]">{title}</h1>
        {description ? (
          <p className="mt-1.5 max-w-3xl text-[12.5px] leading-relaxed text-[var(--muted-foreground)]">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'green',
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: ReactNode
  tone?: 'green' | 'blue' | 'amber' | 'violet' | 'red'
}) {
  const tones = {
    green: 'bg-[#e8f3ec] text-[#1b6b4a]',
    blue: 'bg-[#eaf1f8] text-[#37628e]',
    amber: 'bg-[#fbf3e5] text-[#95621c]',
    violet: 'bg-[#f0eef8] text-[#61508f]',
    red: 'bg-[#fbeceb] text-[#a8403c]',
  }[tone]

  return (
    <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.035)]">
      <div className="flex items-start justify-between gap-3">
        <span className="min-h-[27px] min-w-0 pr-1 text-[10px] font-bold uppercase leading-[1.35] tracking-[0.09em] text-[var(--muted-foreground)] sm:min-h-0">
          {label}
        </span>
        {icon ? <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${tones}`}>{icon}</span> : null}
      </div>
      <p className="mt-2 truncate text-[25px] font-semibold leading-none tracking-[-0.03em] text-[var(--foreground)] tabular-nums">
        {value}
      </p>
      {hint ? <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">{hint}</p> : null}
    </div>
  )
}
