'use client'

import { useState } from 'react'
import { BookOpen } from 'lucide-react'
import { BookCover } from '@/components/book-cover'
import { bookCount } from '@/lib/book-count'
import { CalligraphyTitle } from '@/components/calligraphy-title'
import { StatusBadge } from '@/components/book-badges'
import { FilterChips } from '@/components/filter-chips'
import { MAX_BULK_EDIT } from '@/components/bulk-edit-sheet'
import {
  SelectAllRow,
  SelectBox,
  SelectionActionBar,
  SelectToggleButton,
  useBookSelection,
} from '@/components/selection-controls'
import { collectGenres, type Book, type BookStatus, type Language } from '@/lib/books'
import { LIBRARY_SORT_OPTIONS, sortBooks, type BookSort } from '@/lib/sort-books'
import { cn } from '@/lib/utils'

type LanguageFilter = 'all' | Language

const LANGUAGE_OPTIONS: { value: LanguageFilter; label: string }[] = [
  { value: 'all', label: 'الكل' },
  { value: 'ar', label: 'عربي' },
  { value: 'en', label: 'إنجليزي' },
]

type StatusFilter = 'all' | BookStatus

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'كل الحالات' },
  { value: 'owned', label: 'غير مقروء' },
  { value: 'read', label: 'تمت قراءته' },
]

export function LibraryTab({
  books,
  onOpen,
  onDeleteMany,
  onShare,
  onEditMany,
}: {
  books: Book[]
  onOpen: (book: Book) => void
  onDeleteMany: (ids: string[]) => Promise<void>
  onShare: (books: Book[]) => void
  onEditMany: (books: Book[]) => void
}) {
  const [language, setLanguage] = useState<LanguageFilter>('all')
  const [genre, setGenre] = useState<string>('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [sort, setSort] = useState<BookSort>('recent')

  const genreOptions = [
    { value: 'all', label: 'كل التصنيفات' },
    ...collectGenres(books).map((g) => ({ value: g, label: g })),
  ]

  const visible = sortBooks(
    books.filter(
      (b) =>
        (language === 'all' || b.language === language) &&
        (genre === 'all' || b.genre === genre) &&
        (status === 'all' || b.status === status),
    ),
    sort,
  )

  const selection = useBookSelection(visible)
  const { selecting } = selection

  return (
    <section aria-labelledby="library-heading" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <CalligraphyTitle name="maktabati" as="h2" id="library-heading" className="h-8" />
        <div className="flex items-center gap-2">
          <p className="text-sm text-muted-foreground">
            {visible.length === books.length
              ? `${bookCount(books.length)} في مكتبتي`
              : `${visible.length} من ${bookCount(books.length, 'oblique')} في مكتبتي`}
          </p>
          <SelectToggleButton selection={selection} />
        </div>
      </div>

      {selecting ? (
        <SelectAllRow selection={selection} />
      ) : (
        <div className="flex flex-col gap-2">
          <FilterChips label="اللغة" options={LANGUAGE_OPTIONS} value={language} onChange={setLanguage} />
          <FilterChips label="حالة القراءة" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
          <FilterChips label="التصنيف" options={genreOptions} value={genre} onChange={setGenre} />
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-xs font-medium text-muted-foreground">ترتيب حسب</span>
            <FilterChips label="ترتيب حسب" options={LIBRARY_SORT_OPTIONS} value={sort} onChange={setSort} />
          </div>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed py-12 text-center text-muted-foreground">
          <BookOpen className="size-6" aria-hidden="true" />
          <p className="text-sm">
            {books.length === 0
              ? 'مكتبتك فارغة. أضف كتابك الأول بزر + أو استورد من Goodreads.'
              : 'لا توجد كتب تطابق هذا الفلتر.'}
          </p>
        </div>
      ) : (
        <ul className={cn('grid grid-cols-3 gap-x-3 gap-y-5', selecting && 'pb-20')}>
          {visible.map((book) => {
            const isSelected = selection.isSelected(book.id)
            return (
              <li key={book.id} className="relative">
                <button
                  type="button"
                  onClick={() => (selecting ? selection.toggle(book.id) : onOpen(book))}
                  aria-pressed={selecting ? isSelected : undefined}
                  className="flex w-full flex-col gap-2 rounded-lg text-start outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div
                    className={cn(
                      'relative w-full rounded-md transition-all active:scale-[0.98]',
                      selecting && isSelected && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
                      selecting && !isSelected && 'opacity-70',
                    )}
                  >
                    <BookCover book={book} />
                    <StatusBadge status={book.status} className="absolute bottom-1.5 end-1.5 shadow-sm" />
                    {selecting && (
                      <SelectBox checked={isSelected} className="absolute top-1.5 start-1.5 shadow-sm" />
                    )}
                  </div>
                  <div className="flex w-full min-w-0 flex-col">
                    <p dir="auto" lang={book.language} className="truncate text-[13px] font-semibold leading-snug">
                      {book.title}
                    </p>
                    <p dir="auto" lang={book.language} className="truncate text-xs text-muted-foreground">
                      {book.author}
                    </p>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <SelectionActionBar
        selection={selection}
        onShare={onShare}
        onDeleteMany={onDeleteMany}
        maxEdit={MAX_BULK_EDIT}
        onEdit={(selected) => {
          selection.exit()
          onEditMany(selected)
        }}
      />
    </section>
  )
}
