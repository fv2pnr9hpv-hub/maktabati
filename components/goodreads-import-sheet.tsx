'use client'

import { useState } from 'react'
import { FileUp, ImageDown, LoaderCircle } from 'lucide-react'
import { Sheet } from '@/components/sheet'
import { bookCount } from '@/lib/book-count'
import type { Book } from '@/lib/books'
import {
  GoodreadsFormatError,
  parseGoodreadsCsv,
  type GoodreadsParseResult,
  type ImportedBook,
  type ReadYearUpdate,
} from '@/lib/goodreads'

const MAX_FILE_BYTES = 10 * 1024 * 1024

export function GoodreadsImportSheet({
  open,
  onClose,
  books,
  onImport,
  coversLoading,
  onFetchMissingCovers,
}: {
  open: boolean
  onClose: () => void
  books: Book[]
  onImport: (books: ImportedBook[], readYearUpdates: ReadYearUpdate[]) => void
  coversLoading: boolean
  onFetchMissingCovers: () => void
}) {
  const missingCovers = books.filter((b) => !b.coverUrl).length
  const [result, setResult] = useState<GoodreadsParseResult | null>(null)
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)

  const reset = () => {
    setResult(null)
    setFileName('')
    setError(null)
  }

  const close = () => {
    reset()
    onClose()
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    reset()
    if (file.size > MAX_FILE_BYTES) {
      setError('الملف كبير جدًا. الحد الأقصى ١٠ ميغابايت.')
      return
    }
    setReading(true)
    try {
      const parsed = parseGoodreadsCsv(await file.text(), books)
      setFileName(file.name)
      setResult(parsed)
    } catch (e) {
      setError(e instanceof GoodreadsFormatError ? e.message : 'تعذّرت قراءة الملف.')
    } finally {
      setReading(false)
    }
  }

  const libraryCount = result?.books.filter((b) => b.shelf === 'library').length ?? 0
  const wishlistCount = result?.books.filter((b) => b.shelf === 'wishlist').length ?? 0

  return (
    <Sheet open={open} onClose={close} title="استيراد من Goodreads">
      <div className="flex flex-col gap-5">
        <ol className="flex flex-col gap-2 rounded-2xl bg-secondary p-4 text-sm leading-relaxed text-secondary-foreground">
          <li>
            {'١. افتح '}
            <a
              href="https://www.goodreads.com/review/import"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline underline-offset-4"
            >
              صفحة التصدير في Goodreads
            </a>
          </li>
          <li>{'٢. اضغط «Export Library» ثم نزّل ملف CSV.'}</li>
          <li>{'٣. ارفع الملف هنا.'}</li>
        </ol>

        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border bg-card px-4 py-8 text-center transition-colors hover:border-primary focus-within:border-primary">
          {reading ? (
            <LoaderCircle className="size-7 animate-spin text-primary" aria-hidden="true" />
          ) : (
            <FileUp className="size-7 text-primary" aria-hidden="true" />
          )}
          <span className="text-sm font-semibold">{fileName || 'اختر ملف goodreads_library_export.csv'}</span>
          <span className="text-xs text-muted-foreground">{'CSV فقط'}</span>
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              handleFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>

        {!result && (missingCovers > 0 || coversLoading) && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-card p-4 ring-1 ring-border">
            <p className="text-sm leading-relaxed text-muted-foreground">
              {coversLoading ? 'جارٍ البحث عن الأغلفة…' : `${bookCount(missingCovers)} بدون غلاف`}
            </p>
            <button
              type="button"
              onClick={onFetchMissingCovers}
              disabled={coversLoading}
              className="flex h-10 shrink-0 items-center gap-2 rounded-xl bg-secondary px-4 text-sm font-semibold text-secondary-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              {coversLoading ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <ImageDown className="size-4" aria-hidden="true" />
              )}
              جلب الأغلفة الناقصة
            </button>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}

        {result && (
          <div className="flex flex-col gap-4" aria-live="polite">
            <dl className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-card p-3 ring-1 ring-border">
                <dt className="text-xs text-muted-foreground">للمكتبة</dt>
                <dd className="text-xl font-bold">{libraryCount}</dd>
              </div>
              <div className="rounded-2xl bg-card p-3 ring-1 ring-border">
                <dt className="text-xs text-muted-foreground">للأمنيات</dt>
                <dd className="text-xl font-bold">{wishlistCount}</dd>
              </div>
              <div className="rounded-2xl bg-card p-3 ring-1 ring-border">
                <dt className="text-xs text-muted-foreground">مكرر</dt>
                <dd className="text-xl font-bold text-muted-foreground">{result.duplicates}</dd>
              </div>
            </dl>

            {result.books.length > 0 && (
              <ul className="flex max-h-48 flex-col divide-y divide-border overflow-y-auto rounded-2xl bg-card ring-1 ring-border">
                {result.books.slice(0, 50).map((b, i) => (
                  <li key={`${b.title}-${i}`} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <p dir="auto" className="truncate text-sm font-semibold">
                        {b.title}
                      </p>
                      <p dir="auto" className="truncate text-xs text-muted-foreground">
                        {b.author}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {b.shelf === 'wishlist' ? 'الأمنيات' : 'المكتبة'}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {result.readYearUpdates.length > 0 && (
              <p className="rounded-xl bg-secondary px-4 py-3 text-sm leading-relaxed text-secondary-foreground">
                {`سيتم إضافة سنة القراءة إلى ${bookCount(result.readYearUpdates.length, 'oblique')} في مكتبتك.`}
              </p>
            )}

            <button
              type="button"
              disabled={result.books.length === 0 && result.readYearUpdates.length === 0}
              onClick={() => {
                onImport(result.books, result.readYearUpdates)
                reset()
              }}
              className="h-12 rounded-2xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm transition-transform active:scale-[0.98] disabled:opacity-50"
            >
              {result.books.length > 0
                ? `استيراد ${bookCount(result.books.length, 'oblique')}`
                : result.readYearUpdates.length > 0
                  ? `تحديث سنة القراءة لـ ${bookCount(result.readYearUpdates.length, 'oblique')}`
                  : 'لا توجد كتب جديدة'}
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}
