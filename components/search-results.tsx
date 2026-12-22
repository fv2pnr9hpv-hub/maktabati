import { CircleCheck, Bookmark, SearchX, Plus } from 'lucide-react'
import { BookCover } from '@/components/book-cover'
import { LanguageTag, StatusBadge } from '@/components/book-badges'
import { matchesQuery, type Book } from '@/lib/books'

export function SearchResults({
  query,
  books,
  onAddToWishlist,
  onOpen,
}: {
  query: string
  books: Book[]
  onAddToWishlist: (title: string) => void
  onOpen: (book: Book) => void
}) {
  const results = books.filter((b) => matchesQuery(b, query))
  const owned = results.filter((b) => b.shelf === 'library').length

  return (
    <section aria-live="polite" aria-label="نتائج البحث" className="flex flex-col gap-3">
      {results.length > 0 ? (
        <>
          <p className="text-sm text-muted-foreground">
            {owned > 0 ? `موجود في مكتبتك (${owned})` : 'غير موجود في مكتبتك'}
            {' · '}
            {results.length} {'نتيجة'}
          </p>
          <ul className="flex flex-col gap-2.5">
            {results.map((book) => (
              <li key={book.id}>
                <button
                  type="button"
                  onClick={() => onOpen(book)}
                  aria-label={`عرض تفاصيل ${book.title}`}
                  className="flex w-full items-center gap-3 rounded-2xl bg-card p-3 text-start ring-1 ring-border transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                <div className="w-11 shrink-0">
                  <BookCover book={book} size="sm" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p dir="auto" lang={book.language} className="truncate font-semibold leading-snug">
                    {book.title}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    <span dir="auto" lang={book.language}>{book.author}</span>
                    {book.publisher ? (
                      <>
                        {' · '}
                        <span dir="auto">{book.publisher}</span>
                      </>
                    ) : null}
                    {book.isbn ? (
                      <>
                        {' · '}
                        <span dir="ltr" className="tabular-nums">{book.isbn}</span>
                      </>
                    ) : null}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <LanguageTag language={book.language} />
                    {book.shelf === 'library' && <StatusBadge status={book.status} />}
                  </div>
                </div>
                {book.shelf === 'library' ? (
                  <span className="flex shrink-0 flex-col items-center gap-0.5 text-[11px] font-semibold text-primary">
                    <CircleCheck className="size-6" aria-hidden="true" />
                    في مكتبتك
                  </span>
                ) : (
                  <span className="flex shrink-0 flex-col items-center gap-0.5 text-[11px] font-semibold text-muted-foreground">
                    <Bookmark className="size-6" aria-hidden="true" />
                    في الأمنيات
                  </span>
                )}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-10 text-center ring-1 ring-border">
          <SearchX className="size-8 text-muted-foreground" aria-hidden="true" />
          <div>
            <p className="font-semibold">هذا الكتاب ليس لديك</p>
            <p className="text-sm text-muted-foreground">لم نجد أي كتاب يطابق بحثك في مكتبتك أو قائمة أمنياتك.</p>
          </div>
          <button
            type="button"
            onClick={() => onAddToWishlist(query)}
            className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            <Plus className="size-4" aria-hidden="true" />
            أضفه إلى الأمنيات
          </button>
        </div>
      )}
    </section>
  )
}
