import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAuthenticatedRequestContext } from '@/lib/user-auth'
import { reportInstantPhoto } from '@/lib/instantPhotoServer'

const headers = { 'Cache-Control': 'private, no-store' }
const Body = z.object({ id: z.string().uuid() }).strict()

// v4 개편 PART 4: 신고하면 바로 가려진다(관리자가 확인 후 삭제).
export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedRequestContext(request)
  if (!auth) return NextResponse.json({ error: 'AUTH_REQUIRED' }, { status: 401, headers })
  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400, headers }) }
  const parsed = Body.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400, headers })
  const reported = await reportInstantPhoto(auth.user.id, parsed.data.id)
  return reported ? NextResponse.json({ hidden: true }, { headers }) : NextResponse.json({ error: 'NOT_FOUND' }, { status: 404, headers })
}
