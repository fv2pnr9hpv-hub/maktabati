import { cn } from '@/lib/utils'
import type { Book } from '@/lib/books'

const TONES = [
  'bg-foreground text-background',
  'bg-primary text-primary-foreground',
  'bg-cover-sand text-foreground',
] as const

function toneFor(id: string) {
  let hash = 0
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return TONES[hash % TONES.length]
}

export function BookCover({
  book,
  size = 'md',
  className,
}: {
  book: Book
  size?: 'sm' | 'md'
  className?: string
}) {
  const isSmall = size === 'sm'
  if (book.coverUrl) {
    return (
      <div
        aria-hidden="true"
        className={cn('relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-secondary shadow-sm', className)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- local data URL, not optimizable */}
        <img src={book.coverUrl} alt="" className="size-full object-cover" />
        <span className="absolute inset-y-0 start-0 w-1.5 bg-foreground/20" />
      </div>
    )
  }
  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative isolate flex aspect-[2/3] w-full flex-col overflow-hidden rounded-lg shadow-sm',
        toneFor(book.id),
        className,
      )}
    >
      <span className="absolute inset-y-0 start-0 w-1.5 bg-foreground/25" />
      <span className="absolute inset-y-0 start-1.5 w-px bg-background/20" />
      <div
        className={cn(
          'm-2 flex flex-1 flex-col items-center justify-center rounded-sm border border-current/25 text-center',
          isSmall ? 'ms-3 gap-1 p-1' : 'ms-4 gap-2 p-2',
        )}
      >
        <p
          dir="auto"
          lang={book.language}
          className={cn(
            'line-clamp-4 font-semibold leading-snug text-balance',
            isSmall ? 'text-[10px]' : 'text-sm',
          )}
        >
          {book.title}
        </p>
        {!isSmall && <span className="h-px w-6 bg-current/40" />}
        {!isSmall && (
          <p dir="auto" lang={book.language} className="line-clamp-2 text-[11px] leading-tight opacity-75">
            {book.author}
          </p>
        )}
      </div>
    </div>
  )
}
