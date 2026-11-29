import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAuthenticatedRequestContext } from '@/lib/user-auth'
import { checkInitials, checkNote } from '@/lib/part2Chalkboard'

const headers = { 'Cache-Control': 'private, no-store' }
const Save = z.object({
  school_id: z.string().uuid(),
  graduation_year: z.number().int().min(1950).max(2100),
  initials: z.string().max(20),
  note: z.string().max(60),
  consent: z.literal(true),
}).strict()
const Hide = z.object({ id: z.string().uuid() }).strict()

// Part 2 UX (2026-11-26 decision 3): the pre-login chalkboard is saved to the server only when the member
// ticks the optional consent at signup. Owners can list and take down their own posts.
export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedRequestContext(request)
  if (!auth) return NextResponse.json({ error: 'AUTH_REQUIRED' }, { status: 401, headers })
  const { data, error } = await auth.client.rpc('part2_list_own_chalkboard_posts')
  if (error) return NextResponse.json({ error: 'CHALKBOARD_POSTS_UNAVAILABLE' }, { status: 503, headers })
  return NextResponse.json({ posts: data }, { headers })
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedRequestContext(request)
  if (!auth) return NextResponse.json({ error: 'AUTH_REQUIRED' }, { status: 401, headers })
  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400, headers }) }
  const parsed = Save.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400, headers })
  const initials = checkInitials(parsed.data.initials)
  const note = checkNote(parsed.data.note)
  if (!initials.ok || !note.ok) return NextResponse.json({ error: 'CHALKBOARD_TEXT_REJECTED' }, { status: 400, headers })
  const { data, error } = await auth.client.rpc('part2_save_own_chalkboard_post', {
    p_school_id: parsed.data.school_id, p_year: parsed.data.graduation_year, p_initials: initials.value, p_note: note.value,
  })
  if (error || data !== true) return NextResponse.json({ error: 'CHALKBOARD_POST_NOT_SAVED' }, { status: 400, headers })
  return NextResponse.json({ saved: true }, { status: 201, headers })
}

export async function DELETE(request: NextRequest) {
  const auth = await getAuthenticatedRequestContext(request)
  if (!auth) return NextResponse.json({ error: 'AUTH_REQUIRED' }, { status: 401, headers })
  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400, headers }) }
  const parsed = Hide.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400, headers })
  const { data, error } = await auth.client.rpc('part2_hide_own_chalkboard_post', { p_id: parsed.data.id })
  if (error || data !== true) return NextResponse.json({ error: 'CHALKBOARD_POST_NOT_FOUND' }, { status: 404, headers })
  return NextResponse.json({ hidden: true }, { headers })
}
