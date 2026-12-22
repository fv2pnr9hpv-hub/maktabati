'use client'

import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { Sheet } from '@/components/sheet'
import { BookCover } from '@/components/book-cover'
import { BookForm } from '@/components/add-book-sheet'
import { StatusBadge } from '@/components/book-badges'
import { StarRatingDisplay } from '@/components/star-rating'
import type { Book } from '@/lib/books'

export function BookDetailsSheet({
  book,
  genres,
  onClose,
  onSave,
  onDelete,
}: {
  book: Book | null
  genres: string[]
  onClose: () => void
  onSave: (id: string, book: Omit<Book, 'id'>) => void
  onDelete: (book: Book) => void
}) {
  return (
    <Sheet open={book !== null} onClose={onClose} title="تفاصيل الكتاب">
      {book && <BookDetails key={book.id} book={book} genres={genres} onSave={onSave} onDelete={onDelete} />}
    </Sheet>
  )
}

function BookDetails({
  book,
  genres,
  onSave,
  onDelete,
}: {
  book: Book
  genres: string[]
  onSave: (id: string, book: Omit<Book, 'id'>) => void
  onDelete: (book: Book) => void
}) {
  const [editing, setEditing] = useState(false)
  const pending = book.id.startsWith('temp-')

  if (editing) {
    return (
      <BookForm
        initial={book}
        genres={genres}
        onSubmit={(updated) => onSave(book.id, updated)}
        onCancel={() => setEditing(false)}
      />
    )
  }

  const rows: { label: string; value?: string; ltr?: boolean }[] = [
    { label: 'المؤلف', value: book.author },
    { label: 'دار النشر', value: book.publisher },
    { label: 'التصنيف', value: book.genre },
    { label: 'ISBN', value: book.isbn, ltr: true },
    { label: 'الرف', value: book.shelf === 'library' ? 'مكتبتي' : 'قائمة الأمنيات' },
    ...(book.shelf === 'library' && book.status === 'read'
      ? [{ label: 'سنة القراءة', value: book.readYear ? String(book.readYear) : undefined, ltr: true }]
      : []),
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-4">
        <div className="w-24 shrink-0">
          <BookCover book={book} />
        </div>
        <div className="flex min-w-0 flex-col gap-2 pt-1">
          <h3 dir="auto" lang={book.language} className="text-pretty text-lg font-bold leading-snug">
            {book.title}
          </h3>
          <p dir="auto" lang={book.language} className="text-sm text-muted-foreground">
            {book.author}
          </p>
          {book.shelf === 'library' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge status={book.status} />
            </div>
          )}
          {book.shelf === 'library' &&
            book.status === 'read' &&
            (book.rating ? (
              <StarRatingDisplay value={book.rating} />
            ) : (
              <p className="text-xs text-muted-foreground">لم يتم التقييم بعد</p>
            ))}
        </div>
      </div>

      <dl className="flex flex-col divide-y divide-border rounded-2xl bg-card ring-1 ring-border">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
            <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
            <dd dir={row.ltr ? 'ltr' : 'auto'} className="min-w-0 truncate font-medium">
              {row.value || '—'}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => setEditing(true)}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
        >
          <Pencil className="size-4" aria-hidden="true" />
          تعديل
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => onDelete(book)}
          className="flex items-center justify-center gap-2 rounded-xl bg-secondary px-5 py-3 font-semibold text-destructive transition-opacity disabled:opacity-40"
        >
          <Trash2 className="size-4" aria-hidden="true" />
          حذف
        </button>
      </div>
    </div>
  )
}
