'use server'

import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { books } from '@/lib/db/schema'
import { MIN_READ_YEAR, type Book, type BookStatus, type Language, type Shelf } from '@/lib/books'
import { isAllowedImageUrl } from '@/lib/cover-hosts'
import { bookKey } from '@/lib/backup'

const LANGUAGES: Language[] = ['ar', 'en']
const STATUSES: BookStatus[] = ['owned', 'read']
const SHELVES: Shelf[] = ['library', 'wishlist']
const MAX_COVER_LENGTH = 400_000
const MAX_IMPORT = 2000
const MAX_RESTORE_BATCH = 200
const MAX_BULK_EDIT = 20

type BookInput = Omit<Book, 'id'>

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')
  return session.user.id
}

function text(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function oneOf<T extends string>(value: unknown, allowed: T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback
}

function cover(value: unknown) {
  if (typeof value !== 'string' || value.length > MAX_COVER_LENGTH) return null
  if (isAllowedImageUrl(value)) return value
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) ? value : null
}

function sanitize(input: unknown) {
  const b = (input ?? {}) as Record<string, unknown>
  const title = text(b.title, 300)
  if (!title) throw new Error('Title is required')
  const shelf = oneOf(b.shelf, SHELVES, 'library')
  const status = oneOf(b.status, STATUSES, 'owned')
  const isRead = shelf === 'library' && status === 'read'
  const currentYear = new Date().getFullYear()
  const year = Number(b.readYear)
  const readYear =
    isRead && Number.isInteger(year) && year >= MIN_READ_YEAR && year <= currentYear ? year : null
  const stars = Number(b.rating)
  const rating = isRead && Number.isInteger(stars) && stars >= 1 && stars <= 5 ? stars : null
  return {
    rating,
    title,
    author: text(b.author, 200),
    isbn: text(b.isbn, 20).replace(/[^0-9Xx]/g, ''),
    publisher: text(b.publisher, 200),
    language: oneOf(b.language, LANGUAGES, 'ar'),
    genre: text(b.genre, 50),
    shelf,
    status,
    readThisYear: isRead && (readYear !== null ? readYear === currentYear : b.readThisYear === true),
    readYear,
    coverUrl: cover(b.coverUrl),
  }
}

function toBook(row: typeof books.$inferSelect): Book {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    isbn: row.isbn,
    publisher: row.publisher,
    language: row.language as Language,
    genre: row.genre,
    shelf: row.shelf as Shelf,
    status: row.status === 'read' ? 'read' : 'owned',
    readThisYear: row.readThisYear,
    readYear: row.readYear ?? undefined,
    rating: row.rating ?? undefined,
    coverUrl: row.coverUrl ?? undefined,
  }
}

export async function getBooks(): Promise<Book[]> {
  const userId = await getUserId()
  const rows = await db.select().from(books).where(eq(books.userId, userId)).orderBy(desc(books.createdAt))
  return rows.map(toBook)
}

export async function addBook(input: BookInput): Promise<Book> {
  const userId = await getUserId()
  const [row] = await db
    .insert(books)
    .values({ ...sanitize(input), id: crypto.randomUUID(), userId })
    .returning()
  return toBook(row)
}

export async function importBooks(inputs: BookInput[]): Promise<Book[]> {
  const userId = await getUserId()
  if (!Array.isArray(inputs) || inputs.length === 0) return []
  const values = inputs.slice(0, MAX_IMPORT).map((b) => ({ ...sanitize(b), id: crypto.randomUUID(), userId }))
  const rows = await db.insert(books).values(values).returning()
  return rows.map(toBook)
}

export async function restoreBooks(inputs: BookInput[]): Promise<{ saved: Book[]; skipped: number }> {
  const userId = await getUserId()
  if (!Array.isArray(inputs) || inputs.length === 0) return { saved: [], skipped: 0 }
  const existing = await db
    .select({ title: books.title, author: books.author, isbn: books.isbn })
    .from(books)
    .where(eq(books.userId, userId))
  const seen = new Set(existing.map(bookKey))
  const values: (ReturnType<typeof sanitize> & { id: string; userId: string })[] = []
  let skipped = 0
  for (const input of inputs.slice(0, MAX_RESTORE_BATCH)) {
    let clean: ReturnType<typeof sanitize>
    try {
      clean = sanitize(input)
    } catch {
      skipped++
      continue
    }
    const key = bookKey(clean)
    if (seen.has(key)) {
      skipped++
      continue
    }
    seen.add(key)
    values.push({ ...clean, id: crypto.randomUUID(), userId })
  }
  if (values.length === 0) return { saved: [], skipped }
  const rows = await db.insert(books).values(values).returning()
  return { saved: rows.map(toBook), skipped }
}

