import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAuthenticatedRequestContext } from '@/lib/user-auth'
import { INSTANT_PHOTO_MAX_BYTES, INSTANT_PHOTO_TTLS, checkInstantPhotoCaption, type InstantPhotoTtl } from '@/lib/instantPhoto'
import { deleteOwnInstantPhoto, listSchoolInstantPhotos, uploadOwnInstantPhoto } from '@/lib/instantPhotoServer'

const headers = { 'Cache-Control': 'private, no-store' }
const Query = z.object({ school_id: z.string().uuid() }).strict()
const MESSAGES: Record<string, string> = {
  TOO_LARGE: '사진이 너무 커요. 다시 골라 주세요.',
  INVALID_IMAGE: '사진 형식을 읽을 수 없어요.',
  EXIF_NOT_ALLOWED: '위치 정보가 남은 사진은 올릴 수 없어요.',
  NOT_ALLOWED: '우리 반에 등교한 회원만 올릴 수 있어요.',
  UPLOAD_FAILED: '지금은 올릴 수 없어요. 잠시 후 다시 시도해 주세요.',
}

// v4 개편 PART 4: 근황 사진 1컷. 목록은 같은 학교 우리 반 회원에게만 서명 URL(1시간)로.
export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedRequestContext(request)
  if (!auth) return NextResponse.json({ error: 'AUTH_REQUIRED' }, { status: 401, headers })
  const parsed = Query.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400, headers })
  const photos = await listSchoolInstantPhotos(auth.user.id, parsed.data.school_id)
  if (!photos) return NextResponse.json({ error: 'INSTANT_PHOTOS_UNAVAILABLE' }, { status: 503, headers })
  return NextResponse.json({ photos }, { headers })
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedRequestContext(request)
  if (!auth) return NextResponse.json({ error: 'AUTH_REQUIRED' }, { status: 401, headers })
  const length = Number(request.headers.get('content-length') ?? '0')
  if (length > INSTANT_PHOTO_MAX_BYTES + 16 * 1024) return NextResponse.json({ error: 'TOO_LARGE', message: MESSAGES.TOO_LARGE }, { status: 413, headers })
  let form: FormData
  try { form = await request.formData() } catch { return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400, headers }) }
  const file = form.get('photo')
  const ttl = String(form.get('ttl') ?? '')
  if (!(file instanceof Blob) || !(ttl in INSTANT_PHOTO_TTLS)) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400, headers })
  const caption = checkInstantPhotoCaption(form.get('caption'))
  if (!caption.ok) return NextResponse.json({ error: 'CAPTION_REJECTED', message: caption.reason === 'length' ? '한마디는 30자까지예요.' : '한마디에는 연락처·링크·아이디를 적을 수 없어요.' }, { status: 400, headers })
  const bytes = new Uint8Array(await file.arrayBuffer())
  const result = await uploadOwnInstantPhoto(auth.user.id, bytes, ttl as InstantPhotoTtl, caption.value)
  if (!result.ok) return NextResponse.json({ error: result.error, message: MESSAGES[result.error] }, { status: result.error === 'NOT_ALLOWED' ? 403 : result.error === 'UPLOAD_FAILED' ? 503 : 400, headers })
  return NextResponse.json({ saved: true }, { status: 201, headers })
}

export async function DELETE(request: NextRequest) {
  const auth = await getAuthenticatedRequestContext(request)
  if (!auth) return NextResponse.json({ error: 'AUTH_REQUIRED' }, { status: 401, headers })
  const removed = await deleteOwnInstantPhoto(auth.user.id)
  return removed ? NextResponse.json({ deleted: true }, { headers }) : NextResponse.json({ error: 'DELETE_FAILED' }, { status: 503, headers })
}
