import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// 정보 다이어트(2026-12-04, 1화면 1목표): 홈 4블록, 우리 반 2탭 + /settings 분리, 가입·학교 페이지 군더더기 제거,
// 방명록 카드 흰 바탕 + 연회색 테두리, 반복 개인정보 안내는 1줄 캡션.
const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8')
const roster = read('components/roster/RosterView.tsx')
const tools = read('components/part2/MemberTools.tsx')
const client = read('app/account/AccountClient.tsx')
const settings = read('app/settings/page.tsx')
const middleware = read('middleware.ts')

describe('정보 다이어트 — 우리 반', () => {
  it('명단과 방명록·1컷을 2개 탭으로 나누고, 새 동문 띠·학교 추가 배너는 우리 반에서 뺀다', () => {
    expect(roster).toContain("['roster', '우리 반 명단'], ['guestbook', '방명록 · 1컷']")
    expect(roster).toContain('<GuestbookTab')
    expect(roster).not.toMatch(/NewMembersStrip|AddSchoolBanner|MemberTools /)
    expect(roster).toContain('새로 옴')
  })
  it('가정통신문은 버튼 1개 → 입력 창 하나로만 만들고, 링크 복사와 한 줄에 둔다', () => {
    expect(roster).toContain('>링크 복사</button>')
    expect(roster).toContain('>가정통신문 만들기</button>')
    expect(roster).not.toContain('찾는 친구에게 가정통신문 보내기')
    expect(roster).toContain('<SummonsDialog open={summonsOpen}')
    expect(tools).toContain('role="dialog" aria-modal="true"')
    expect(tools.match(/<SummonsCreator /g)?.length).toBe(1)
  })
  it('방명록 탭 순서는 오늘의 1컷 → 반 방명록 → 내 근황 수정(접힘)', () => {
    const tab = tools.slice(tools.indexOf('export function GuestbookTab'), tools.indexOf('export function SummonsDialog'))
    expect(tab.indexOf('<InstantPhotos')).toBeLessThan(tab.indexOf('<YearChalkboard'))
    expect(tab.indexOf('<YearChalkboard')).toBeLessThan(tab.indexOf('<StatusTagsEditor'))
    expect(tools).toContain('<details aria-labelledby="status-tags"')
    expect(tools).toContain('>내 근황 수정</h2>')
  })
  it('방명록 카드는 검정 대신 흰 바탕 + 연회색 테두리', () => {
    expect(tools).not.toContain('bg-sl-ink px-4 py-4 text-white')
    expect(read('components/part2/Chalkboard.tsx')).toContain('rounded-2xl border border-sl-line bg-white px-4 py-4 text-sl-ink')
  })
})

describe('정보 다이어트 — /settings 분리', () => {
  it('톱니바퀴는 /settings로 가고, /account는 우리 반만 그린다', () => {
    expect(roster).toContain('<Link href="/settings" aria-label="설정"')
    expect(client).toContain("if(view==='roster'&&rosterFirst) return")
    expect(client).toContain('<AddSchoolBanner />')
  })
  it('/settings는 /account와 같은 서버 세션 검증을 거치고 검색엔진에 노출하지 않는다', () => {
    expect(settings).toContain("if (!auth) redirect('/login?next=/settings')")
    expect(settings).toContain('view="settings"')
    expect(settings).toContain('robots: { index: false, follow: false, nocache: true, noarchive: true }')
    expect(settings).not.toContain('getSchoolRoster')
    expect(middleware).toContain("|| pathname === '/settings'")
    expect(middleware).toContain("'/settings',")
  })
})
