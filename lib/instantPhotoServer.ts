import 'server-only'
import { INSTANT_PHOTO_BUCKET, INSTANT_PHOTO_TTLS, checkInstantPhotoBytes, type InstantPhotoTtl } from './instantPhoto'

// v4 개편 PART 4 (server only): 비공개 버킷 업로드·서명 URL 목록·삭제·신고·만료 정리. 모두 service role.
// 사진 파일 이름은 "<회원 UUID>/<무작위 UUID>.<webp|jpg>" 로 원래 파일 이름·위치 정보를 남기지 않는다.
async function admin() {
  const { getSupabaseAdmin } = await import('@/lib/supabase')
  return getSupabaseAdmin()
}

export type InstantPhotoView = { id: string; url: string; displayName: string; graduationYear: number; expiresAt: string; mine: boolean; caption: string | null }

export async function uploadOwnInstantPhoto(userId: string, bytes: Uint8Array, ttl: InstantPhotoTtl, caption = ''):
  Promise<{ ok: true } | { ok: false; error: 'INVALID_IMAGE' | 'EXIF_NOT_ALLOWED' | 'TOO_LARGE' | 'NOT_ALLOWED' | 'UPLOAD_FAILED' }> {
  const checked = checkInstantPhotoBytes(bytes)
  if (!checked.ok) return { ok: false, error: checked.reason === 'size' ? 'TOO_LARGE' : checked.reason === 'exif' ? 'EXIF_NOT_ALLOWED' : 'INVALID_IMAGE' }
  const client = await admin()
  const path = `${userId}/${crypto.randomUUID()}.${checked.kind}`
  const upload = await client.storage.from(INSTANT_PHOTO_BUCKET).upload(path, bytes, {
    contentType: checked.kind === 'webp' ? 'image/webp' : 'image/jpeg', upsert: false, cacheControl: '3600',
  })
  if (upload.error) return { ok: false, error: 'UPLOAD_FAILED' }
  const { data, error } = await client.rpc('part2_set_own_instant_photo_v2', {
    actor_user_id: userId, requested_path: path, requested_hours: INSTANT_PHOTO_TTLS[ttl], requested_caption: caption,
  })
  if (error) {
    await client.storage.from(INSTANT_PHOTO_BUCKET).remove([path])
    return { ok: false, error: error.message?.includes('ROSTER_MEMBER_REQUIRED') ? 'NOT_ALLOWED' : 'UPLOAD_FAILED' }
  }
  if (typeof data === 'string' && data && data !== path) await client.storage.from(INSTANT_PHOTO_BUCKET).remove([data])
  return { ok: true }
}

export async function deleteOwnInstantPhoto(userId: string): Promise<boolean> {
  const client = await admin()
  const { data, error } = await client.rpc('part2_delete_own_instant_photo', { actor_user_id: userId })
  if (error) return false
  if (typeof data === 'string' && data) await client.storage.from(INSTANT_PHOTO_BUCKET).remove([data])
  return true
}

type ListRow = { id: string; object_path: string; display_name: string; graduation_year: number; expires_at: string; mine: boolean; caption?: string | null }

export async function listSchoolInstantPhotos(viewerId: string, schoolId: string): Promise<InstantPhotoView[] | null> {
  const client = await admin()
  const { data, error } = await client.rpc('part2_list_school_instant_photos_v2', { viewer_user_id: viewerId, target_school_id: schoolId })
  if (error || !Array.isArray(data)) return null
  const rows = data as ListRow[]
  if (rows.length === 0) return []
  const signed = await client.storage.from(INSTANT_PHOTO_BUCKET).createSignedUrls(rows.map((row) => row.object_path), 3600)
  if (signed.error || !signed.data) return null
  const urls = new Map(signed.data.map((item) => [item.path, item.signedUrl]))
  return rows.flatMap((row) => {
    const url = urls.get(row.object_path)
    return url ? [{ id: row.id, url, displayName: row.display_name, graduationYear: row.graduation_year, expiresAt: row.expires_at, mine: row.mine, caption: row.caption ?? null }] : []
  }).sort((a, b) => Number(b.mine) - Number(a.mine) || b.expiresAt.localeCompare(a.expiresAt))
}

export async function reportInstantPhoto(userId: string, photoId: string): Promise<boolean> {
  const client = await admin()
  const { data, error } = await client.rpc('part2_report_instant_photo', { actor_user_id: userId, target_photo_id: photoId })
  return !error && data === true
}

/** Daily maintenance: delete expired rows and orphan files. Returns how many files were removed. */
export async function purgeInstantPhotos(): Promise<number> {
  const client = await admin()
  const { data, error } = await client.rpc('part2_purge_instant_photos')
  if (error || !Array.isArray(data) || data.length === 0) return 0
  const paths = (data as Array<{ object_path: string }>).map((row) => row.object_path).filter(Boolean)
  if (paths.length === 0) return 0
  const removed = await client.storage.from(INSTANT_PHOTO_BUCKET).remove(paths)
  return removed.error ? 0 : paths.length
}

export async function adminListInstantPhotos() {
  const client = await admin()
  const { data, error } = await client.rpc('part2_admin_list_instant_photos_v2')
  if (error || !Array.isArray(data)) return null
  const rows = data as Array<{ id: string; object_path: string; created_at: string; expires_at: string; hidden: boolean; report_count: number; caption: string | null }>
  const signed = rows.length ? await client.storage.from(INSTANT_PHOTO_BUCKET).createSignedUrls(rows.map((row) => row.object_path), 600) : { data: [], error: null }
  const urls = new Map((signed.data ?? []).map((item) => [item.path, item.signedUrl]))
  return rows.map(({ object_path, ...row }) => ({ ...row, url: urls.get(object_path) ?? null }))
}

export async function adminDeleteInstantPhoto(photoId: string): Promise<boolean> {
  const client = await admin()
  const { data, error } = await client.rpc('part2_admin_delete_instant_photo', { target_photo_id: photoId })
  if (error) return false
  if (typeof data === 'string' && data) await client.storage.from(INSTANT_PHOTO_BUCKET).remove([data])
  return true
}
