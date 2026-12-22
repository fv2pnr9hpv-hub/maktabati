'use server'

import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { isAllowedImageUrl } from '@/lib/cover-hosts'
import type { Language } from '@/lib/books'

const TIMEOUT_MS = 8000
const USER_AGENT = 'Mozilla/5.0 (compatible; MaktabatiBot/1.0)'

export type IsbnDetails = {
  isbn: string
  title: string
  author: string
  publisher: string
  language?: Language
  coverUrl?: string
}

type Found = Omit<IsbnDetails, 'isbn'>

function getJson<T>(url: string) {
  return fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  }).then((res) => (res.ok ? (res.json() as Promise<T>) : null))
}

function clean(value: unknown, max: number) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''
}

function safeCover(raw: unknown) {
  if (typeof raw !== 'string' || !raw) return undefined
  const https = raw.replace(/^http:\/\//, 'https://')
  return isAllowedImageUrl(https) ? https : undefined
}

function toLanguage(code: unknown, title: string): Language | undefined {
  if (typeof code === 'string') {
    if (/^(ar|ara)$/i.test(code)) return 'ar'
    if (/^(en|eng)$/i.test(code)) return 'en'
  }
  if (/[\u0600-\u06FF]/.test(title)) return 'ar'
  if (/[a-z]/i.test(title)) return 'en'
  return undefined
}

async function fromOpenLibrary(isbn: string): Promise<Found | null> {
  type Entry = {
    title?: string
    subtitle?: string
    authors?: { name?: string }[]
    publishers?: { name?: string }[]
    cover?: { medium?: string; large?: string }
  }
  const data = await getJson<Record<string, Entry>>(
    `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`,
  )
  const entry = data?.[`ISBN:${isbn}`]
  const title = clean(entry?.title, 300)
  if (!entry || !title) return null
  return {
    title,
    author: clean(entry.authors?.map((a) => a.name).filter(Boolean).join('، '), 200),
    publisher: clean(entry.publishers?.[0]?.name, 200),
    language: toLanguage(undefined, title),
    coverUrl: safeCover(entry.cover?.medium ?? entry.cover?.large),
  }
}

async function fromGoogleBooks(isbn: string): Promise<Found | null> {
  type Volume = {
    title?: string
    authors?: string[]
    publisher?: string
    language?: string
    imageLinks?: { thumbnail?: string; smallThumbnail?: string }
  }
  const data = await getJson<{ items?: { volumeInfo?: Volume }[] }>(
    `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&maxResults=1`,
  )
  const info = data?.items?.[0]?.volumeInfo
  const title = clean(info?.title, 300)
  if (!info || !title) return null
  return {
    title,
    author: clean(info.authors?.join('، '), 200),
    publisher: clean(info.publisher, 200),
    language: toLanguage(info.language, title),
    coverUrl: safeCover(info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail),
  }
}

async function fromOpenLibrarySearch(isbn: string): Promise<Found | null> {
  type Doc = { title?: string; author_name?: string[]; publisher?: string[]; language?: string[]; cover_i?: number }
  const data = await getJson<{ docs?: Doc[] }>(
    `https://openlibrary.org/search.json?isbn=${isbn}&fields=title,author_name,publisher,language,cover_i&limit=1`,
  )
  const doc = data?.docs?.[0]
  const title = clean(doc?.title, 300)
  if (!doc || !title) return null
  return {
    title,
    author: clean(doc.author_name?.join('، '), 200),
    publisher: clean(doc.publisher?.[0], 200),
    language: toLanguage(doc.language?.[0], title),
    coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : undefined,
  }
}

function isValidIsbn(isbn: string) {
  if (/^\d{9}[\dX]$/.test(isbn)) {
    const sum = [...isbn].reduce((s, c, i) => s + (c === 'X' ? 10 : Number(c)) * (10 - i), 0)
    return sum % 11 === 0
  }
  if (/^\d{13}$/.test(isbn)) {
    const sum = [...isbn].reduce((s, c, i) => s + Number(c) * (i % 2 ? 3 : 1), 0)
    return sum % 10 === 0
  }
  return false
}

export async function lookupIsbn(raw: string): Promise<{ ok: true; book: IsbnDetails } | { ok: false; error: string }> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return { ok: false, error: 'يجب تسجيل الدخول أولاً.' }

  const isbn = (typeof raw === 'string' ? raw : '').toUpperCase().replace(/[^0-9X]/g, '')
  if (!isValidIsbn(isbn)) return { ok: false, error: 'رقم ISBN غير صحيح. تأكد من إدخال 10 أو 13 رقماً.' }

  const sources = [fromOpenLibrary, fromGoogleBooks, fromOpenLibrarySearch]
  let best: Found | null = null
  for (const source of sources) {
    const found = await source(isbn).catch(() => null)
    if (!found) continue
    best = best
      ? {
          title: best.title,
          author: best.author || found.author,
          publisher: best.publisher || found.publisher,
          language: best.language ?? found.language,
          coverUrl: best.coverUrl ?? found.coverUrl,
        }
      : found
    if (best.author && best.publisher && best.coverUrl) break
  }

  if (!best) return { ok: false, error: 'لم نعثر على هذا الكتاب. يمكنك إدخال بياناته يدوياً.' }
  return { ok: true, book: { isbn, ...best } }
}
