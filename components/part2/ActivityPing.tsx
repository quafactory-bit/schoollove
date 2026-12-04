'use client'

import { useEffect } from 'react'
import { sendActivity, type ClientActivityEvent } from '@/lib/part2Activity'

const SEEN_PREFIX = 'sl_p2_activity:'

/** Counts one anonymous "우리 반 조회" per tab per school·year (no person, no text). */
export default function ActivityPing({ event, schoolId, year }: { event: ClientActivityEvent; schoolId: string; year: number }) {
  useEffect(() => {
    const key = `${SEEN_PREFIX}${event}:${schoolId}:${year}`
    try {
      if (window.sessionStorage.getItem(key)) return
      window.sessionStorage.setItem(key, '1')
    } catch { /* still count once per render */ }
    sendActivity(event, schoolId, year)
  }, [event, schoolId, year])
  return null
}
