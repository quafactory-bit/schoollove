import { readFileSync, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkInstantPhotoBytes, remainingLabel, INSTANT_PHOTO_MAX_BYTES } from '@/lib/instantPhoto'
import { BGM_TRACKS, nextTrackIndex } from '@/lib/bgmTracks'
import { MOOD } from '@/lib/moodPhotos'

const root = process.cwd()
const migration = readFileSync(join(root, 'supabase/migrations/20261204090000_p2_v4_instant_photos.sql'), 'utf8')
const webp = (extra = '') => new Uint8Array([...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBPVP8 '), ...Buffer.from(extra), 1, 2, 3])
const jpeg = (extra = '') => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...Buffer.from(extra), 0xff, 0xd9])

describe('v4 — instant photo bytes', () => {
  it('accepts canvas WebP/JPEG and rejects EXIF, other types and oversize files', () => {
    expect(checkInstantPhotoBytes(webp())).toEqual({ ok: true, kind: 'webp' })
    expect(checkInstantPhotoBytes(jpeg())).toEqual({ ok: true, kind: 'jpg' })
    expect(checkInstantPhotoBytes(jpeg('Exif\u0000\u0000MM'))).toEqual({ ok: false, reason: 'exif' })
    expect(checkInstantPhotoBytes(webp('EXIF'))).toEqual({ ok: false, reason: 'exif' })
    expect(checkInstantPhotoBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]))).toEqual({ ok: false, reason: 'type' })
    expect(checkInstantPhotoBytes(new Uint8Array(INSTANT_PHOTO_MAX_BYTES + 1))).toEqual({ ok: false, reason: 'size' })
  })
  it('shows remaining time as D-n or hours', () => {
    const now = new Date('2026-12-04T00:00:00Z')
    expect(remainingLabel('2026-12-10T12:00:00Z', now)).toBe('D-6 자동 삭제')
    expect(remainingLabel('2026-12-04T18:30:00Z', now)).toBe('18시간 뒤 사라짐')
    expect(remainingLabel('2026-12-04T00:30:00Z', now)).toBe('곧 사라짐')
    expect(remainingLabel('2026-12-03T00:00:00Z', now)).toBe('사라짐')
  })
})

describe('v4 — instant photo migration', () => {
  it('keeps the bucket private with no client policies and the table RLS-forced', () => {
    expect(migration).toContain("VALUES ('instant-photos', 'instant-photos', false,")
    expect(migration).not.toMatch(/CREATE POLICY/i)
    expect(migration).toContain('ALTER TABLE public.part2_instant_photos FORCE ROW LEVEL SECURITY;')
    expect(migration).toContain('REVOKE ALL ON public.part2_instant_photos FROM PUBLIC,anon,authenticated,service_role;')
  })
  it('lists only unexpired, unhidden photos to same-school roster members, one photo per member', () => {
    expect(migration).toContain('owner_user_id uuid NOT NULL UNIQUE')
    expect(migration).toContain('WHERE photo.expires_at > now() AND photo.hidden_at IS NULL')
    expect(migration).toContain("IF requested_hours NOT IN (24, 168)")
    expect(migration).toContain('private.part2_on_school_roster(viewer_user_id, target_school_id)')
  })
  it('every function is service-role only', () => {
    expect(migration).not.toMatch(/TO (anon|authenticated)/)
  })
})

describe('v4 — BGM and mood photos', () => {
  it('only ships tracks whose uploaders state free use, with credit and link', () => {
    expect(BGM_TRACKS.map((track) => track.id)).toEqual(['aeSu_fF_JiM', 'pLjgc4udm5k'])
    for (const track of BGM_TRACKS) { expect(track.credit).toBeTruthy(); expect(track.link).toMatch(/^https:\/\//) }
    expect(nextTrackIndex(1)).toBe(0)
  })
  it('player loads only on tap, via youtube-nocookie, and shows the player + credit while playing', () => {
    const source = readFileSync(join(root, 'components/modern/BgmCapsule.tsx'), 'utf8')
    expect(source).toContain("host: 'https://www.youtube-nocookie.com'")
    expect(source).toContain("height: '200'")
    expect(source).toContain('{track.credit}')
    expect(source).not.toMatch(/useEffect\([^)]*loadYouTubeApi/)
  })
  it('mood photos exist as small WebP files and are labelled as AI images', () => {
    for (const photo of Object.values(MOOD)) {
      const file = join(root, 'public', photo.src)
      expect(existsSync(file)).toBe(true)
      expect(statSync(file).size).toBeLessThan(200 * 1024)
    }
    expect(readFileSync(join(root, 'components/modern/MoodHero.tsx'), 'utf8')).toContain('AI 생성 이미지')
  })
})

describe('v4 — brand and wording', () => {
  it('uses 스쿨러브 and never the banned words in app UI', () => {
    const files = ['components/BrandMark.tsx', 'components/TabBar.tsx', 'app/layout.tsx', 'app/page.tsx', 'components/SearchBar.tsx']
    const text = files.map((file) => readFileSync(join(root, file), 'utf8')).join('\n')
    expect(text).toContain("BRAND_NAME = '스쿨러브'")
    expect(text).toContain("label: '종례 알림'")
    expect(text).toContain("label: '우리 반'")
    expect(text).toContain('로그인 없이 우리 학교 등교하기')
    expect(text).not.toMatch(/싸이월드|아이러브스쿨|미니홈피|도토리|일촌|기수/)
  })
})

describe('v4 — instant photo caption', () => {
  it('accepts an optional 30-character caption without contacts', async () => {
    const { checkInstantPhotoCaption } = await import('@/lib/instantPhoto')
    expect(checkInstantPhotoCaption('')).toEqual({ ok: true, value: '' })
    expect(checkInstantPhotoCaption('  오늘   하늘 예쁘다 ')).toEqual({ ok: true, value: '오늘 하늘 예쁘다' })
    expect(checkInstantPhotoCaption('가'.repeat(31))).toEqual({ ok: false, reason: 'length' })
    expect(checkInstantPhotoCaption('인스타 @abc 놀러와')).toEqual({ ok: false, reason: 'contact' })
    expect(checkInstantPhotoCaption('010 1234')).toEqual({ ok: false, reason: 'contact' })
  })
  it('adds a nullable caption column with the same contact rule and keeps v1 functions', () => {
    const caption = readFileSync(join(root, 'supabase/migrations/20261204120000_p2_v4_instant_photo_caption.sql'), 'utf8')
    expect(caption).toContain('ALTER TABLE public.part2_instant_photos ADD COLUMN caption text')
    expect(caption).not.toMatch(/DROP\s+(TABLE|COLUMN|FUNCTION)/)
    expect(caption).not.toMatch(/TO (anon|authenticated)/)
  })
})

describe('v4 — instant photo upload order', () => {
  it('picks and shrinks first, then uploads only when 등록하기 is pressed (with cancel)', () => {
    const source = readFileSync(join(root, 'components/part2/InstantPhotos.tsx'), 'utf8')
    const pick = source.slice(source.indexOf('async function pick('), source.indexOf('function cancel('))
    expect(pick).toContain('compressInstantPhoto(file)')
    expect(pick).not.toContain("fetch('/api/part2/instant-photo'")
    expect(source).toContain("onClick={() => void register()} disabled={busy || Boolean(captionError)}")
    expect(source).toContain('>취소</button>')
    expect(source).toContain('이 사진으로 등록할까요?')
  })
})
