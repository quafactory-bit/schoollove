import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const client = readFileSync('app/onboarding/OnboardingClient.tsx', 'utf8')
const account = readFileSync('app/account/page.tsx', 'utf8')
const accountClient = readFileSync('app/account/AccountClient.tsx', 'utf8')

describe('v2-05 single-screen signup contract', () => {
  it('collects everything on one screen and submits through the existing APIs only', () => {
    expect(client).toContain('buildSignupSteps(form, progress')
    expect(client).toContain('signupFormErrors(form, progress)')
    expect(client).toContain('등록하고 우리 반 보기')
    expect(client).toContain('우리 반에 보일 이름')
    expect(client).toContain('반 입력 (선택)')
    expect(client).not.toMatch(/supabase|rpc\(/)
  })

  it('shows the three checks, the collection notice and the 02 graduation-year range', () => {
    expect(client).toContain('만 19세 이상 본인이에요')
    expect(client).toContain('이름·졸업연도가 같은 학교 회원에게 보여요. 언제든 숨길 수 있어요.')
    expect(client).toContain('<CollectionNotice />')
    expect(client).toContain('graduationYearRange(school.school_type)')
    expect(client).toContain('graduationYearRangeNotice(school.school_type)')
  })

  it('Part 2 UX: does not ask for an Instagram ID at signup (asked later in settings or at the first exchange)', () => {
    expect(client).not.toContain('인스타 아이디 <span')
    expect(client).not.toContain('instagramHandle')
    expect(client).not.toContain('<CollectionNotice optional />')
  })

  it('Part 2 UX: keeps the three checks and adds one "모두 동의하기" above them, without the 2/3 step label', () => {
    expect(client).toContain('모두 동의하기')
    expect(client).toContain('만 19세 이상이며 이용약관·개인정보처리방침에 모두 동의합니다')
    expect(client).toContain("setChecks({ adult: event.target.checked, roster: event.target.checked, terms: event.target.checked })")
    expect(client).toContain("['adult',")
    expect(client).toContain("['roster',")
    expect(client).toContain("['terms',")
    expect(client).not.toContain('>2/3<')
  })

  it('Part 2 UX: folds a pre-chosen school and year into one line with a change button', () => {
    expect(client).toContain('{school.school_name} · {graduationYear}년 졸업')
    expect(client).toContain('변경</button>')
  })

  it('Part 2 UX: saves the pre-login chalkboard only after the optional consent box is ticked', () => {
    expect(client).toContain('const [shareChalkboard, setShareChalkboard] = useState(false)')
    expect(client).toContain('if (shareChalkboard && chalkboardMatches && chalkboard && school)')
    expect(client).toContain("'/api/part2/chalkboard-posts'")
    expect(client).toContain('consent: true')
  })

  it('keeps the date-of-birth adult check (not stored) and never auto-fills the Google name', () => {
    expect(client).toContain('type="date"')
    expect(client).toContain('저장하지 않아요')
    expect(client).not.toMatch(/user_metadata|full_name|given_name/)
  })

  it('sends unfinished public-account users from /account to /onboarding, but not during deletion', () => {
    expect(account).toContain("if (launch.state === 'open' && !state.deletionStatus && signupIncomplete) redirect('/onboarding')")
  })

  it('removes the welcome guide from the account screen (moved to v1)', () => {
    expect(accountClient).not.toContain('AccountWelcomeGuide')
    expect(existsSync('components/account/AccountWelcomeGuide.tsx')).toBe(false)
    expect(existsSync('components/v1/account/AccountWelcomeGuide.tsx')).toBe(true)
  })
})
