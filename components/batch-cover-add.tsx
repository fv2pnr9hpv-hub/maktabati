'use client'

import { useRef, useState } from 'react'
import { ChevronDown, Crop, Loader2, X } from 'lucide-react'
import type { Area } from 'react-easy-crop'
import { extractCoverDetails } from '@/app/actions/cover-ai'
import { CoverCropper } from '@/components/cover-cropper'
import { prepareImages, validateImageFile } from '@/components/cover-picker'
import { Segmented, fieldClass } from '@/components/form-controls'
import { StarRatingInput } from '@/components/star-rating'
import { bookCount } from '@/lib/book-count'
import { GENRES, MIN_READ_YEAR, STATUS_LABELS, type Book, type BookStatus, type Language, type Shelf } from '@/lib/books'
import { cn } from '@/lib/utils'

export const MAX_BATCH_PHOTOS = 15

type BatchItem = {
  id: string
  name: string
  file: File
  coverUrl?: string
  title: string
  author: string
  publisher: string
  language: Language
  status: BookStatus
  readYear: string
  rating: number
  genre: string
  state: 'processing' | 'ready' | 'error'
  message?: string
}

const guessLanguage = (text: string): Language => (/[a-z]/i.test(text) && !/[\u0600-\u06FF]/.test(text) ? 'en' : 'ar')

export function useBatchCovers(canAiScan: boolean) {
  const [items, setItems] = useState<BatchItem[]>([])
  const [skipped, setSkipped] = useState(0)
  const runRef = useRef(0)

  const update = (id: string, patch: Partial<BatchItem>) =>
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))

  const remove = (id: string) => setItems((prev) => prev.filter((item) => item.id !== id))

  const reset = () => {
    runRef.current += 1
    setItems([])
    setSkipped(0)
  }

  const start = async (files: File[]) => {
    const run = ++runRef.current
    const accepted = files.slice(0, MAX_BATCH_PHOTOS)
    const queued: BatchItem[] = accepted.map((file) => ({
      id: crypto.randomUUID(),
      name: file.name,
      file,
      title: '',
      author: '',
      publisher: '',
      language: 'ar',
      status: 'owned',
      readYear: '',
      rating: 0,
      genre: '',
      state: 'processing',
    }))
    setSkipped(files.length - accepted.length)
    setItems(queued)

    for (let i = 0; i < accepted.length; i++) {
      if (runRef.current !== run) return
      const file = accepted[i]
      const { id } = queued[i]
      const invalid = validateImageFile(file)
      if (invalid) {
        update(id, { state: 'error', message: invalid })
        continue
      }
      let scan: string
      try {
        const prepared = await prepareImages(file, null, 0)
        scan = prepared.scan
        if (runRef.current !== run) return
        update(id, { coverUrl: prepared.cover })
      } catch {
        update(id, { state: 'error', message: 'تعذّرت قراءة الصورة.' })
        continue
      }
      if (!canAiScan) {
        update(id, { state: 'ready' })
        continue
      }
      try {
        const result = await extractCoverDetails(scan)
        if (runRef.current !== run) return
        if (!result.ok) {
          update(id, { state: 'error', message: `${result.error} أدخل البيانات يدوياً.` })
          continue
        }
        const found = result.details
        update(id, {
          state: 'ready',
          title: found.title,
          author: found.author ?? '',
          publisher: found.publisher ?? '',
          language: found.language,
        })
      } catch {
        if (runRef.current !== run) return
        update(id, { state: 'error', message: 'تعذّر الاتصال. أدخل البيانات يدوياً.' })
      }
    }
  }

  return { items, skipped, start, update, remove, reset }
}

