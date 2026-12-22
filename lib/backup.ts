import type { Book, ReadingGoal } from '@/lib/books'

const BACKUP_APP = 'maktabati'
const BACKUP_VERSION = 1
const MAX_BACKUP_BOOKS = 5000
const MAX_BACKUP_GOALS = 200

export type BackupBook = Omit<Book, 'id'>

export type Backup = {
  app: typeof BACKUP_APP
  version: typeof BACKUP_VERSION
  exportedAt: string
  books: BackupBook[]
  goals: ReadingGoal[]
}

export class BackupFormatError extends Error {}

export function bookKey(b: { title: string; author?: string; isbn?: string }) {
  const isbn = (b.isbn ?? '').replace(/[^0-9Xx]/g, '').toUpperCase()
  if (isbn) return `isbn:${isbn}`
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
  return `title:${norm(b.title)}|${norm(b.author ?? '')}`
}

export function createBackup(books: Book[], goals: ReadingGoal[]): Backup {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    books: books.map(({ id: _id, ...rest }) => rest),
    goals,
  }
}

export function downloadBackup(backup: Backup) {
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `my-library-backup-${backup.exportedAt.slice(0, 10)}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new BackupFormatError('الملف ليس نسخة احتياطية صالحة.')
  }
  if (!isRecord(data) || data.app !== BACKUP_APP || !Array.isArray(data.books)) {
    throw new BackupFormatError('هذا الملف ليس نسخة احتياطية من مكتبتي.')
  }
  if (typeof data.version !== 'number' || data.version > BACKUP_VERSION) {
    throw new BackupFormatError('هذه النسخة من إصدار أحدث من التطبيق.')
  }
  const books = data.books
    .filter((b): b is BackupBook => isRecord(b) && typeof b.title === 'string' && b.title.trim() !== '')
    .slice(0, MAX_BACKUP_BOOKS)
  const goals = (Array.isArray(data.goals) ? data.goals : [])
    .filter(
      (g): g is ReadingGoal =>
        isRecord(g) && Number.isInteger(g.year) && Number.isInteger(g.target) && Number.isInteger(g.readBefore),
    )
    .slice(0, MAX_BACKUP_GOALS)
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '',
    books,
    goals,
  }
}

const MAX_BATCH_CHARS = 3_000_000
const MAX_BATCH_BOOKS = 200

// Server actions cap request bodies at 4 MB; covers can be large data URLs.
export function batchBooks(books: BackupBook[]): BackupBook[][] {
  const batches: BackupBook[][] = []
  let current: BackupBook[] = []
  let size = 0
  for (const book of books) {
    const length = JSON.stringify(book).length
    if (current.length > 0 && (size + length > MAX_BATCH_CHARS || current.length >= MAX_BATCH_BOOKS)) {
      batches.push(current)
      current = []
      size = 0
    }
    current.push(book)
    size += length
  }
  if (current.length > 0) batches.push(current)
  return batches
}
