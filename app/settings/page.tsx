import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getAuthenticatedServerContext } from '@/lib/user-auth'
import { getAccountState } from '@/lib/account'
import AccountClient from '@/app/account/AccountClient'
import { getPublicAccountLaunchState } from '@/lib/publicAccountLaunch'
import { getKstCalendarDate } from '@/lib/policy/adultEligibility'
import { hasBetaFeatureAccess } from '@/lib/beta'
import { getBetaOnboardingState } from '@/lib/betaOnboarding'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '설정',
  description: '학교 추가, 프로필, 알림, 로그아웃과 탈퇴를 관리합니다.',
  robots: { index: false, follow: false, nocache: true, noarchive: true },
}

// 정보 다이어트(2026-12-04): 우리 반(/account) 오른쪽 위 톱니바퀴로 들어오는 설정 전용 화면.
// /account와 같은 서버 검증·상태 조회를 거치고, 같은 AccountClient를 view="settings"로 그린다(명단 RPC는 부르지 않는다).
export default async function SettingsPage() {
  const auth = await getAuthenticatedServerContext()
  if (!auth) redirect('/login?next=/settings')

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
    return <main className="mx-auto max-w-2xl px-5 py-16"><h1 className="text-2xl font-bold text-gray-950">설정을 불러오지 못했습니다</h1><p className="mt-3 text-sm leading-6 text-gray-600">잠시 후 새로고침하거나 운영자 문의를 이용해 주세요. 안전을 위해 상태를 확인할 때까지 저장 기능을 제공하지 않습니다.</p></main>
  }
  // 가입이 끝나지 않았으면 /account와 똑같이 가입 화면으로 보낸다(탈퇴 진행 중이면 설정 화면 유지).
  const signupIncomplete = !state.adultEligible || !state.consentsComplete || !state.profile || state.memberships.length === 0
  if (launch.state === 'open' && !state.deletionStatus && signupIncomplete) redirect('/onboarding')
  return <AccountClient key={auth.user.id} view="settings" myName={state.profile?.display_name ?? null} selectionOwner={auth.user.id} state={state} launch={launch} controlledBetaAccess={controlledBetaAccess} peopleSearchBetaAccess={peopleSearchBetaAccess} instagramBetaAccess={instagramBetaAccess} betaOnboardingState={betaOnboardingState} currentYear={getKstCalendarDate().year} />
}
