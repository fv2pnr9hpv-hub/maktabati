'use client'

import { bookCount } from '@/lib/book-count'
import { Bookmark, Share2, Trash2 } from 'lucide-react'
import { BookCover } from '@/components/book-cover'
import { CalligraphyTitle } from '@/components/calligraphy-title'
import { LanguageTag } from '@/components/book-badges'
import { useState } from 'react'
import { FilterChips } from '@/components/filter-chips'
import {
  SelectAllRow,
  SelectBox,
  SelectionActionBar,
  SelectToggleButton,
  useBookSelection,
} from '@/components/selection-controls'
import type { Book } from '@/lib/books'
import { WISHLIST_SORT_OPTIONS, sortBooks, type BookSort } from '@/lib/sort-books'
import { cn } from '@/lib/utils'

export function WishlistTab({
  books,
  onMove,
  onOpen,
  onDelete,
  onDeleteMany,
  onShare,
}: {
  books: Book[]
  onMove: (id: string) => void
  onOpen: (book: Book) => void
  onDelete: (book: Book) => void
  onDeleteMany: (ids: string[]) => Promise<void>
  onShare: (books: Book[]) => void
}) {
  const [sort, setSort] = useState<BookSort>('recent')
  const sorted = sortBooks(books, sort)
  const selection = useBookSelection(sorted)
  const { selecting } = selection

  return (
    <section aria-labelledby="wishlist-heading" className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <CalligraphyTitle name="wishlist" as="h2" id="wishlist-heading" className="h-8" />
        <div className="flex items-center gap-2">
          <p className="text-sm text-muted-foreground">
            {bookCount(books.length)}
          </p>
          <SelectToggleButton selection={selection} />
        </div>
      </div>

      {selecting ? (
        <SelectAllRow selection={selection} />
      ) : (
        books.length > 1 && (
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-xs font-medium text-muted-foreground">ترتيب حسب</span>
            <FilterChips label="ترتيب حسب" options={WISHLIST_SORT_OPTIONS} value={sort} onChange={setSort} />
          </div>
        )
      )}

      {sorted.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed py-12 text-center text-muted-foreground">
          <Bookmark className="size-6" aria-hidden="true" />
          <p className="text-sm">قائمتك فارغة. أضف الكتب التي تنوي شراءها.</p>
        </div>
      ) : (
        <ul className={cn('flex flex-col gap-3', selecting && 'pb-20')}>
          {sorted.map((book) => {
            const isSelected = selection.isSelected(book.id)
            return (
              <li
                key={book.id}
                className={cn(
                  'flex items-center gap-3 rounded-2xl bg-card p-3 ring-1 ring-border transition-shadow',
                  selecting && isSelected && 'ring-2 ring-primary',
                )}
              >
                <button
                  type="button"
                  onClick={() => (selecting ? selection.toggle(book.id) : onOpen(book))}
                  aria-pressed={selecting ? isSelected : undefined}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-start outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {selecting && <SelectBox checked={isSelected} />}
                  <div className="w-14 shrink-0">
                    <BookCover book={book} size="sm" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="min-w-0">
                      <p dir="auto" lang={book.language} className="truncate font-semibold leading-snug">
                        {book.title}
                      </p>
                      <p dir="auto" lang={book.language} className="truncate text-sm text-muted-foreground">
                        {book.author}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <LanguageTag language={book.language} />
                    </div>
                  </div>
                </button>
                {!selecting && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onMove(book.id)}
                      className="rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 active:scale-95"
                    >
                      انقله إلى مكتبتي
                    </button>
                    <button
                      type="button"
                      onClick={() => onShare([book])}
                      className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground active:scale-95"
                    >
                      <Share2 className="size-4" aria-hidden="true" />
                      <span className="sr-only">مشاركة {book.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(book)}
                      className="flex size-8 items-center justify-center rounded-full text-destructive transition-colors hover:bg-secondary active:scale-95"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                      <span className="sr-only">حذف {book.title}</span>
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <SelectionActionBar selection={selection} onShare={onShare} onDeleteMany={onDeleteMany} />
    </section>
  )
}
