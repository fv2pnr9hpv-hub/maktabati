'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Sheet } from '@/components/sheet'
import { BookCover } from '@/components/book-cover'
import { Segmented, fieldClass } from '@/components/form-controls'
import { StarRatingInput } from '@/components/star-rating'
import { bookCount } from '@/lib/book-count'
import { GENRES, MIN_READ_YEAR, STATUS_LABELS, type Book } from '@/lib/books'
import { cn } from '@/lib/utils'

export const MAX_BULK_EDIT = 20

type Draft = Book & { readYearText: string }

const toDraft = (book: Book): Draft => ({ ...book, readYearText: book.readYear ? String(book.readYear) : '' })

export function BulkEditSheet({
  books,
  genres,
  onClose,
  onSave,
}: {
  books: Book[] | null
  genres: string[]
  onClose: () => void
  onSave: (books: Book[]) => void
}) {
  return (
    <Sheet open={books !== null} onClose={onClose} title={books ? `تعديل ${bookCount(books.length, 'oblique')}` : 'تعديل'}>
      {books && <BulkEditForm key={books.map((b) => b.id).join()} books={books} genres={genres} onCancel={onClose} onSave={onSave} />}
    </Sheet>
  )
}

function BulkEditForm({
  books,
  genres,
  onCancel,
  onSave,
}: {
  books: Book[]
  genres: string[]
  onCancel: () => void
  onSave: (books: Book[]) => void
}) {
  const [drafts, setDrafts] = useState<Draft[]>(() => books.map(toDraft))
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(books.length > 3 ? books.map((b) => b.id) : []))
  const genreOptions = genres.length > 0 ? genres : [...GENRES]
  const currentYear = new Date().getFullYear()
  const yearOptions = Array.from({ length: currentYear - MIN_READ_YEAR + 1 }, (_, i) => currentYear - i)
  const allCollapsed = drafts.every((d) => collapsed.has(d.id))
  const complete = drafts.every((d) => d.title.trim() && d.author.trim())

  const update = (id: string, patch: Partial<Draft>) =>
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)))

  const toggle = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!complete) return
        onSave(
          drafts.map(({ readYearText, ...d }) => {
            const isRead = d.shelf === 'library' && d.status === 'read'
            const readYear = isRead && readYearText ? Number(readYearText) : undefined
            return {
              ...d,
              title: d.title.trim(),
              author: d.author.trim(),
              publisher: (d.publisher ?? '').trim(),
              readYear,
              readThisYear: isRead && (readYear !== undefined ? readYear === currentYear : d.readThisYear),
              rating: isRead && d.rating ? d.rating : undefined,
            }
          }),
        )
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">عدّل ما تريد ثم احفظ.</p>
        {drafts.length > 1 && (
          <button
            type="button"
            onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(drafts.map((d) => d.id)))}
            className="shrink-0 rounded-full px-3 py-1 text-xs font-semibold text-primary hover:bg-secondary"
          >
            {allCollapsed ? 'فتح الكل' : 'طيّ الكل'}
          </button>
        )}
      </div>

      <ul className="flex flex-col gap-3">
        {drafts.map((d, index) => {
          const isCollapsed = collapsed.has(d.id)
          const isRead = d.shelf === 'library' && d.status === 'read'
          const label = d.title || `الكتاب ${index + 1}`
          const genre = genreOptions.includes(d.genre) ? d.genre : d.genre || genreOptions[0]
          const options = genreOptions.includes(genre) ? genreOptions : [genre, ...genreOptions]
          return (
            <li key={d.id} className="flex gap-3 rounded-2xl bg-card p-3 ring-1 ring-border">
              <div className="w-14 shrink-0 self-start">
                <BookCover book={d} />
              </div>
              {isCollapsed ? (
                <button
                  type="button"
                  onClick={() => toggle(d.id)}
                  aria-expanded={false}
                  aria-controls={`bulk-fields-${d.id}`}
                  className="flex min-w-0 flex-1 flex-col items-start gap-1 self-center rounded-lg text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span dir="auto" className="w-full truncate text-sm font-semibold">
                    {d.title.trim() || 'بدون عنوان'}
                  </span>
                  <span dir="auto" className="w-full truncate text-xs text-muted-foreground">
                    {[
                      d.author.trim() || 'بدون مؤلف',
                      d.shelf === 'library' ? STATUS_LABELS[isRead ? 'read' : 'owned'] : null,
                      isRead && d.rating ? `${d.rating} من 5` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  {!(d.title.trim() && d.author.trim()) && (
                    <span className="text-xs text-destructive">ينقصه العنوان أو المؤلف</span>
                  )}
                </button>
              ) : (
                <div id={`bulk-fields-${d.id}`} className="flex min-w-0 flex-1 flex-col gap-2">
                  <label className="sr-only" htmlFor={`bulk-title-${d.id}`}>{`عنوان ${label}`}</label>
                  <input
                    id={`bulk-title-${d.id}`}
                    dir="rtl"
                    maxLength={200}
                    value={d.title}
                    onChange={(e) => update(d.id, { title: e.target.value })}
                    placeholder="عنوان الكتاب"
                    className={cn(fieldClass, 'py-2 text-sm')}
                  />
                  <label className="sr-only" htmlFor={`bulk-author-${d.id}`}>{`مؤلف ${label}`}</label>
                  <input
                    id={`bulk-author-${d.id}`}
                    dir="rtl"
                    maxLength={120}
                    value={d.author}
                    onChange={(e) => update(d.id, { author: e.target.value })}
                    placeholder="المؤلف"
                    className={cn(fieldClass, 'py-2 text-sm')}
                  />
                  <label className="sr-only" htmlFor={`bulk-publisher-${d.id}`}>{`دار نشر ${label}`}</label>
                  <input
                    id={`bulk-publisher-${d.id}`}
                    dir="rtl"
                    maxLength={120}
                    value={d.publisher ?? ''}
                    onChange={(e) => update(d.id, { publisher: e.target.value })}
                    placeholder="دار النشر (اختياري)"
                    className={cn(fieldClass, 'py-2 text-sm')}
                  />
                  <label className="sr-only" htmlFor={`bulk-genre-${d.id}`}>{`تصنيف ${label}`}</label>
                  <select
                    id={`bulk-genre-${d.id}`}
                    value={genre}
                    onChange={(e) => update(d.id, { genre: e.target.value })}
                    className={cn(fieldClass, 'py-2 text-sm')}
                  >
                    {options.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  {d.shelf === 'library' && (
                    <Segmented
                      legend={`حالة ${label}`}
                      value={d.status}
                      onChange={(status) => update(d.id, { status })}
                      options={(['owned', 'read'] as const).map((v) => ({ value: v, label: STATUS_LABELS[v] }))}
                    />
                  )}
                  {isRead && (
                    <>
                      <label className="sr-only" htmlFor={`bulk-year-${d.id}`}>{`سنة قراءة ${label}`}</label>
                      <select
                        id={`bulk-year-${d.id}`}
                        value={d.readYearText}
                        onChange={(e) => update(d.id, { readYearText: e.target.value })}
                        className={cn(fieldClass, 'py-2 text-sm')}
                      >
                        <option value="">سنة القراءة (اختياري)</option>
                        {yearOptions.map((year) => (
                          <option key={year} value={String(year)}>
                            {year}
                          </option>
                        ))}
                      </select>
                      <StarRatingInput
                        compact
                        legend={`تقييم ${label}`}
                        value={d.rating ?? 0}
                        onChange={(rating) => update(d.id, { rating })}
                      />
                    </>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={() => toggle(d.id)}
                aria-expanded={!isCollapsed}
                aria-controls={`bulk-fields-${d.id}`}
                aria-label={`${isCollapsed ? 'فتح' : 'طيّ'} ${label}`}
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <ChevronDown className={cn('size-4 transition-transform', !isCollapsed && 'rotate-180')} aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>

      {!complete && <p className="text-xs text-muted-foreground">أكمل العنوان والمؤلف لكل كتاب.</p>}

      <div className="mt-2 flex gap-2">
        <button
          type="submit"
          disabled={!complete}
          className="flex-1 rounded-xl bg-primary py-3 font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
        >
          حفظ التعديلات
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl bg-secondary px-5 py-3 font-semibold text-secondary-foreground"
        >
          إلغاء
        </button>
      </div>
    </form>
  )
}
