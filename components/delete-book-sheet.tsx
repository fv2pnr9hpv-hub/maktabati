'use client'

import { Trash2 } from 'lucide-react'
import { Sheet } from '@/components/sheet'
import type { Book } from '@/lib/books'

export function DeleteBookSheet({
  book,
  onClose,
  onConfirm,
}: {
  book: Book | null
  onClose: () => void
  onConfirm: (id: string) => void
}) {
  return (
    <Sheet open={book !== null} onClose={onClose} title="حذف الكتاب">
      {book && (
        <div className="flex flex-col gap-5">
          <p className="leading-relaxed text-pretty text-muted-foreground">
            {'هل تريد حذف '}
            <span dir="auto" lang={book.language} className="font-semibold text-foreground">
              «{book.title}»
            </span>
            {' نهائياً؟ لا يمكن التراجع عن هذا الإجراء.'}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onConfirm(book.id)}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-destructive font-semibold text-primary-foreground transition-opacity hover:opacity-90 active:scale-[0.98]"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              حذف
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-12 flex-1 rounded-2xl bg-secondary font-semibold text-secondary-foreground transition-colors hover:bg-secondary/80"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
