import 'server-only'
import type { ActivityEvent } from './part2Activity'

/** Server-side record (service role). Never throws; errors are not logged with identifiers. */
export async function recordActivity(event: ActivityEvent, schoolId: string, year: number): Promise<void> {
  try {
    const { getSupabaseAdmin } = await import('@/lib/supabase')
    await getSupabaseAdmin().rpc('part2_record_activity', {
      requested_event: event, requested_school_id: schoolId, requested_year: year,
    }).abortSignal(AbortSignal.timeout(1500))
  } catch { /* optional */ }
}
