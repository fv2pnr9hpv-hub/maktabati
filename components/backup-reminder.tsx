'use client'

import { ArchiveRestore, X } from 'lucide-react'
import { daysSince } from '@/lib/backup-reminder'

export function BackupReminder({
  lastBackupAt,
  onBackup,
  onDismiss,
}: {
  lastBackupAt: string | null
  onBackup: () => void
  onDismiss: () => void
}) {
  const days = daysSince(lastBackupAt)
  const message =
    days === null ? 'لم تحفظ أي نسخة احتياطية من مكتبتك بعد.' : `مرّ ${days} يومًا على آخر نسخة احتياطية.`

  return (
    <section
      aria-label="تذكير بالنسخ الاحتياطي"
      className="mb-4 flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm ring-1 ring-border"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <ArchiveRestore className="size-4" aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm font-semibold">حان وقت النسخ الشهري</p>
        <p className="text-xs leading-relaxed text-muted-foreground text-pretty">{message}</p>
      </div>
      <button
        type="button"
        onClick={onBackup}
        className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-transform active:scale-95"
      >
        نسخ الآن
      </button>
      <button
        type="button"
        onClick={onDismiss}
        className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
      >
        <X className="size-3.5" aria-hidden="true" />
        <span className="sr-only">إخفاء التذكير</span>
      </button>
    </section>
  )
}
