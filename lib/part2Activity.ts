// Part 2 UX (2026-11-26): anonymous activity for the home LIVE ticker.
// Only an event name, a school UUID and a graduation year are stored — never a person, text, URL or UA.

export const CLIENT_ACTIVITY_EVENTS = ['roster_viewed', 'chalkboard_written'] as const
export const ACTIVITY_EVENTS = [...CLIENT_ACTIVITY_EVENTS, 'summons_created'] as const
export type ActivityEvent = (typeof ACTIVITY_EVENTS)[number]
export type ClientActivityEvent = (typeof CLIENT_ACTIVITY_EVENTS)[number]

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isActivityPayload(value: unknown): value is { event: ClientActivityEvent; schoolId: string; year: number } {
  if (!value || typeof value !== 'object') return false
  const { event, schoolId, year, ...rest } = value as Record<string, unknown>
  return Object.keys(rest).length === 0
    && typeof event === 'string' && (CLIENT_ACTIVITY_EVENTS as readonly string[]).includes(event)
    && typeof schoolId === 'string' && UUID.test(schoolId)
    && typeof year === 'number' && Number.isInteger(year) && year >= 1950 && year <= 2100
}

/** Fire-and-forget from the browser. Measurement never blocks the page. */
export function sendActivity(event: ClientActivityEvent, schoolId: string, year: number): void {
  try {
    if (typeof window === 'undefined' || !UUID.test(schoolId)) return
    void fetch('/api/part2/activity', {
      method: 'POST', credentials: 'same-origin', keepalive: true,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ event, schoolId, year }),
    }).catch(() => undefined)
  } catch { /* optional */ }
}
