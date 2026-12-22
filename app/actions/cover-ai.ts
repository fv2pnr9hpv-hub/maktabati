'use server'

import { generateText, Output, type UserContent } from 'ai'
import { and, desc, eq, ne } from 'drizzle-orm'
import { headers } from 'next/headers'
import { z } from 'zod'
import { canUseAiScan, refundScan, reserveScan, type ScanAllowance } from '@/lib/ai-scan-quota'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { books } from '@/lib/db/schema'

const MAX_DATA_URL_LENGTH = 4_000_000
const DATA_URL_PATTERN = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/
const MAX_KNOWN_PUBLISHERS = 80
const MAX_REFERENCE_COVERS = 4
const MAX_REFERENCE_LENGTH = 400_000
const WEB_TIMEOUT_MS = 6000

const coverSchema = z.object({
  isBookCover: z.boolean().describe('True only if the image shows the front cover of a book.'),
  title: z.string().describe('Main title exactly as printed, without the subtitle. Empty if unreadable.'),
  author: z.string().describe('Author name(s) as printed, comma separated. Empty if not shown.'),
  publisher: z
    .string()
    .describe(
      'Publisher name. Read it from printed text, or identify it from its logo, emblem, or calligraphic mark. Use the exact spelling from the known publishers list when it matches. Empty if you cannot identify it confidently.',
    ),
  publisherSource: z
    .enum(['printed', 'logo', 'reference', 'none'])
    .describe(
      'printed: name is legible text. logo: identified from a logo or calligraphy you recognize. reference: matched a logo on one of the reference covers. none: publisher empty.',
    ),
  language: z.enum(['ar', 'en']).describe('ar if the title is in Arabic script, otherwise en.'),
})

export type PublisherSource = 'cover' | 'logo' | 'library' | 'web' | 'none'
export type CoverDetails = {
  title: string
  author: string
  publisher: string
  publisherSource: PublisherSource
  language: 'ar' | 'en'
}
export type CoverDetailsResult =
  | { ok: true; details: CoverDetails; allowance: ScanAllowance }
  | { ok: false; error: string; allowance?: ScanAllowance }

const clean = (value: unknown, max: number) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\b(dar|al|the|publishers?|publishing|press|books|ltd|inc|co)\b/g, ' ')
    .replace(/(^|\s)(دار|ال|للنشر|والتوزيع|النشر|منشورات|مكتبه)(?=\s|$)/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, '')
}

function matchKnown(name: string, known: string[]) {
  const key = normalize(name)
  if (!key) return undefined
  return known.find((k) => {
    const other = normalize(k)
    return other && (other === key || (key.length >= 4 && other.length >= 4 && (other.includes(key) || key.includes(other))))
  })
}

async function loadLibraryHints(userId: string) {
  const rows = await db
    .select({ publisher: books.publisher, coverUrl: books.coverUrl })
    .from(books)
    .where(and(eq(books.userId, userId), ne(books.publisher, '')))
    .orderBy(desc(books.createdAt))
    .limit(400)

  const known: string[] = []
  const references: { publisher: string; mediaType: string; data: Buffer }[] = []
  const seen = new Set<string>()

  for (const row of rows) {
    const key = normalize(row.publisher)
    if (!key || seen.has(key)) continue
    seen.add(key)
    if (known.length < MAX_KNOWN_PUBLISHERS) known.push(row.publisher)

    const cover = row.coverUrl
    if (references.length < MAX_REFERENCE_COVERS && cover && cover.length <= MAX_REFERENCE_LENGTH) {
      const match = DATA_URL_PATTERN.exec(cover)
      if (match) {
        references.push({
          publisher: row.publisher,
          mediaType: `image/${match[1]}`,
          data: Buffer.from(match[2], 'base64'),
        })
      }
    }
  }
  return { known, references }
}

function getJson<T>(url: string) {
  return fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (compatible; MaktabatiBot/1.0)' },
    signal: AbortSignal.timeout(WEB_TIMEOUT_MS),
    cache: 'no-store',
  })
    .then((res) => (res.ok ? (res.json() as Promise<T>) : null))
    .catch(() => null)
}

function titlesMatch(a: string, b: string) {
  const x = normalize(a)
  const y = normalize(b)
  return Boolean(x && y && (x === y || x.includes(y) || y.includes(x)))
}

const ARABIC_SCRIPT = /[\u0600-\u06FF]/

async function findPublisherOnWeb(title: string, author: string, language: 'ar' | 'en', known: string[]) {
  const firstAuthor = author.split(/[,،]/)[0]?.trim() ?? ''
  const googleQuery = [`intitle:"${title}"`, firstAuthor && `inauthor:"${firstAuthor}"`].filter(Boolean).join(' ')
  const olParams = new URLSearchParams({ title, fields: 'title,publisher', limit: '5' })
  if (firstAuthor) olParams.set('author', firstAuthor)

  type Volume = { volumeInfo?: { title?: string; publisher?: string } }
  type Doc = { title?: string; publisher?: string[] }
  const [google, openLibrary] = await Promise.all([
    getJson<{ items?: Volume[] }>(
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(googleQuery)}&maxResults=5`,
    ),
    getJson<{ docs?: Doc[] }>(`https://openlibrary.org/search.json?${olParams}`),
  ])

  const candidates: string[] = []
  for (const item of google?.items ?? []) {
    const info = item.volumeInfo
    if (info?.title && info.publisher && titlesMatch(info.title, title)) candidates.push(info.publisher)
  }
  for (const doc of openLibrary?.docs ?? []) {
    if (doc.title && titlesMatch(doc.title, title)) candidates.push(...(doc.publisher ?? []))
  }

  const usable = candidates.map((c) => clean(c, 200)).filter((c) => c && !/^unknown$/i.test(c))
  for (const candidate of usable) {
    const knownMatch = matchKnown(candidate, known)
    if (knownMatch) return knownMatch
  }
  const sameScript = usable.find((c) => (language === 'ar' ? ARABIC_SCRIPT.test(c) : !ARABIC_SCRIPT.test(c)))
  return sameScript ?? ''
}

