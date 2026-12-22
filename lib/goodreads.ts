import { GENRES, type Book } from '@/lib/books'

export type ImportedBook = Omit<Book, 'id'> & { goodreadsId?: string }

export type ReadYearUpdate = { id: string; readYear: number }

export type GoodreadsParseResult = {
  books: ImportedBook[]
  duplicates: number
  readYearUpdates: ReadYearUpdate[]
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim()))
}

const cleanIsbn = (value = '') => value.replace(/[^0-9Xx]/g, '')

function yearFrom(value = ''): number | undefined {
  const match = value.trim().match(/^(\d{4})/)
  return match ? Number(match[1]) : undefined
}

const GENRE_KEYWORDS: [string, (typeof GENRES)[number]][] = [
  ['philosoph', 'فلسفة'],
  ['history', 'تاريخ'],
  ['histor', 'تاريخ'],
  ['self-help', 'تطوير ذات'],
  ['self-improvement', 'تطوير ذات'],
  ['productivity', 'تطوير ذات'],
  ['personal-development', 'تطوير ذات'],
  ['science', 'علوم'],
  ['psychology', 'علوم'],
  ['fiction', 'رواية'],
  ['novel', 'رواية'],
]

function guessGenre(shelves: string): string {
  const s = shelves.toLowerCase()
  for (const [keyword, genre] of GENRE_KEYWORDS) {
    if (s.includes(keyword)) return genre
  }
  for (const genre of GENRES) {
    if (shelves.includes(genre)) return genre
  }
  return 'رواية'
}

const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
const bookKey = (title: string, author: string) => `${normalize(title)}|${normalize(author)}`

export class GoodreadsFormatError extends Error {}

export function parseGoodreadsCsv(text: string, existing: Book[]): GoodreadsParseResult {
  const rows = parseCsv(text.replace(/^\uFEFF/, ''))
  if (rows.length < 2) throw new GoodreadsFormatError('الملف فارغ أو لا يحتوي على كتب.')

  const header = rows[0].map((h) => h.trim())
  const col = (name: string) => header.indexOf(name)
  const iTitle = col('Title')
  const iAuthor = col('Author')
  const iShelf = col('Exclusive Shelf')
  if (iTitle < 0 || iAuthor < 0 || iShelf < 0) {
    throw new GoodreadsFormatError('هذا الملف لا يبدو كتصدير من Goodreads.')
  }
  const iIsbn = col('ISBN')
  const iIsbn13 = col('ISBN13')
  const iDateRead = col('Date Read')
  const iShelves = col('Bookshelves')
  const iOwned = col('Owned Copies')
  const iPublisher = col('Publisher')
  const iBookId = col('Book Id')

  const seenIsbns = new Set(existing.map((b) => b.isbn).filter(Boolean))
  const seenKeys = new Set(existing.map((b) => bookKey(b.title, b.author)))
  const existingByIsbn = new Map(existing.filter((b) => b.isbn).map((b) => [b.isbn, b]))
  const existingByKey = new Map(existing.map((b) => [bookKey(b.title, b.author), b]))
  const currentYear = String(new Date().getFullYear())

  const books: ImportedBook[] = []
  const readYearUpdates: ReadYearUpdate[] = []
  const updatedIds = new Set<string>()
  let duplicates = 0

  for (const r of rows.slice(1)) {
    const title = (r[iTitle] ?? '').trim()
    const author = (r[iAuthor] ?? '').trim()
    if (!title) continue

    const isbn = cleanIsbn(r[iIsbn13]) || cleanIsbn(r[iIsbn])
    const key = bookKey(title, author)
    if ((isbn && seenIsbns.has(isbn)) || seenKeys.has(key)) {
      duplicates++
      const match = (isbn && existingByIsbn.get(isbn)) || existingByKey.get(key)
      const year = (r[iShelf] ?? '').trim() === 'read' ? yearFrom(r[iDateRead]) : undefined
      if (
        match &&
        year &&
        !match.readYear &&
        match.status === 'read' &&
        match.shelf === 'library' &&
        !updatedIds.has(match.id)
      ) {
        updatedIds.add(match.id)
        readYearUpdates.push({ id: match.id, readYear: year })
      }
      continue
    }
    if (isbn) seenIsbns.add(isbn)
    seenKeys.add(key)

    const exclusive = (r[iShelf] ?? '').trim()
    const owned = Number(r[iOwned] ?? 0) > 0
    const wishlist = exclusive === 'to-read' && !owned
    const status: Book['status'] =
      exclusive === 'read' ? 'read' : 'owned'

    books.push({
      title,
      author,
      isbn,
      publisher: iPublisher >= 0 ? (r[iPublisher] ?? '').trim() : '',
      language: /[\u0600-\u06FF]/.test(title) ? 'ar' : 'en',
      genre: guessGenre(r[iShelves] ?? ''),
      shelf: wishlist ? 'wishlist' : 'library',
      status: wishlist ? 'owned' : status,
      readThisYear: status === 'read' && (r[iDateRead] ?? '').startsWith(currentYear),
      readYear: status === 'read' && !wishlist ? yearFrom(r[iDateRead]) : undefined,
      goodreadsId: iBookId >= 0 ? (r[iBookId] ?? '').replace(/\D/g, '') : '',
    })
  }

  return { books, duplicates, readYearUpdates }
}
