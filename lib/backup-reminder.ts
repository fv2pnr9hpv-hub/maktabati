export const BACKUP_INTERVAL_DAYS = 30

const DAY_MS = 24 * 60 * 60 * 1000

export function daysSince(iso: string | null, now = Date.now()) {
  if (!iso) return null
  const time = Date.parse(iso)
  if (Number.isNaN(time)) return null
  return Math.max(0, Math.floor((now - time) / DAY_MS))
}

export function isBackupDue(lastBackupAt: string | null, now = Date.now()) {
  const days = daysSince(lastBackupAt, now)
  return days === null || days >= BACKUP_INTERVAL_DAYS
}

export function formatBackupDate(iso: string) {
  return new Date(iso).toLocaleDateString('ar', { dateStyle: 'long' })
}
