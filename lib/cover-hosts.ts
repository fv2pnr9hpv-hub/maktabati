export const ALLOWED_IMAGE_HOSTS = [
  'm.media-amazon.com',
  'images-na.ssl-images-amazon.com',
  'i.gr-assets.com',
  's.gr-assets.com',
  'covers.openlibrary.org',
  'books.google.com',
  'books.googleusercontent.com',
]

export function isAllowedImageUrl(raw: string) {
  if (raw.length > 500) return false
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' && ALLOWED_IMAGE_HOSTS.includes(url.hostname) && !/nophoto/i.test(url.pathname)
  } catch {
    return false
  }
}
