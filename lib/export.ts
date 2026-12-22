import type { Book } from '@/lib/books'

const HEADER = [
  'Title',
  'Author',
  'ISBN',
  'ISBN13',
  'Publisher',
  'Date Read',
  'Bookshelves',
  'Exclusive Shelf',
  'Owned Copies',
  'Language',
  'Genre',
]

const escapeCell = (value: string) => (/[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)

// Goodreads wraps ISBNs as ="..." so spreadsheet apps keep leading zeros and the X check digit.
const isbnCell = (isbn: string) => (isbn ? `="${isbn}"` : '')

function readYearOf(book: Book): number | undefined {
  if (book.status !== 'read') return undefined
  return book.readYear ?? (book.readThisYear ? new Date().getFullYear() : undefined)
}

function toRow(book: Book): string[] {
  const isbn = book.isbn.replace(/[^0-9Xx]/g, '')
  const isRead = book.shelf === 'library' && book.status === 'read'
  const year = readYearOf(book)
  return [
    book.title,
    book.author,
    isbnCell(isbn.length === 13 ? '' : isbn),
    isbnCell(isbn.length === 13 ? isbn : ''),
    book.publisher ?? '',
    isRead && year ? `${year}/01/01` : '',
    book.genre,
    isRead ? 'read' : 'to-read',
    book.shelf === 'library' ? '1' : '0',
    book.language,
    book.genre,
  ]
}

export function booksToCsv(books: Book[]): string {
  const lines = [HEADER, ...books.map(toRow)].map((row) =>
    row.map((cell, i) => (i === 2 || i === 3 ? cell : escapeCell(cell))).join(','),
  )
  // BOM so Excel opens Arabic text as UTF-8.
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

export function downloadBooksCsv(books: Book[]) {
  const blob = new Blob([booksToCsv(books)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `my-library-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
