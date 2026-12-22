export type Language = 'ar' | 'en'
export type BookStatus = 'owned' | 'read'
export type Shelf = 'library' | 'wishlist'

export type Book = {
  id: string
  title: string
  author: string
  isbn: string
  publisher?: string
  language: Language
  genre: string
  shelf: Shelf
  status: BookStatus
  readThisYear?: boolean
  readYear?: number
  rating?: number
  coverUrl?: string
}

export const MIN_READ_YEAR = 1900

export const GENRES = ['رواية', 'تاريخ', 'فلسفة', 'تطوير ذات', 'علوم'] as const

export function collectGenres(books: Pick<Book, 'genre'>[]): string[] {
  const all: string[] = [...GENRES]
  for (const { genre } of books) {
    const g = genre.trim()
    if (g && !all.includes(g)) all.push(g)
  }
  return all
}

export const STATUS_LABELS: Record<BookStatus, string> = {
  owned: 'غير مقروء',
  read: 'تمت قراءته',
}

export const LANGUAGE_LABELS: Record<Language, string> = {
  ar: 'عربي',
  en: 'إنجليزي',
}

export const READING_GOAL = 50
export const READ_BEFORE_TRACKING = 23
export const MAX_GOAL = 1000

export type ReadingGoal = { year: number; target: number; readBefore: number }
export const ALREADY_READ_THIS_YEAR = 27

let counter = 0
const book = (b: Omit<Book, 'id'>): Book => ({
  id: `b${++counter}`,
  ...b,
})

export const SAMPLE_BOOKS: Book[] = [
  book({ title: 'ثلاثية غرناطة', author: 'رضوى عاشور', isbn: '9789770915707', language: 'ar', genre: 'رواية', shelf: 'library', status: 'read', readThisYear: true }),
  book({ title: 'Sapiens', author: 'Yuval Noah Harari', isbn: '9780062316097', language: 'en', genre: 'تاريخ', shelf: 'library', status: 'read', readThisYear: true }),
  book({ title: 'موسم الهجرة إلى الشمال', author: 'الطيب صالح', isbn: '9789953891002', language: 'ar', genre: 'رواية', shelf: 'library', status: 'owned' }),
  book({ title: 'Atomic Habits', author: 'James Clear', isbn: '9780735211292', language: 'en', genre: 'تطوير ذات', shelf: 'library', status: 'owned' }),
  book({ title: 'المقدمة', author: 'ابن خلدون', isbn: '9789953263755', language: 'ar', genre: 'تاريخ', shelf: 'library', status: 'owned' }),
  book({ title: 'The Midnight Library', author: 'Matt Haig', isbn: '9780525559474', language: 'en', genre: 'رواية', shelf: 'library', status: 'read', readThisYear: true }),
  book({ title: 'عزازيل', author: 'يوسف زيدان', isbn: '9789770925652', language: 'ar', genre: 'رواية', shelf: 'library', status: 'read' }),
  book({ title: 'Meditations', author: 'Marcus Aurelius', isbn: '9780812968255', language: 'en', genre: 'فلسفة', shelf: 'library', status: 'owned' }),
  book({ title: 'الخيميائي', author: 'باولو كويلو', isbn: '9789953683461', language: 'ar', genre: 'رواية', shelf: 'library', status: 'owned' }),
  book({ title: 'A Brief History of Time', author: 'Stephen Hawking', isbn: '9780553380163', language: 'en', genre: 'علوم', shelf: 'library', status: 'owned' }),
  book({ title: 'رجال في الشمس', author: 'غسان كنفاني', isbn: '9789953681108', language: 'ar', genre: 'رواية', shelf: 'library', status: 'read', readThisYear: true }),
  book({ title: 'فن اللامبالاة', author: 'مارك مانسون', isbn: '9786035092361', language: 'ar', genre: 'تطوير ذات', shelf: 'library', status: 'owned' }),

  book({ title: 'ساق البامبو', author: 'سعود السنعوسي', isbn: '9786140108759', language: 'ar', genre: 'رواية', shelf: 'wishlist', status: 'owned' }),
  book({ title: 'Thinking, Fast and Slow', author: 'Daniel Kahneman', isbn: '9780374533557', language: 'en', genre: 'علوم', shelf: 'wishlist', status: 'owned' }),
  book({ title: 'مدن الملح', author: 'عبد الرحمن منيف', isbn: '9789953214610', language: 'ar', genre: 'رواية', shelf: 'wishlist', status: 'owned' }),
  book({ title: 'The Name of the Rose', author: 'Umberto Eco', isbn: '9780156001311', language: 'en', genre: 'رواية', shelf: 'wishlist', status: 'owned' }),
  book({ title: 'حي بن يقظان', author: 'ابن طفيل', isbn: '9789953266718', language: 'ar', genre: 'فلسفة', shelf: 'wishlist', status: 'owned' }),
  book({ title: 'Deep Work', author: 'Cal Newport', isbn: '9781455586691', language: 'en', genre: 'تطوير ذات', shelf: 'wishlist', status: 'owned' }),
]

export function normalizeArabic(input: string) {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[-\s]/g, '')
}

export function matchesQuery(b: Book, query: string) {
  const q = normalizeArabic(query)
  if (!q) return false
  return [b.title, b.author, b.isbn, b.publisher ?? ''].some((field) => normalizeArabic(field).includes(q))
}
