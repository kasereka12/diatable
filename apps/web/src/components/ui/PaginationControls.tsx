import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

interface PaginationControlsProps {
  page: number // 0-indexed
  totalPages: number
  onPageChange: (page: number) => void
  className?: string
}

const INK = '#1f1a17'
const LINE = '#e8dfd2'
const MUTED = '#6b5d54'

/** "‹ 1 2 3 … 9 ›": numbered pages, the current one filled (same look as the public site). */
export default function PaginationControls({ page, totalPages, onPageChange, className = '' }: PaginationControlsProps) {
  const { t } = useTranslation()
  if (totalPages <= 1) return null

  const pages: (number | '…')[] = []
  for (let i = 0; i < totalPages; i++) {
    if (i === 0 || i === totalPages - 1 || Math.abs(i - page) <= 1) pages.push(i)
    else if (pages[pages.length - 1] !== '…') pages.push('…')
  }
  const arrow = 'w-10 h-10 rounded-full flex items-center justify-center border transition-colors disabled:opacity-30 disabled:pointer-events-none hover:bg-black/[0.04]'

  return (
    <nav className={`flex items-center justify-center gap-1.5 ${className}`} aria-label={t('common.page_of', { page: page + 1, total: totalPages })}>
      <button type="button" className={arrow} style={{ borderColor: LINE, color: INK }} disabled={page === 0} onClick={() => onPageChange(page - 1)} aria-label={t('rd.prev_page')}>
        <ChevronLeft size={18} />
      </button>
      {pages.map((p, i) => p === '…' ? (
        <span key={`gap-${i}`} className="w-8 text-center" style={{ color: MUTED }}>…</span>
      ) : (
        <button
          key={p}
          type="button"
          onClick={() => onPageChange(p)}
          aria-current={p === page ? 'page' : undefined}
          className="min-w-10 h-10 px-2 rounded-full text-sm font-bold transition-colors"
          style={p === page ? { backgroundColor: INK, color: '#fff' } : { color: INK }}
        >
          {p + 1}
        </button>
      ))}
      <button type="button" className={arrow} style={{ borderColor: LINE, color: INK }} disabled={page >= totalPages - 1} onClick={() => onPageChange(page + 1)} aria-label={t('rd.next_page')}>
        <ChevronRight size={18} />
      </button>
    </nav>
  )
}
