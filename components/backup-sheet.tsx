'use client'

import { useState } from 'react'
import { FileUp, HardDriveDownload, LoaderCircle } from 'lucide-react'
import { Sheet } from '@/components/sheet'
import { bookCount } from '@/lib/book-count'
import type { Book } from '@/lib/books'
import { BackupFormatError, bookKey, parseBackup, type Backup } from '@/lib/backup'
import { BACKUP_INTERVAL_DAYS, formatBackupDate } from '@/lib/backup-reminder'

const MAX_FILE_BYTES = 50 * 1024 * 1024

type Preview = { backup: Backup; fresh: number; duplicates: number; fileName: string }

export function BackupSheet({
  open,
  onClose,
  books,
  busy,
  lastBackupAt,
  onDownload,
  onRestore,
}: {
  open: boolean
  onClose: () => void
  books: Book[]
  busy: 'download' | 'restore' | null
  lastBackupAt: string | null
  onDownload: () => void
  onRestore: (backup: Backup) => void
}) {
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)

  const reset = () => {
    setPreview(null)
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
      setError('الملف كبير جدًا. الحد الأقصى ٥٠ ميغابايت.')
      return
    }
    setReading(true)
    try {
      const backup = parseBackup(await file.text())
      const seen = new Set(books.map(bookKey))
      let fresh = 0
      for (const b of backup.books) {
        const key = bookKey(b)
        if (seen.has(key)) continue
        seen.add(key)
        fresh++
      }
      setPreview({ backup, fresh, duplicates: backup.books.length - fresh, fileName: file.name })
    } catch (e) {
      setError(e instanceof BackupFormatError ? e.message : 'تعذّرت قراءة الملف.')
    } finally {
      setReading(false)
    }
  }

  const exportedOn = preview?.backup.exportedAt
    ? new Date(preview.backup.exportedAt).toLocaleDateString('ar', { dateStyle: 'long' })
    : ''

  return (
    <Sheet open={open} onClose={close} title="النسخ الاحتياطي">
      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-border">
          <div className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold">تنزيل نسخة احتياطية</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              ملف واحد يضم كل كتبك وقائمة الأمنيات والأغلفة وأهداف القراءة. احفظه في مكان آمن.
            </p>
            <p className="text-xs text-muted-foreground">
              {lastBackupAt
                ? `آخر نسخة: ${formatBackupDate(lastBackupAt)}، وسنذكّرك كل ${BACKUP_INTERVAL_DAYS} يومًا.`
                : `لم تحفظ أي نسخة بعد، وسنذكّرك كل ${BACKUP_INTERVAL_DAYS} يومًا.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onDownload}
            disabled={busy !== null || books.length === 0}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm transition-transform active:scale-[0.98] disabled:opacity-50"
          >
            {busy === 'download' ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <HardDriveDownload className="size-4" aria-hidden="true" />
            )}
            {`تنزيل نسخة (${bookCount(books.length)})`}
          </button>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold">استعادة من نسخة</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              تُضاف الكتب الناقصة فقط، ولن يُحذف أو يتكرر أي كتاب موجود.
            </p>
          </div>

          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border bg-card px-4 py-8 text-center transition-colors hover:border-primary focus-within:border-primary">
            {reading ? (
              <LoaderCircle className="size-7 animate-spin text-primary" aria-hidden="true" />
            ) : (
              <FileUp className="size-7 text-primary" aria-hidden="true" />
            )}
            <span className="text-sm font-semibold">{preview?.fileName || 'اختر ملف النسخة الاحتياطية'}</span>
            <span className="text-xs text-muted-foreground">{'JSON فقط'}</span>
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              disabled={busy !== null}
              onChange={(e) => {
                handleFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </p>
          )}

          {preview && (
            <div className="flex flex-col gap-4" aria-live="polite">
              {exportedOn && (
                <p className="text-xs text-muted-foreground">{`نسخة بتاريخ ${exportedOn}`}</p>
              )}
              <dl className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-card p-3 ring-1 ring-border">
                  <dt className="text-xs text-muted-foreground">كتب جديدة</dt>
                  <dd className="text-xl font-bold">{preview.fresh}</dd>
                </div>
                <div className="rounded-2xl bg-card p-3 ring-1 ring-border">
                  <dt className="text-xs text-muted-foreground">موجودة</dt>
                  <dd className="text-xl font-bold text-muted-foreground">{preview.duplicates}</dd>
                </div>
                <div className="rounded-2xl bg-card p-3 ring-1 ring-border">
                  <dt className="text-xs text-muted-foreground">أهداف</dt>
                  <dd className="text-xl font-bold">{preview.backup.goals.length}</dd>
                </div>
              </dl>

              <button
                type="button"
                disabled={busy !== null || (preview.fresh === 0 && preview.backup.goals.length === 0)}
                onClick={() => {
                  onRestore(preview.backup)
                  reset()
                }}
                className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm transition-transform active:scale-[0.98] disabled:opacity-50"
              >
                {busy === 'restore' && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
                {preview.fresh > 0
                  ? `استعادة ${bookCount(preview.fresh, 'oblique')}`
                  : preview.backup.goals.length > 0
                    ? 'استعادة أهداف القراءة'
                    : 'لا يوجد ما يُستعاد'}
              </button>
            </div>
          )}
        </section>
      </div>
    </Sheet>
  )
}