export async function applyReadYears(updates: { id: string; readYear: number }[]): Promise<Book[]> {
  const userId = await getUserId()
  if (!Array.isArray(updates)) return []
  const currentYear = new Date().getFullYear()
  const valid = updates
    .slice(0, MAX_IMPORT)
    .filter(
      (u) =>
        u &&
        typeof u.id === 'string' &&
        u.id.length > 0 &&
        u.id.length <= 100 &&
        Number.isInteger(u.readYear) &&
        u.readYear >= MIN_READ_YEAR &&
        u.readYear <= currentYear,
    )
  if (valid.length === 0) return []

  const updated = await db.transaction(async (tx) => {
    const rows: (typeof books.$inferSelect)[] = []
    for (const u of valid) {
      const [row] = await tx
        .update(books)
        .set({ readYear: u.readYear, readThisYear: u.readYear === currentYear })
        .where(
          and(
            eq(books.id, u.id),
            eq(books.userId, userId),
            eq(books.status, 'read'),
            isNull(books.readYear),
          ),
        )
        .returning()
      if (row) rows.push(row)
    }
    return rows
  })
  return updated.map(toBook)
}

export async function moveToLibrary(id: string): Promise<void> {
  const userId = await getUserId()
  if (typeof id !== 'string') throw new Error('Invalid id')
  await db
    .update(books)
    .set({ shelf: 'library', status: 'owned' })
    .where(and(eq(books.id, id), eq(books.userId, userId)))
}

export async function updateBook(id: string, input: BookInput): Promise<Book> {
  const userId = await getUserId()
  if (typeof id !== 'string' || !id) throw new Error('Invalid id')
  const changes = sanitize(input)
  const submittedCover = (input as { coverUrl?: unknown } | null)?.coverUrl
  if (!changes.coverUrl && typeof submittedCover === 'string' && submittedCover) {
    const [existing] = await db
      .select({ coverUrl: books.coverUrl })
      .from(books)
      .where(and(eq(books.id, id), eq(books.userId, userId)))
    if (existing?.coverUrl === submittedCover) changes.coverUrl = existing.coverUrl
  }
  const [row] = await db
    .update(books)
    .set(changes)
    .where(and(eq(books.id, id), eq(books.userId, userId)))
    .returning()
  if (!row) throw new Error('Not found')
  return toBook(row)
}

export async function updateBooks(updates: { id: string; input: BookInput }[]): Promise<Book[]> {
  const userId = await getUserId()
  if (!Array.isArray(updates) || updates.length === 0) return []
  if (updates.length > MAX_BULK_EDIT) throw new Error('Too many books')
  const valid = updates.map((u) => {
    if (!u || typeof u.id !== 'string' || !u.id || u.id.length > 100) throw new Error('Invalid id')
    const { coverUrl: _cover, ...changes } = sanitize(u.input)
    return { id: u.id, changes }
  })
  if (new Set(valid.map((u) => u.id)).size !== valid.length) throw new Error('Duplicate ids')

  const rows = await db.transaction(async (tx) => {
    const saved: (typeof books.$inferSelect)[] = []
    for (const { id, changes } of valid) {
      const [row] = await tx
        .update(books)
        .set(changes)
        .where(and(eq(books.id, id), eq(books.userId, userId)))
        .returning()
      if (row) saved.push(row)
    }
    return saved
  })
  return rows.map(toBook)
}

export async function deleteBook(id: string): Promise<void> {
  const userId = await getUserId()
  if (typeof id !== 'string' || !id) throw new Error('Invalid id')
  const deleted = await db
    .delete(books)
    .where(and(eq(books.id, id), eq(books.userId, userId)))
    .returning({ id: books.id })
  if (deleted.length === 0) throw new Error('Not found')
}

const MAX_BULK_DELETE = 500

export async function deleteBooks(ids: string[]): Promise<string[]> {
  const userId = await getUserId()
  if (!Array.isArray(ids)) throw new Error('Invalid ids')
  const valid = [...new Set(ids.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 100))]
  if (valid.length === 0) return []
  if (valid.length > MAX_BULK_DELETE) throw new Error('Too many ids')
  const deleted = await db
    .delete(books)
    .where(and(inArray(books.id, valid), eq(books.userId, userId)))
    .returning({ id: books.id })
  return deleted.map((row) => row.id)
}
