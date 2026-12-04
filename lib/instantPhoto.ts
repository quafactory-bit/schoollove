// v4 개편 PART 4: 인스턴트 근황 사진 1컷 — 브라우저·서버 공용 규칙.
export const INSTANT_PHOTO_BUCKET = 'instant-photos'
export const INSTANT_PHOTO_MAX_BYTES = 400 * 1024
export const INSTANT_PHOTO_MAX_WIDTH = 1080
export const INSTANT_PHOTO_QUALITY = 0.8
export const INSTANT_PHOTO_TTLS = { '7d': 168, '24h': 24 } as const
export type InstantPhotoTtl = keyof typeof INSTANT_PHOTO_TTLS
export const DEFAULT_INSTANT_PHOTO_TTL: InstantPhotoTtl = '7d'

export type InstantPhotoKind = 'webp' | 'jpg'
export const INSTANT_PHOTO_CAPTION_MAX = 30
const CAPTION_CONTACT_LIKE = /(https?:|www\.|@|[0-9]{3,}|카톡|카카오|오픈채팅|인스타|instagram|insta|010)/i

/** Optional caption: up to 30 characters, no links/contacts/IDs (same rule as the guestbook). '' means none. */
export function checkInstantPhotoCaption(raw: unknown): { ok: true; value: string } | { ok: false; reason: 'length' | 'contact' } {
  const value = typeof raw === 'string' ? raw.normalize('NFKC').replace(/\s+/g, ' ').trim() : ''
  if (value.length > INSTANT_PHOTO_CAPTION_MAX) return { ok: false, reason: 'length' }
  if (value && CAPTION_CONTACT_LIKE.test(value)) return { ok: false, reason: 'contact' }
  return { ok: true, value }
}

/**
 * Accept only small WebP/JPEG files produced by the in-browser re-encode. A JPEG that still carries an
 * EXIF block (APP1 "Exif") is rejected so location data can never be stored.
 */
export function checkInstantPhotoBytes(bytes: Uint8Array): { ok: true; kind: InstantPhotoKind } | { ok: false; reason: 'size' | 'type' | 'exif' } {
  if (bytes.length === 0 || bytes.length > INSTANT_PHOTO_MAX_BYTES) return { ok: false, reason: 'size' }
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end))
  if (bytes.length > 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') {
    // A WebP from canvas.toBlob has no EXIF chunk; reject one that does.
    if (findAscii(bytes, 'EXIF') >= 0) return { ok: false, reason: 'exif' }
    return { ok: true, kind: 'webp' }
  }
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    if (findAscii(bytes.slice(0, 64 * 1024), 'Exif\u0000') >= 0) return { ok: false, reason: 'exif' }
    return { ok: true, kind: 'jpg' }
  }
  return { ok: false, reason: 'type' }
}

function findAscii(bytes: Uint8Array, needle: string): number {
  const codes = Array.from(needle, (char) => char.charCodeAt(0))
  outer: for (let i = 0; i <= bytes.length - codes.length; i++) {
    for (let j = 0; j < codes.length; j++) if (bytes[i + j] !== codes[j]) continue outer
    return i
  }
  return -1
}

/** "D-6 자동 삭제" for 2+ days left, "18시간 뒤 사라짐" within 48h, "곧 사라짐" under an hour. */
export function remainingLabel(expiresAt: string | Date, now = new Date()): string {
  const ms = new Date(expiresAt).getTime() - now.getTime()
  if (!Number.isFinite(ms) || ms <= 0) return '사라짐'
  const hours = Math.floor(ms / 3_600_000)
  if (hours < 1) return '곧 사라짐'
  if (hours < 48) return `${hours}시간 뒤 사라짐`
  return `D-${Math.floor(hours / 24)} 자동 삭제`
}
