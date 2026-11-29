// Part 2 UX: Instagram ID clean-up. Accepts "@id", "@@id", "instagram.com/id", "https://www.instagram.com/id/?igsh=…"
// and returns the bare username, or '' when nothing usable is left. Validation stays /^[A-Za-z0-9._]{1,30}$/.
export const INSTAGRAM_HANDLE_PATTERN = /^[A-Za-z0-9._]{1,30}$/

export function extractInstagramHandle(raw: string): string {
  let value = (raw ?? '').normalize('NFKC').trim()
  const url = /^(?:https?:\/\/)?(?:www\.|m\.)?(?:instagram\.com|instagr\.am)\/([^/?#\s]+)/i.exec(value)
  if (url) value = url[1]
  value = value.replace(/^@+/, '').replace(/[/?#].*$/, '').replace(/\s+/g, '')
  return value
}

export function isInstagramHandle(value: string): boolean {
  return INSTAGRAM_HANDLE_PATTERN.test(value)
}

export function instagramProfileUrl(handle: string): string {
  return `https://www.instagram.com/${encodeURIComponent(handle)}/`
}