export async function extractCoverDetails(dataUrl: string): Promise<CoverDetailsResult> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return { ok: false, error: 'يجب تسجيل الدخول أولاً.' }
  if (!canUseAiScan(session.user.id)) {
    return { ok: false, error: 'قراءة الغلاف غير متاحة لحسابك. يمكنك إدخال بيانات الكتاب يدوياً.' }
  }

  if (typeof dataUrl !== 'string' || dataUrl.length > MAX_DATA_URL_LENGTH) {
    return { ok: false, error: 'الصورة كبيرة جداً.' }
  }
  const match = DATA_URL_PATTERN.exec(dataUrl)
  if (!match) return { ok: false, error: 'صيغة الصورة غير مدعومة.' }

  const userId = session.user.id
  const allowance = await reserveScan(userId)
  if (!allowance) {
    return {
      ok: false,
      error: 'استخدمت كل محاولات قراءة الغلاف لهذا اليوم. يمكنك المحاولة غداً أو إدخال بيانات الكتاب يدوياً.',
      allowance: { unlimited: false, remaining: 0 },
    }
  }

  const { known, references } = await loadLibraryHints(session.user.id).catch((error) => {
    console.error('Loading publisher hints failed:', error instanceof Error ? error.message : error)
    return { known: [] as string[], references: [] as Awaited<ReturnType<typeof loadLibraryHints>>['references'] }
  })

  const content: UserContent = []
  if (known.length > 0) {
    content.push({
      type: 'text',
      text: `Publishers already in this reader's library (prefer these exact spellings when one matches):\n${known.join('\n')}`,
    })
  }
  if (references.length > 0) {
    content.push({
      type: 'text',
      text: 'Reference covers from this library, each labelled with its publisher. Compare publisher logos and marks on the new cover against them:',
    })
    for (const ref of references) {
      content.push({ type: 'text', text: `Reference cover — publisher: ${ref.publisher}` })
      content.push({ type: 'file', mediaType: ref.mediaType, data: ref.data })
    }
  }
  content.push({
    type: 'text',
    text: 'New cover to read. Extract the title, author, and publisher. Publishers often appear only as a logo or stylised calligraphy, usually at the bottom or on the spine edge; identify the publisher from it when you can.',
  })
  content.push({ type: 'file', mediaType: `image/${match[1]}`, data: Buffer.from(match[2], 'base64') })

  try {
    const { output } = await generateText({
      model: 'google/gemini-2.5-flash',
      output: Output.object({ schema: coverSchema }),
      system:
        'You read book covers for a personal library app. Transcribe titles and authors exactly as printed in their original script; never translate or transliterate. You know the logos of major Arabic and international publishers. Only describe the new cover; reference covers are for logo comparison only. Leave a field empty rather than guessing.',
      messages: [{ role: 'user', content }],
      abortSignal: AbortSignal.timeout(40000),
    })

    const title = clean(output.title, 200)
    if (!output.isBookCover || !title) {
      return { ok: false, error: 'لم نتمكن من قراءة الغلاف. جرّب صورة أوضح للواجهة الأمامية.', allowance }
    }
    const author = clean(output.author, 120)

    let publisher = clean(output.publisher, 200)
    let publisherSource: PublisherSource = !publisher
      ? 'none'
      : output.publisherSource === 'reference'
        ? 'library'
        : output.publisherSource === 'logo'
          ? 'logo'
          : 'cover'

    if (!publisher) {
      publisher = await findPublisherOnWeb(title, author, output.language, known)
      if (publisher) publisherSource = 'web'
    }

    const knownMatch = publisher ? matchKnown(publisher, known) : undefined
    if (knownMatch) {
      publisher = knownMatch
      if (publisherSource !== 'cover') publisherSource = 'library'
    }

    return {
      ok: true,
      details: { title, author, publisher, publisherSource, language: output.language },
      allowance,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    await refundScan(userId).catch((refundError) => {
      console.error('Refunding scan failed:', refundError instanceof Error ? refundError.message : refundError)
    })
    if (/credit card|credit/i.test(message)) {
      console.error('Cover extraction unavailable: AI Gateway billing is not set up.')
      return { ok: false, error: 'قراءة الغلاف غير متاحة حالياً. يمكنك إدخال البيانات يدوياً.' }
    }
    console.error('Cover extraction failed:', message)
    return { ok: false, error: 'تعذّرت قراءة الغلاف. حاول مرة أخرى.' }
  }
}
