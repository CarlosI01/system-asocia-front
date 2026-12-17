import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type TabItem = { key: string; label: string; icon?: ReactNode }

export function Tabs({
  items,
  value,
  onChange,
  className,
}: {
  items: TabItem[]
  value: string
  onChange: (key: string) => void
  className?: string
}) {
  return (
    <div className={cn('flex gap-0.5 overflow-x-auto border-b border-[var(--border)]', className)}>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onChange(item.key)}
          className={cn(
            'flex shrink-0 items-center gap-1.5 rounded-t-lg border-b-2 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap transition-colors',
            value === item.key
              ? 'border-[var(--primary)] bg-[#f8faf9] text-[var(--primary)]'
              : 'border-transparent text-[var(--muted-foreground)] hover:bg-[#f7f9f8] hover:text-[var(--foreground)]',
          )}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </div>
  )
}
