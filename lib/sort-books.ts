import type { Book } from '@/lib/books'

export type BookSort = 'recent' | 'author' | 'publisher' | 'rating' | 'language'

export const SORT_OPTIONS: { value: BookSort; label: string }[] = [
  { value: 'recent', label: 'الأحدث' },
  { value: 'author', label: 'المؤلف' },
  { value: 'publisher', label: 'دار النشر' },
]

export const LIBRARY_SORT_OPTIONS: { value: BookSort; label: string }[] = [
  ...SORT_OPTIONS,
  { value: 'rating', label: 'التقييم' },
]

export const WISHLIST_SORT_OPTIONS: { value: BookSort; label: string }[] = [
  ...SORT_OPTIONS,
  { value: 'language', label: 'اللغة' },
]

const LANGUAGE_ORDER: Record<string, number> = { ar: 0, en: 1 }

const collator = new Intl.Collator(['ar', 'en'], { sensitivity: 'base', numeric: true })

function compareText(a: string | null | undefined, b: string | null | undefined) {
  const x = a?.trim() ?? ''
  const y = b?.trim() ?? ''
  if (!x && !y) return 0
  if (!x) return 1
  if (!y) return -1
  return collator.compare(x, y)
}

export function sortBooks(books: Book[], sort: BookSort): Book[] {
  if (sort === 'recent') {
    return [...books]
  }
  if (sort === 'rating') {
    return [...books].sort(
      (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || compareText(a.title, b.title),
    )
  }
  if (sort === 'language') {
    return [...books].sort(
      (a, b) =>
        (LANGUAGE_ORDER[a.language] ?? 2) - (LANGUAGE_ORDER[b.language] ?? 2) ||
        compareText(a.title, b.title),
    )
  }
  const key = sort === 'author' ? 'author' : 'publisher'
  return [...books].sort(
    (a, b) =>
      compareText(a[key], b[key]) ||
      (sort === 'publisher' ? compareText(a.author, b.author) : 0) ||
      compareText(a.title, b.title),
  )
}
