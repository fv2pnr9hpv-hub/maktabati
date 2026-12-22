import type { Book } from '@/lib/books'

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed'

export function formatBooksForSharing(books: Book[]) {
  const lines = books.map((book, i) => {
    const parts = [`${books.length > 1 ? `${i + 1}. ` : ''}${book.title}`]
    if (book.author) parts.push(`— ${book.author}`)
    if (book.isbn) parts.push(`(ISBN ${book.isbn})`)
    return parts.join(' ')
  })
  const heading = books.length > 1 ? 'كتب أتمنى قراءتها:' : 'كتاب أتمنى قراءته:'
  return `${heading}\n${lines.join('\n')}`
}

export async function shareBooks(books: Book[]): Promise<ShareResult> {
  const text = formatBooksForSharing(books)
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'قائمة أمنياتي', text })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    }
  }
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
