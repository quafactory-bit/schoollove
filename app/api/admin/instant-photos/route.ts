import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminSession } from '@/lib/api/requireAdmin'
import { adminDeleteInstantPhoto, adminListInstantPhotos } from '@/lib/instantPhotoServer'

const headers = { 'Cache-Control': 'private, no-store, max-age=0' }
const Delete = z.object({ id: z.string().uuid() }).strict()

// v4 개편 PART 4: 신고된 근황 사진(올린 사람 정보 없음) 확인과 삭제.
export async function GET(request: NextRequest) {
  if (!await requireAdminSession(request)) return NextResponse.json({ error: 'ADMIN_AUTH_REQUIRED' }, { status: 401, headers })
  const photos = await adminListInstantPhotos().catch(() => null)
  return photos ? NextResponse.json({ photos }, { headers }) : NextResponse.json({ error: 'INSTANT_PHOTOS_UNAVAILABLE' }, { status: 503, headers })
}

export async function POST(request: NextRequest) {
  if (!await requireAdminSession(request)) return NextResponse.json({ error: 'ADMIN_AUTH_REQUIRED' }, { status: 401, headers })
  if (request.headers.get('origin') !== request.nextUrl.origin) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403, headers })
  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400, headers }) }
  const parsed = Delete.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400, headers })
  const deleted = await adminDeleteInstantPhoto(parsed.data.id).catch(() => false)
  return deleted ? NextResponse.json({ deleted: true }, { headers }) : NextResponse.json({ error: 'DELETE_FAILED' }, { status: 503, headers })
}
