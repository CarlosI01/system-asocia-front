import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { statusLabel, statusTone, type Tone } from '@/lib/format'

const tones: Record<Tone, string> = {
  green: 'bg-[#e8f3ec] text-[#1b6b4a] ring-[#cfe6da]',
  amber: 'bg-[#fbf3e5] text-[#95621c] ring-[#eeddbe]',
  red: 'bg-[#fbeceb] text-[#a8403c] ring-[#f0d2d1]',
  blue: 'bg-[#eaf1f8] text-[#37628e] ring-[#d4e2f0]',
  violet: 'bg-[#f0eef8] text-[#61508f] ring-[#e1dcf0]',
  gray: 'bg-[#f2f4f3] text-[#5e6b64] ring-[#e2e7e4]',
}

export function Badge({
  children,
  tone = 'gray',
  className,
}: {
  children: ReactNode
  tone?: Tone
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold whitespace-nowrap ring-1 ring-inset',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function StatusBadge({ value }: { value: string | null | undefined }) {
  return <Badge tone={statusTone(value)}>{statusLabel(value)}</Badge>
}
