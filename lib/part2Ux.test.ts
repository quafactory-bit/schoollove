import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { extractInstagramHandle, instagramProfileUrl, isInstagramHandle } from '@/lib/policy/instagramHandle'
import { graduationYearFromBirthYear, supportsBirthYearHelper } from '@/lib/policy/birthYear'
import { isActivityPayload } from '@/lib/part2Activity'
import { parseSchoolYearHint } from '@/lib/policy/schoolJourney'
import { statusTagLabel, STATUS_TAGS, checkStatusTags } from '@/lib/part2P3'
import { tickerText, tickerTime } from '@/components/part2/HomeLive'

const migration = readFileSync(join(process.cwd(), 'supabase/migrations/20261129090000_p2_ux_instagram_live_chalkboard.sql'), 'utf8')

describe('Part 2 UX — Instagram ID clean-up', () => {
  it.each([
    ['@minsu.kim', 'minsu.kim'],
    ['@@minsu_kim', 'minsu_kim'],
    ['https://www.instagram.com/minsu.kim/', 'minsu.kim'],
    ['instagram.com/minsu.kim?igsh=abc', 'minsu.kim'],
    ['  minsu kim ', 'minsukim'],
  ])('%s → %s', (raw, handle) => {
    expect(extractInstagramHandle(raw)).toBe(handle)
    expect(isInstagramHandle(handle)).toBe(true)
  })
  it('rejects non-ID text and builds the profile link', () => {
    expect(isInstagramHandle(extractInstagramHandle('김민수'))).toBe(false)
    expect(instagramProfileUrl('minsu.kim')).toBe('https://www.instagram.com/minsu.kim/')
  })
})

describe('Part 2 UX — birth year helper', () => {
  it('uses the Korean school year (+13 / +16 / +19) and skips universities', () => {
    expect(graduationYearFromBirthYear('elementary', 1990)).toBe(2003)
    expect(graduationYearFromBirthYear('middle', 1990)).toBe(2006)
    expect(graduationYearFromBirthYear('high', 1990)).toBe(2009)
    expect(graduationYearFromBirthYear('university', 1990)).toBeNull()
    expect(supportsBirthYearHelper('college')).toBe(false)
  })
})

describe('Part 2 UX — anonymous activity and hints', () => {
  it('accepts only event + school UUID + year from the browser', () => {
    const schoolId = 'ee000001-0000-4000-8000-000000000001'
    expect(isActivityPayload({ event: 'roster_viewed', schoolId, year: 2005 })).toBe(true)
    expect(isActivityPayload({ event: 'summons_created', schoolId, year: 2005 })).toBe(false)
    expect(isActivityPayload({ event: 'roster_viewed', schoolId, year: 2005, name: '김민수' })).toBe(false)
    expect(isActivityPayload({ event: 'roster_viewed', schoolId: 'x', year: 2005 })).toBe(false)
  })
  it('keeps the year hint strict and short-lived', () => {
    const now = 1_000_000
    expect(parseSchoolYearHint(JSON.stringify({ slug: 'fixture-high', year: 2005, expiresAt: now + 1000 }), now)).toEqual({ slug: 'fixture-high', year: 2005, expiresAt: now + 1000 })
    expect(parseSchoolYearHint(JSON.stringify({ slug: 'fixture-high', year: 2005, expiresAt: now + 1000, name: 'x' }), now)).toBeNull()
    expect(parseSchoolYearHint(JSON.stringify({ slug: 'fixture-high', year: 2005, expiresAt: now - 1 }), now)).toBeNull()
  })
  it('ticker copy has school·year and a coarse time only', () => {
    const item = { kind: 'chalkboard_written', school_name: '서초고등학교', slug: 'fixture-high', graduation_year: 2005, time: 'today' } as const
    expect(tickerText(item)).toBe('서초고 2005년 칠판에 찾는 친구 초성이 적혔어요')
    expect(tickerTime(item)).toBe('오늘')
  })
})

describe('Part 2 UX — status tags', () => {
  it('adds the two one-click tags and shows 자영업 as 자영업/사장님', () => {
    expect(STATUS_TAGS).toContain('커피 한잔 환영')
    expect(STATUS_TAGS).toContain('소식만 궁금')
    expect(statusTagLabel('자영업')).toBe('자영업/사장님')
    expect(checkStatusTags({ tags: ['커피 한잔 환영', '소식만 궁금'], note: null, show_on_school_page: false }).ok).toBe(true)
  })
})

describe('Part 2 UX — migration contract', () => {
  it('is add-only: no DROP TABLE/COLUMN, no RENAME, no DELETE of rows', () => {
    // SQL keywords are upper-case in this file; the header comment's plain English is not matched.
    expect(migration).not.toMatch(/DROP\s+(TABLE|COLUMN|FUNCTION)|\bRENAME\b|DELETE\s+FROM|TRUNCATE/)
  })
  it('new tables have RLS forced and explicit grants', () => {
    for (const table of ['part2_activity_daily', 'part2_chalkboard_posts']) {
      expect(migration).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`)
      expect(migration).toContain(`ALTER TABLE public.${table} FORCE ROW LEVEL SECURITY;`)
      expect(migration).toContain(`REVOKE ALL ON public.${table} FROM PUBLIC,anon,authenticated,service_role;`)
    }
  })
  it('opens instagram_permission to public members under the people_search conditions, global stop still wins', () => {
    expect(migration).toContain("requested_feature IN ('people_search','connection_request','instagram_permission')")
    expect(migration).toContain("global_stop.feature_key='instagram_permission' AND global_stop.enabled=false")
  })
  it('mutual grant is service-role only and never re-activates a revoked grant', () => {
    expect(migration).toContain('GRANT EXECUTE ON FUNCTION public.part2_grant_mutual_instagram(uuid,uuid) TO service_role;')
    expect(migration).toContain('ON CONFLICT (connection_id,grantor_user_id,grantee_user_id) DO NOTHING')
  })
  it('home live returns no person names and only coarse time labels', () => {
    const home = migration.slice(migration.indexOf('CREATE FUNCTION public.part2_home_live()'))
    expect(home).not.toMatch(/display_name|instagram_handle|owner_user_id',/)
    expect(home).toContain("THEN 'just_now' ELSE 'today' END")
  })
})
