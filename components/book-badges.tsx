import { cn } from '@/lib/utils'
import {
  LANGUAGE_LABELS,
  STATUS_LABELS,
  type BookStatus,
  type Language,
} from '@/lib/books'

const STATUS_STYLES: Record<BookStatus, string> = {
  owned: 'bg-card text-foreground ring-1 ring-border',
  read: 'bg-primary text-primary-foreground',
}

export function StatusBadge({ status, className }: { status: BookStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold leading-5',
        STATUS_STYLES[status],
        className,
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  )
}

export function LanguageTag({ language }: { language: Language }) {
  return (
    <span className="inline-flex items-center rounded-md bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-secondary-foreground">
      {LANGUAGE_LABELS[language]}
    </span>
  )
}
