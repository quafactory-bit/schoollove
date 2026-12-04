import { NextRequest, NextResponse } from 'next/server'
import { isActivityPayload } from '@/lib/part2Activity'
import { recordActivity } from '@/lib/part2ActivityServer'
import { allowPart2Funnel } from '@/lib/security/part2FunnelRateLimit'

const headers = { 'Cache-Control': 'no-store' }

// Part 2 UX: anonymous LIVE ticker events (우리 반 조회·방명록 작성). Always 204 so the page never waits on it.
export async function POST(request: NextRequest) {
  let body: unknown = null
  try { body = await request.json() } catch { /* ignored */ }
  if (isActivityPayload(body) && await allowPart2Funnel(request)) {
    await recordActivity(body.event, body.schoolId, body.year)
  }
  return new NextResponse(null, { status: 204, headers })
}