export function BatchCoverReview({
  batch,
  shelf,
  genres,
  onCancel,
  onSubmit,
}: {
  batch: ReturnType<typeof useBatchCovers>
  shelf: Shelf
  genres: string[]
  onCancel: () => void
  onSubmit: (books: Omit<Book, 'id'>[]) => void
}) {
  const { items, skipped, update, remove } = batch
  const genreOptions = genres.length > 0 ? genres : [...GENRES]
  const genreOf = (item: BatchItem) => (genreOptions.includes(item.genre) ? item.genre : genreOptions[0])
  const isItemRead = (item: BatchItem) => shelf === 'library' && item.status === 'read'
  const currentYear = new Date().getFullYear()
  const yearOptions = Array.from({ length: currentYear - MIN_READ_YEAR + 1 }, (_, i) => currentYear - i)
  const [editing, setEditing] = useState<{ id: string; file: File; url: string } | null>(null)
  const [cropError, setCropError] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const allCollapsed = items.length > 0 && items.every((item) => collapsed.has(item.id))

  const toggleCollapsed = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const toggleAll = () => setCollapsed(allCollapsed ? new Set() : new Set(items.map((item) => item.id)))

  const openCropper = (item: BatchItem) => {
    setCropError(null)
    setEditing({ id: item.id, file: item.file, url: URL.createObjectURL(item.file) })
  }

  const closeCropper = () => {
    if (editing) URL.revokeObjectURL(editing.url)
    setEditing(null)
  }

  const applyCrop = async (area: Area | null, rotation: number) => {
    if (!editing) return
    const { id, file } = editing
    closeCropper()
    try {
      const { cover } = await prepareImages(file, area, rotation)
      update(id, { coverUrl: cover })
    } catch {
      setCropError('تعذّر تعديل الصورة. حاول مرة أخرى.')
    }
  }

  const processed = items.filter((item) => item.state !== 'processing').length
  const processing = processed < items.length
  const complete = items.every((item) => item.title.trim() && item.author.trim())
  const canSave = items.length > 0 && !processing && complete

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!canSave) return
        onSubmit(
          items.map((item) => {
            const isRead = isItemRead(item)
            return {
              title: item.title.trim(),
              author: item.author.trim(),
              publisher: item.publisher.trim(),
              isbn: '',
              language: item.language,
              genre: genreOf(item),
              shelf,
              status: isRead ? 'read' : 'owned',
              readThisYear: isRead,
              readYear: isRead && item.readYear ? Number(item.readYear) : undefined,
              rating: isRead && item.rating > 0 ? item.rating : undefined,
              coverUrl: item.coverUrl,
            }
          }),
        )
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-3">
        <p role="status" className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {processing ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {`جارٍ قراءة الأغلفة… ${processed} من ${items.length}`}
            </>
          ) : (
            'راجع بيانات كل كتاب قبل الحفظ.'
          )}
        </p>
        {items.length > 1 && (
          <button
            type="button"
            onClick={toggleAll}
            className="shrink-0 rounded-full px-3 py-1 text-xs font-semibold text-primary hover:bg-secondary"
          >
            {allCollapsed ? 'فتح الكل' : 'طيّ الكل'}
          </button>
        )}
      </div>
      {skipped > 0 && (
        <p className="text-xs text-muted-foreground">
          {`يمكن معالجة ${MAX_BATCH_PHOTOS} صورة كحدّ أقصى في المرة الواحدة، تم تجاهل ${skipped}.`}
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {items.map((item, index) => (
          <li key={item.id} className="flex gap-3 rounded-2xl bg-card p-3 ring-1 ring-border">
            {item.coverUrl ? (
              <button
                type="button"
                onClick={() => openCropper(item)}
                aria-label={`قص أو تدوير غلاف ${item.title || `الكتاب ${index + 1}`}`}
                className="group relative flex aspect-[2/3] w-14 shrink-0 self-start overflow-hidden rounded-lg bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- local data URL preview */}
                <img src={item.coverUrl} alt="" className="size-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 flex items-center justify-center bg-foreground/60 py-1 text-background transition-opacity group-hover:bg-foreground/75">
                  <Crop className="size-3.5" aria-hidden="true" />
                </span>
              </button>
            ) : (
              <div className="flex aspect-[2/3] w-14 shrink-0 items-center justify-center self-start overflow-hidden rounded-lg bg-secondary">
                {item.state === 'processing' ? (
                  <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden="true" />
                ) : null}
              </div>
            )}
            {collapsed.has(item.id) ? (
              <button
                type="button"
                onClick={() => toggleCollapsed(item.id)}
                aria-expanded={false}
                aria-controls={`batch-fields-${item.id}`}
                className="flex min-w-0 flex-1 flex-col items-start gap-1 self-center rounded-lg text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span dir="auto" className="w-full truncate text-sm font-semibold text-foreground">
                  {item.title.trim() || 'بدون عنوان'}
                </span>
                <span dir="auto" className="w-full truncate text-xs text-muted-foreground">
                  {item.state === 'processing'
                    ? 'جارٍ القراءة…'
                    : [
                        item.author.trim() || 'بدون مؤلف',
                        shelf === 'library' ? STATUS_LABELS[isItemRead(item) ? 'read' : 'owned'] : null,
                        isItemRead(item) && item.rating > 0 ? `${item.rating} من 5` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                </span>
                {item.state !== 'processing' && !(item.title.trim() && item.author.trim()) && (
                  <span className="text-xs text-destructive">ينقصه العنوان أو المؤلف</span>
                )}
              </button>
            ) : (
            <div id={`batch-fields-${item.id}`} className="flex min-w-0 flex-1 flex-col gap-2">
              <label className="sr-only" htmlFor={`batch-title-${item.id}`}>
                {`عنوان الكتاب ${index + 1}`}
              </label>
              <input
                id={`batch-title-${item.id}`}
                dir="rtl"
                maxLength={200}
                value={item.title}
                disabled={item.state === 'processing'}
                onChange={(e) => update(item.id, { title: e.target.value, language: guessLanguage(e.target.value) })}
                placeholder="عنوان الكتاب"
                className={cn(fieldClass, 'py-2 text-sm')}
              />
              <label className="sr-only" htmlFor={`batch-author-${item.id}`}>
                {`مؤلف الكتاب ${index + 1}`}
              </label>
              <input
                id={`batch-author-${item.id}`}
                dir="rtl"
                maxLength={120}
                value={item.author}
                disabled={item.state === 'processing'}
                onChange={(e) => update(item.id, { author: e.target.value })}
                placeholder="المؤلف"
                className={cn(fieldClass, 'py-2 text-sm')}
              />
              <label className="sr-only" htmlFor={`batch-publisher-${item.id}`}>
                {`دار نشر الكتاب ${index + 1}`}
              </label>
              <input
                id={`batch-publisher-${item.id}`}
                dir="rtl"
                maxLength={120}
                value={item.publisher}
                disabled={item.state === 'processing'}
                onChange={(e) => update(item.id, { publisher: e.target.value })}
                placeholder="دار النشر (اختياري)"
                className={cn(fieldClass, 'py-2 text-sm')}
              />
              <label className="sr-only" htmlFor={`batch-genre-${item.id}`}>
                {`تصنيف الكتاب ${index + 1}`}
              </label>
              <OutlinedSelect
                id={`batch-genre-${item.id}`}
                value={genreOf(item)}
                disabled={item.state === 'processing'}
                onChange={(e) => update(item.id, { genre: e.target.value })}
              >
                {genreOptions.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </OutlinedSelect>
              {shelf === 'library' && item.state !== 'processing' && (
                <Segmented
                  outlined
                  legend={`حالة ${item.title || `الكتاب ${index + 1}`}`}
                  value={item.status}
                  onChange={(status) => update(item.id, { status })}
                  options={(['owned', 'read'] as const).map((v) => ({ value: v, label: STATUS_LABELS[v] }))}
                />
              )}
              {isItemRead(item) && item.state !== 'processing' && (
                <>
                  <label className="sr-only" htmlFor={`batch-year-${item.id}`}>
                    {`سنة قراءة الكتاب ${index + 1}`}
                  </label>
                  <OutlinedSelect
                    id={`batch-year-${item.id}`}
                    value={item.readYear}
                    onChange={(e) => update(item.id, { readYear: e.target.value })}
                  >
                    <option value="">سنة القراءة (اختياري)</option>
                    {yearOptions.map((year) => (
                      <option key={year} value={String(year)}>
                        {year}
                      </option>
                    ))}
                  </OutlinedSelect>
                  <StarRatingInput
                    compact
                    legend={`تقييم ${item.title || `الكتاب ${index + 1}`}`}
                    value={item.rating}
                    onChange={(rating) => update(item.id, { rating })}
                  />
                </>
              )}
              {item.state === 'processing' && <p className="text-xs text-muted-foreground">جارٍ القراءة…</p>}
              {item.state === 'error' && <p className="text-xs leading-relaxed text-destructive">{item.message}</p>}
            </div>
            )}
            <div className="flex shrink-0 flex-col gap-1">
              <button
                type="button"
                onClick={() => remove(item.id)}
                aria-label={`إزالة ${item.title || `الصورة ${index + 1}`}`}
                className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => toggleCollapsed(item.id)}
                aria-expanded={!collapsed.has(item.id)}
                aria-controls={`batch-fields-${item.id}`}
                aria-label={`${collapsed.has(item.id) ? 'فتح' : 'طيّ'} ${item.title || `الكتاب ${index + 1}`}`}
                className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <ChevronDown
                  className={cn('size-4 transition-transform', !collapsed.has(item.id) && 'rotate-180')}
                  aria-hidden="true"
                />
              </button>
            </div>
          </li>
        ))}
      </ul>

      {cropError && (
        <p role="alert" className="text-xs text-destructive">
          {cropError}
        </p>
      )}
      {editing && <CoverCropper src={editing.url} onCancel={closeCropper} onConfirm={applyCrop} />}

      {!processing && !complete && items.length > 0 && (
        <p className="text-xs text-muted-foreground">أكمل العنوان والمؤلف لكل كتاب، أو أزل الصور التي لا تريدها.</p>
      )}

      <div className="mt-2 flex gap-2">
        <button
          type="submit"
          disabled={!canSave}
          className="flex-1 rounded-xl bg-primary py-3 font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
        >
          {items.length > 0 ? `إضافة ${bookCount(items.length, 'oblique')}` : 'لا توجد كتب'}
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

function OutlinedSelect({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select {...props} className={cn(fieldClass, 'appearance-none py-2 pe-9 text-sm disabled:opacity-60', className)}>
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  )
}
