'use client'

import { useState } from 'react'
import { Bookmark, CircleCheck, CircleHelp, ScanBarcode } from 'lucide-react'
import { Sheet } from '@/components/sheet'
import { normalizeArabic, type Book } from '@/lib/books'

type Result = { isbn: string; book?: Book }

export function ScanSheet({
  open,
  onClose,
  books,
  onAddToWishlist,
}: {
  open: boolean
  onClose: () => void
  books: Book[]
  onAddToWishlist: (isbn: string) => void
}) {
  const [isbn, setIsbn] = useState('')
  const [result, setResult] = useState<Result | null>(null)

  const check = (value: string) => {
    const code = normalizeArabic(value)
    if (!code) return
    setIsbn(value)
    setResult({ isbn: code, book: books.find((b) => b.isbn === code) })
  }

  const simulateScan = () => {
    const pool = [...books.map((b) => b.isbn), '9780141439518']
    check(pool[Math.floor(Math.random() * pool.length)])
  }

  const handleClose = () => {
    setResult(null)
    setIsbn('')
    onClose()
  }

  return (
    <Sheet open={open} onClose={handleClose} title="فحص سريع بالباركود">
      <div className="flex flex-col gap-4">
        <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-2xl bg-foreground text-background">
          <div className="relative h-1/2 w-3/4 rounded-xl border-2 border-background/70">
            <span className="absolute inset-x-3 top-1/2 h-0.5 animate-pulse rounded-full bg-cover-sand" />
          </div>
          <p className="absolute bottom-3 text-xs opacity-70">وجّه الكاميرا نحو باركود الكتاب</p>
        </div>

        <button
          type="button"
          onClick={simulateScan}
          className="flex items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground"
        >
          <ScanBarcode className="size-5" aria-hidden="true" />
          امسح الآن
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            check(isbn)
          }}
          className="flex gap-2"
        >
          <label htmlFor="isbn-input" className="sr-only">
            رقم ISBN
          </label>
          <input
            id="isbn-input"
            dir="ltr"
            inputMode="numeric"
            placeholder="أو أدخل رقم ISBN يدوياً"
            value={isbn}
            onChange={(e) => setIsbn(e.target.value)}
            className="min-w-0 flex-1 rounded-xl bg-card px-3 py-2.5 text-end tabular-nums ring-1 ring-border outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
          />
          <button type="submit" className="rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">
            تحقّق
          </button>
        </form>

        {result && (
          <div role="status" className="rounded-2xl bg-card p-4 ring-1 ring-border animate-in fade-in">
            {result.book?.shelf === 'library' ? (
              <div className="flex items-center gap-3">
                <CircleCheck className="size-8 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-bold text-primary">لديك هذا الكتاب بالفعل</p>
                  <p dir="auto" className="truncate text-sm">{result.book.title}</p>
                </div>
              </div>
            ) : result.book ? (
              <div className="flex items-center gap-3">
                <Bookmark className="size-8 shrink-0 text-foreground" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-bold">موجود في قائمة مطلوباتك</p>
                  <p dir="auto" className="truncate text-sm">{result.book.title}</p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <CircleHelp className="size-8 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <div>
                    <p className="font-bold">ليس في مكتبتك</p>
                    <p dir="ltr" className="text-end text-sm text-muted-foreground tabular-nums">{result.isbn}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleClose()
                    onAddToWishlist(result.isbn)
                  }}
                  className="rounded-xl bg-secondary py-2.5 text-sm font-semibold text-secondary-foreground"
                >
                  إضافة إلى قائمة الأمنيات
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </Sheet>
  )
}
