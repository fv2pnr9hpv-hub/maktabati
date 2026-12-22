'use client'

import { useState } from 'react'
import { ChevronDown, Globe, Loader2 } from 'lucide-react'
import { lookupIsbn } from '@/app/actions/isbn'
import { extractCoverDetails, type PublisherSource } from '@/app/actions/cover-ai'
import { AI_SCAN_LIMIT } from '@/lib/scan-limit'
import { Sheet } from '@/components/sheet'
import { CoverPicker } from '@/components/cover-picker'
import { useCanAiScan } from '@/components/ai-scan-context'
import { StarRatingInput } from '@/components/star-rating'
import { Segmented, fieldClass } from '@/components/form-controls'
import { BatchCoverReview, useBatchCovers } from '@/components/batch-cover-add'
import { cn } from '@/lib/utils'

const PUBLISHER_NOTES: Record<PublisherSource, string | undefined> = {
  cover: undefined,
  logo: 'تم التعرّف على دار النشر من شعارها',
  library: 'تمت مطابقة دار النشر مع كتبك السابقة',
  web: 'تم العثور على دار النشر عبر الإنترنت',
  none: 'لم نتعرّف على دار النشر',
}
import {
  GENRES,
  LANGUAGE_LABELS,
  MIN_READ_YEAR,
  STATUS_LABELS,
  type BookStatus,
  type Language,
  type Shelf,
  type Book,
} from '@/lib/books'

export type AddBookDraft = { shelf: Shelf; title?: string; isbn?: string }

export function AddBookSheet({
  draft,
  genres,
  onClose,
  onAdd,
  onAddMany,
}: {
  draft: AddBookDraft | null
  genres: string[]
  onClose: () => void
  onAdd: (book: Omit<Book, 'id'>) => void
  onAddMany: (books: Omit<Book, 'id'>[]) => void
}) {
  const canAiScan = useCanAiScan()
  const batch = useBatchCovers(canAiScan)
  const [batchShelf, setBatchShelf] = useState<Shelf | null>(null)

  const closeBatch = () => {
    batch.reset()
    setBatchShelf(null)
  }

  return (
    <Sheet
      open={draft !== null}
      onClose={() => {
        closeBatch()
        onClose()
      }}
      title={batchShelf ? 'إضافة عدة كتب من الصور' : 'إضافة كتاب جديد'}
    >
      {draft && batchShelf && (
        <BatchCoverReview
          batch={batch}
          shelf={batchShelf}
          genres={genres}
          onCancel={closeBatch}
          onSubmit={(books) => {
            closeBatch()
            onAddMany(books)
          }}
        />
      )}
      {draft && !batchShelf && (
        <BookForm
          key={JSON.stringify(draft)}
          draft={draft}
          genres={genres}
          onSubmit={onAdd}
          onMultipleFiles={(files, shelf) => {
            setBatchShelf(shelf)
            void batch.start(files)
          }}
        />
      )}
    </Sheet>
  )
}

const NEW_GENRE = '__new__'

