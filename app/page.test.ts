import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const SOURCE = readFileSync(join(__dirname, 'page.tsx'), 'utf8')
const FOOTER = readFileSync(join(__dirname, '../components/Footer.tsx'), 'utf8')

describe('PHASE 10A safe home', () => {
  it('프로필 기반 피드와 사람 등록 순위를 조회하지 않는다', () => {
    expect(SOURCE).not.toMatch(/getRecentRegisterActivity|getRecentTraceActivity|getCurrentSchoolRanking|HomeActivityFeed|CurrentSchoolRanking/)
  })

  it('초등·중등을 포함한 사람 등록 경쟁을 만들지 않고 제한된 명단 범위를 설명한다', () => {
    expect(SOURCE).not.toMatch(/현재 학교 순위|다음 성장 단계|내 이름 남기기|친구 등록|LEVEL UP/)
    // 정보 다이어트(2026-12-04): 홈의 개인정보 카드는 내리고, 모든 화면 공통 1줄 푸터로 압축했다.
    expect(SOURCE).not.toContain('개인 정보는 조심스럽게')
    expect(FOOTER).toContain("'1인 제작 · 인스타는 서로 수락할 때만 공개 · 만 19세 이상'")
    expect(FOOTER.match(/FOOTER_SUMMARY = '([^']*)'/)?.[1]).not.toContain('무광고')
  })

  it('v2-04: 로그아웃 전용 홈 — 게임·순위·성장 컴포넌트 없이, 로그인 상태면 /account로 보낸다', () => {
    expect(SOURCE).toContain("if (signedIn) redirect('/account')")
    expect(SOURCE).not.toMatch(/FantasyHero|GameHeader|SceneVideo|SceneImage|MyGrowthSchools|GrowthHowItWorks|WorldcupBanner|TodayGrowthStrip|getSchoolGrowth/)
    expect(SOURCE).toContain('<SearchBar variant="home"')
    // 정보 다이어트(2026-12-04): 홈은 히어로·검색 / LIVE / 방명록 카드 / 푸터 4블록만.
    expect(SOURCE).not.toMatch(/HowItWorksStrip|OpenSchoolsGauge|HomeAttendance|TopTrustBadge|<TrustBadge/)
    expect(SOURCE.indexOf('<SearchBar')).toBeLessThan(SOURCE.indexOf('<LiveTicker'))
    expect(SOURCE.indexOf('<LiveTicker')).toBeLessThan(SOURCE.indexOf('<MiniChalkboards'))
    expect(SOURCE).toContain("const HOME_TITLE = '그때 그 친구, 지금 뭐 하는지 궁금하지 않아요?'")
  })

  it('학교 검색과 삭제·비공개 문의 경로를 유지한다', () => {
    // Part 2 P1: 검색창 아래 중복 링크는 지우고, 검색창 제출이 /search로 이어진다.
    expect(SOURCE).not.toContain('학교 찾기 화면으로 가기')
    expect(readFileSync(join(__dirname, '../components/SearchBar.tsx'), 'utf8')).toContain('/search')
    expect(readFileSync(join(__dirname, '../components/SearchBar.tsx'), 'utf8')).toContain("'로그인 없이 우리 학교 등교하기'")
    expect(readFileSync(join(__dirname, '../components/SchoolSearchResults.tsx'), 'utf8')).toContain('<SearchBar')
    expect(readFileSync(join(__dirname, '../components/SearchBar.tsx'), 'utf8')).toContain('type="submit"')
    expect(FOOTER).toContain('href="/contact"')
  })

  it('open 상태는 Google-only 계정 시작 권위와 고정 login 경로만 안내한다', () => {
    expect(SOURCE).toContain("launch.state === 'open'")
    expect(SOURCE).toContain('href="/account"')
    expect(SOURCE).toContain('내 학교로 들어가기')
    expect(SOURCE).not.toMatch(/이메일 인증|Email OTP|6자리/)
    expect(SOURCE).not.toContain('/login?next=/onboarding')
  })
})
