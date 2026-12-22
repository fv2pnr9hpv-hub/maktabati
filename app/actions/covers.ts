'use server'

import { and, eq, isNull } from 'drizzle-orm'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { books } from '@/lib/db/schema'
import { isAllowedImageUrl } from '@/lib/cover-hosts'

const MAX_PER_CALL = 6
const CONCURRENCY = 3
const TIMEOUT_MS = 10000
const USER_AGENT = 'Mozilla/5.0 (compatible; MaktabatiBot/1.0)'

export type CoverRequest = { id: string; goodreadsId?: string }
export type CoverResult = { id: string; coverUrl: string }

function fetchWithTimeout(url: string, method: 'GET' | 'HEAD' = 'GET') {
  return fetch(url, {
    method,
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  })
}

async function goodreadsImageFromPage(pageUrl: string): Promise<string | null> {
  const res = await fetchWithTimeout(pageUrl)
  if (!res.ok) return null
  const html = await res.text()
  const imageUrl = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1]
  return imageUrl && isAllowedImageUrl(imageUrl) ? imageUrl : null
}

async function openLibraryByIsbn(isbn: string): Promise<string | null> {
  const url = `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`
  const res = await fetchWithTimeout(url, 'HEAD')
  return res.ok ? url : null
}

function normalizeTitle(value: string) {
  return value
    .split(/[:：(]/)[0]
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, '')
}

async function openLibraryByTitle(title: string, author: string): Promise<string | null> {
  const params = new URLSearchParams({ title, fields: 'title,cover_i', limit: '10' })
  if (author) params.set('author', author)
  const res = await fetchWithTimeout(`https://openlibrary.org/search.json?${params}`)
  if (!res.ok) return null
  const data = (await res.json()) as { docs?: { title?: string; cover_i?: number }[] }
  const wanted = normalizeTitle(title)
  if (!wanted) return null
  const match = data.docs?.find((d) => d.cover_i && d.title && normalizeTitle(d.title) === wanted)
  return match ? `https://covers.openlibrary.org/b/id/${match.cover_i}-M.jpg` : null
}

async function firstFound(lookups: (() => Promise<string | null>)[]) {
  for (const lookup of lookups) {
    const found = await lookup().catch(() => null)
    if (found) return found
  }
  return null
}

function findCover(book: { title: string; author: string; isbn: string }, goodreadsId: string) {
  const isbn = /^(\d{9}[\dXx]|\d{13})$/.test(book.isbn) ? book.isbn : ''
  const lookups: (() => Promise<string | null>)[] = []
  if (goodreadsId) lookups.push(() => goodreadsImageFromPage(`https://www.goodreads.com/book/show/${goodreadsId}`))
  if (isbn) {
    lookups.push(() => goodreadsImageFromPage(`https://www.goodreads.com/book/isbn/${isbn}`))
    lookups.push(() => openLibraryByIsbn(isbn))
  }
  if (book.title) lookups.push(() => openLibraryByTitle(book.title, book.author))
  return firstFound(lookups)
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>) {
  const results: R[] = new Array(items.length)
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await fn(items[index])
    }
  })
  await Promise.all(workers)
  return results
}

export async function fetchImportedCovers(requests: CoverRequest[]): Promise<CoverResult[]> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')
  const userId = session.user.id
  if (!Array.isArray(requests)) return []

  const valid = requests
    .slice(0, MAX_PER_CALL)
    .filter((r): r is CoverRequest => typeof r?.id === 'string' && r.id.length <= 64)

  const results = await mapWithConcurrency(valid, CONCURRENCY, async (req) => {
    const [book] = await db
      .select({ title: books.title, author: books.author, isbn: books.isbn })
      .from(books)
      .where(and(eq(books.id, req.id), eq(books.userId, userId), isNull(books.coverUrl)))
    if (!book) return null
    const goodreadsId = typeof req.goodreadsId === 'string' && /^\d{1,12}$/.test(req.goodreadsId) ? req.goodreadsId : ''
    const coverUrl = await findCover(book, goodreadsId)
    if (!coverUrl) return null
    await db
      .update(books)
      .set({ coverUrl })
      .where(and(eq(books.id, req.id), eq(books.userId, userId), isNull(books.coverUrl)))
    return { id: req.id, coverUrl }
  })
  return results.filter((r): r is CoverResult => r !== null)
}
