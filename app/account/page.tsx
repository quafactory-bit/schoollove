import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getAuthenticatedServerContext } from '@/lib/user-auth'
import { getAccountState } from '@/lib/account'
import AccountClient from './AccountClient'
import { getPublicAccountLaunchState } from '@/lib/publicAccountLaunch'
import { getKstCalendarDate } from '@/lib/policy/adultEligibility'
import { hasBetaFeatureAccess } from '@/lib/beta'
import { getBetaOnboardingState } from '@/lib/betaOnboarding'
import { getSchoolRoster } from '@/lib/schoolRoster'
import { getConnections } from '@/lib/connections'
import { connectedRosterKeys, rosterEntryKey } from '@/lib/policy/roster'
import type { RosterSchool } from '@/components/roster/RosterView'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '내 계정',
  description: '성인 본인 인증과 기본 비공개 프로필을 관리합니다.',
  robots: { index: false, follow: false, nocache: true, noarchive: true },
}

export default async function AccountPage() {
  const auth = await getAuthenticatedServerContext()
  if (!auth) redirect('/login?next=/account')

  let state:Awaited<ReturnType<typeof getAccountState>>
  let launch:Awaited<ReturnType<typeof getPublicAccountLaunchState>>
  let controlledBetaAccess:boolean
  let instagramBetaAccess:boolean
  let peopleSearchBetaAccess:boolean
  let betaOnboardingState:Awaited<ReturnType<typeof getBetaOnboardingState>>
  try {
    ;[state,launch,controlledBetaAccess,instagramBetaAccess,betaOnboardingState,peopleSearchBetaAccess]=await Promise.all([
      getAccountState(auth.client,auth.user.id),
      getPublicAccountLaunchState(auth.client),
      hasBetaFeatureAccess(auth.client,auth.user.id,'private_profile'),
      hasBetaFeatureAccess(auth.client,auth.user.id,'instagram_permission'),
      getBetaOnboardingState(auth.user.id),
      hasBetaFeatureAccess(auth.client,auth.user.id,'people_search'),
    ])
  } catch {
    return <main className="mx-auto max-w-2xl px-5 py-16"><h1 className="text-2xl font-bold text-gray-950">내 계정 상태를 불러오지 못했습니다</h1><p className="mt-3 text-sm leading-6 text-gray-600">잠시 후 새로고침하거나 운영자 문의를 이용해 주세요. 안전을 위해 상태를 확인할 때까지 저장 기능을 제공하지 않습니다.</p></main>
  }
  // v2-05: 공개 계정이 열려 있고 가입이 끝나지 않았으면 가입 한 화면으로 보낸다(탈퇴 진행 중이면 계정 화면 유지).
  const signupIncomplete = !state.adultEligible || !state.consentsComplete || !state.profile || state.memberships.length === 0
  if (launch.state === 'open' && !state.deletionStatus && signupIncomplete) redirect('/onboarding')
  // v2-06: 로그인 후 첫 화면은 내 출석부. 등록한 학교마다 기존 명단 RPC를 그대로 부른다(최대 3곳).
  // Part 2 UX: 이미 서로 수락한 친구는 출석부에서 "연결됨 · 인스타 보기"로 보여 준다(실패하면 기존처럼 요청 버튼).
  const connections = await getConnections(auth.user.id).catch(() => null) ?? []
  const myName = state.profile?.display_name ?? null
  const rosters: RosterSchool[] = await Promise.all(state.memberships.filter(membership => membership.school).map(async membership => {
    const result = membership.roster_visible ? await getSchoolRoster(auth.client, membership.school_id) : { status: 'ok' as const, entries: [] }
    const meKey = myName ? rosterEntryKey({ display_name: myName, graduation_year: membership.graduation_year }) : null
    return {
      connected: connectedRosterKeys(result.entries, connections, meKey),
      membershipId: membership.id, schoolId: membership.school_id, schoolName: membership.school!.school_name,
      slug: membership.school!.slug || null, graduationYear: membership.graduation_year,
      rosterVisible: membership.roster_visible, status: result.status, entries: result.entries,
    }
  }))
  return <AccountClient key={auth.user.id} rosters={rosters} myName={state.profile?.display_name ?? null} selectionOwner={auth.user.id} state={state} launch={launch} controlledBetaAccess={controlledBetaAccess} peopleSearchBetaAccess={peopleSearchBetaAccess} instagramBetaAccess={instagramBetaAccess} betaOnboardingState={betaOnboardingState} currentYear={getKstCalendarDate().year} />
}