export function BookForm({
  draft,
  initial,
  genres,
  onSubmit,
  onCancel,
  onMultipleFiles,
}: {
  draft?: AddBookDraft
  initial?: Book
  genres: string[]
  onSubmit: (book: Omit<Book, 'id'>) => void
  onCancel?: () => void
  onMultipleFiles?: (files: File[], shelf: Shelf) => void
}) {
  const startTitle = initial?.title ?? draft?.title ?? ''
  const [shelf, setShelf] = useState<Shelf>(initial?.shelf ?? draft?.shelf ?? 'library')
  const [title, setTitle] = useState(startTitle)
  const [author, setAuthor] = useState(initial?.author ?? '')
  const [publisher, setPublisher] = useState(initial?.publisher ?? '')
  const [isbn, setIsbn] = useState(initial?.isbn ?? draft?.isbn ?? '')
  const [language, setLanguage] = useState<Language>(
    initial?.language ?? (/[a-z]/i.test(startTitle) ? 'en' : 'ar'),
  )
  const [status, setStatus] = useState<BookStatus>(initial?.status ?? 'owned')
  const [readYear, setReadYear] = useState(initial?.readYear ? String(initial.readYear) : '')
  const [rating, setRating] = useState(initial?.rating ?? 0)
  const [genre, setGenre] = useState<string>(
    initial?.genre && genres.includes(initial.genre) ? initial.genre : (genres[0] ?? GENRES[0]),
  )
  const [customGenre, setCustomGenre] = useState('')
  const [coverUrl, setCoverUrl] = useState<string | undefined>(initial?.coverUrl)

  const [lookup, setLookup] = useState<
    { state: 'idle' } | { state: 'loading' } | { state: 'done' } | { state: 'error'; message: string }
  >({ state: 'idle' })

  async function fetchDetails() {
    if (lookup.state === 'loading') return
    setLookup({ state: 'loading' })
    try {
      const result = await lookupIsbn(isbn)
      if (!result.ok) {
        setLookup({ state: 'error', message: result.error })
        return
      }
      const found = result.book
      setIsbn(found.isbn)
      setTitle(found.title)
      if (found.author) setAuthor(found.author)
      if (found.publisher) setPublisher(found.publisher)
      if (found.language) setLanguage(found.language)
      if (found.coverUrl) setCoverUrl(found.coverUrl)
      setLookup({ state: 'done' })
    } catch {
      setLookup({ state: 'error', message: 'تعذّر الاتصال. حاول مرة أخرى.' })
    }
  }

  const [scan, setScan] = useState<
    | { state: 'idle' }
    | { state: 'loading' }
    | { state: 'done'; publisherNote?: string }
    | { state: 'error'; message: string }
  >({ state: 'idle' })
  const [scansLeft, setScansLeft] = useState<number | null>(null)
  const canAiScan = useCanAiScan()

  async function readCover(scanDataUrl: string) {
    setScan({ state: 'loading' })
    try {
      const result = await extractCoverDetails(scanDataUrl)
      if (result.allowance) setScansLeft(result.allowance.unlimited ? null : result.allowance.remaining)
      if (!result.ok) {
        setScan({ state: 'error', message: result.error })
        return
      }
      const found = result.details
      const overwrite = !initial
      if (overwrite || !title.trim()) setTitle(found.title)
      if (found.author && (overwrite || !author.trim())) setAuthor(found.author)
      if (found.publisher && (overwrite || !publisher.trim())) setPublisher(found.publisher)
      if (overwrite) setLanguage(found.language)
      setScan({ state: 'done', publisherNote: PUBLISHER_NOTES[found.publisherSource] })
    } catch {
      setScan({ state: 'error', message: 'تعذّر الاتصال. حاول مرة أخرى.' })
    }
  }

  const editing = Boolean(initial)
  const finalGenre = genre === NEW_GENRE ? customGenre.trim() : genre
  const canSubmit = title.trim().length > 0 && author.trim().length > 0 && finalGenre.length > 0
  const isRead = shelf === 'library' && status === 'read'
  const currentYear = new Date().getFullYear()
  const parsedYear = Number(readYear)
  const yearValid =
    readYear === '' || (Number.isInteger(parsedYear) && parsedYear >= MIN_READ_YEAR && parsedYear <= currentYear)
  const canSave = canSubmit && (!isRead || yearValid)

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!canSave) return
        onSubmit({
          readYear: isRead && readYear ? parsedYear : undefined,
          rating: isRead && rating > 0 ? rating : undefined,
          title: title.trim(),
          author: author.trim(),
          isbn: isbn.trim(),
          publisher: publisher.trim(),
          language,
          genre: finalGenre,
          shelf,
          status,
          readThisYear: isRead && (initial?.status === 'read' && initial.shelf === 'library' ? initial.readThisYear === true : true),
          coverUrl,
        })
      }}
      className="flex flex-col gap-4"
    >
      <Segmented
        legend={editing ? 'الرف' : 'أضف إلى'}
        value={shelf}
        onChange={setShelf}
        options={[
          { value: 'library', label: 'مكتبتي' },
          { value: 'wishlist', label: 'قائمة الأمنيات' },
        ]}
      />

      <div className="flex flex-col gap-1.5">
        <CoverPicker
          value={coverUrl}
          onChange={setCoverUrl}
          onImage={canAiScan ? readCover : undefined}
          onMultipleFiles={onMultipleFiles ? (files) => onMultipleFiles(files, shelf) : undefined}
          disabled={scan.state === 'loading'}
          hint={
            canAiScan && scan.state === 'idle'
              ? onMultipleFiles
                ? 'صوّر الغلاف أو ارفع صورته وسنملأ العنوان والمؤلف ودار النشر تلقائياً. اختر عدة صور أو صوّر عدة كتب لإضافتها دفعة واحدة.'
                : 'صوّر الغلاف أو ارفع صورته وسنملأ العنوان والمؤلف ودار النشر تلقائياً.'
              : onMultipleFiles
                ? 'اختر عدة صور لإضافة أكثر من كتاب دفعة واحدة.'
                : undefined
          }
        />
        {canAiScan && (
        <p
          role="status"
          className={cn(
            'flex items-center gap-1.5 text-xs leading-relaxed',
            scan.state === 'error' ? 'text-destructive' : 'text-muted-foreground',
            scan.state === 'idle' && 'sr-only',
          )}
        >
          {scan.state === 'loading' && (
            <>
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              جارٍ قراءة الغلاف…
            </>
          )}
          {scan.state === 'done' &&
            `تم ملء البيانات من صورة الغلاف${scan.publisherNote ? ` — ${scan.publisherNote}` : ''}. راجعها قبل الحفظ.`}
          {scan.state === 'error' && scan.message}
        </p>
        )}
        {scansLeft !== null && scansLeft > 0 && scan.state !== 'loading' && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            {`تبقّى لك اليوم ${scansLeft} من ${AI_SCAN_LIMIT} محاولات لقراءة الغلاف.`}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="book-isbn" className="text-sm font-medium">
          ISBN <span className="font-normal text-muted-foreground">(اختياري)</span>
        </label>
        <div className="flex gap-2">
          <input
            id="book-isbn"
            dir="ltr"
            inputMode="numeric"
            maxLength={20}
            value={isbn}
            onChange={(e) => {
              setIsbn(e.target.value)
              if (lookup.state !== 'idle') setLookup({ state: 'idle' })
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return
              e.preventDefault()
              fetchDetails()
            }}
            placeholder="978…"
            aria-describedby="isbn-lookup-status"
            className={cn(fieldClass, 'min-w-0 flex-1 text-end tabular-nums')}
          />
          <button
            type="button"
            onClick={fetchDetails}
            disabled={lookup.state === 'loading' || isbn.replace(/[^0-9Xx]/g, '').length < 10}
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-foreground transition-opacity disabled:opacity-40"
          >
            {lookup.state === 'loading' ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Globe className="size-4" aria-hidden="true" />
            )}
            جلب البيانات
          </button>
        </div>
        <p
          id="isbn-lookup-status"
          role="status"
          className={cn(
            'text-xs leading-relaxed',
            lookup.state === 'error' ? 'text-destructive' : 'text-muted-foreground',
            lookup.state === 'idle' && 'sr-only',
          )}
        >
          {lookup.state === 'loading' && 'جارٍ البحث عن الكتاب…'}
          {lookup.state === 'done' && 'تم ملء البيانات من الإنترنت. راجعها قبل الحفظ.'}
          {lookup.state === 'error' && lookup.message}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="book-title" className="text-sm font-medium">
          عنوان الكتاب
        </label>
        <input
          id="book-title"
          dir="rtl"
          required
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="مثال: الأيام / The Alchemist"
          className={fieldClass}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="book-author" className="text-sm font-medium">
          المؤلف
        </label>
        <input
          id="book-author"
          dir="rtl"
          required
          maxLength={120}
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder="اسم المؤلف"
          className={fieldClass}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="book-publisher" className="text-sm font-medium">
          دار النشر <span className="font-normal text-muted-foreground">(اختياري)</span>
        </label>
        <input
          id="book-publisher"
          dir="rtl"
          maxLength={200}
          value={publisher}
          onChange={(e) => setPublisher(e.target.value)}
          placeholder="مثال: دار الشروق"
          className={fieldClass}
        />
      </div>

      <Segmented
        legend="اللغة"
        value={language}
        onChange={setLanguage}
        options={(['ar', 'en'] as const).map((v) => ({ value: v, label: LANGUAGE_LABELS[v] }))}
      />

      {shelf === 'library' && (
        <Segmented
          legend="الحالة"
          value={status}
          onChange={setStatus}
          options={(['owned', 'read'] as const).map((v) => ({ value: v, label: STATUS_LABELS[v] }))}
        />
      )}

      {isRead && <StarRatingInput legend="التقييم" value={rating} onChange={setRating} />}

      {isRead && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="book-read-year" className="text-sm font-medium">
            سنة القراءة <span className="font-normal text-muted-foreground">(اختياري)</span>
          </label>
          <div className="relative">
            <select
              id="book-read-year"
              value={readYear}
              onChange={(e) => setReadYear(e.target.value)}
              aria-invalid={!yearValid}
              aria-describedby={yearValid ? undefined : 'book-read-year-error'}
              className={`${fieldClass} cursor-pointer appearance-none pl-10`}
            >
              <option value="">غير محددة</option>
              {Array.from({ length: currentYear - MIN_READ_YEAR + 1 }, (_, i) => currentYear - i).map((year) => (
                <option key={year} value={String(year)}>
                  {year}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
          </div>
          {!yearValid && (
            <p id="book-read-year-error" className="text-xs text-destructive">
              {`أدخل سنة بين ${MIN_READ_YEAR} و ${currentYear}.`}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="book-genre" className="text-sm font-medium">
          التصنيف
        </label>
        <select id="book-genre" value={genre} onChange={(e) => setGenre(e.target.value)} className={fieldClass}>
          {genres.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
          <option value={NEW_GENRE}>+ تصنيف جديد…</option>
        </select>
        {genre === NEW_GENRE && (
          <>
            <label htmlFor="book-genre-new" className="sr-only">
              اسم التصنيف الجديد
            </label>
            <input
              id="book-genre-new"
              dir="rtl"
              autoFocus
              required
              maxLength={50}
              value={customGenre}
              onChange={(e) => setCustomGenre(e.target.value)}
              placeholder="اكتب اسم التصنيف، مثال: شعر"
              className={fieldClass}
            />
          </>
        )}
      </div>

      <div className="mt-2 flex gap-2">
        <button
          type="submit"
          disabled={!canSave}
          className="flex-1 rounded-xl bg-primary py-3 font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
        >
          {editing ? 'حفظ التعديلات' : shelf === 'library' ? 'إضافة إلى مكتبتي' : 'إضافة إلى قائمة الأمنيات'}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl bg-secondary px-5 py-3 font-semibold text-secondary-foreground"
          >
            إلغاء
          </button>
        )}
      </div>
    </form>
  )
}
