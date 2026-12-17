import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { PaginationMeta } from '@/types/api'

export function Pagination({
  meta,
  onChange,
}: {
  meta?: PaginationMeta | null
  onChange: (page: number) => void
}) {
  if (!meta || meta.totalPages <= 1) return null

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-5 py-3 text-[11.5px] text-[var(--muted-foreground)]">
      <span>
        Página <strong className="font-semibold text-[var(--foreground)]">{meta.page}</strong> de {meta.totalPages}
        <span className="mx-1.5 text-[#c1c8c3]">·</span>
        {meta.total} registros
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--border)] bg-white text-[var(--muted-foreground)] transition hover:border-[#cfd6d1] hover:bg-[#f5f7f5] hover:text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
          onClick={() => onChange(meta.page - 1)}
          disabled={meta.page <= 1}
          aria-label="Página anterior"
        >
          <ChevronLeft size={15} />
        </button>
        <button
          type="button"
          className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--border)] bg-white text-[var(--muted-foreground)] transition hover:border-[#cfd6d1] hover:bg-[#f5f7f5] hover:text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
          onClick={() => onChange(meta.page + 1)}
          disabled={meta.page >= meta.totalPages}
          aria-label="Página siguiente"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  )
}
