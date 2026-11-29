import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { getPublicAccountLaunchState, recordPublicAccountActivity } from '@/lib/publicAccountLaunch'
import { getAuthenticatedServerContext } from '@/lib/user-auth'
import SearchBar from '@/components/SearchBar'
import BrandMark from '@/components/BrandMark'
import HowItWorksStrip from '@/components/HowItWorksStrip'
import HomeAttendance from '@/components/part2/HomeAttendance'
import TrustBadge, { TopTrustBadge } from '@/components/part2/TrustBadge'
import { getHomeAttendance, getHomeLive } from '@/lib/part2Public'
import { LiveTicker, MiniChalkboards, OpenSchoolsGauge, SchoolChips } from '@/components/part2/HomeLive'

export const dynamic = 'force-dynamic'

// 홈 검색창 타이핑 예시: 실제 활동한 학교를 먼저 쓰고, 없으면 실제 존재하는 학교 이름으로 채운다.
const PLACEHOLDER_FALLBACK = ['서울서초초등학교', '인천부평중학교', '서울과학고등학교']

const HOME_TITLE = '그때 그 친구, 지금 뭐 하는지 궁금하지 않아요?'
const HOME_DESCRIPTION = '학교와 졸업연도로 같은 기수 출석부를 보고, 서로 수락하면 인스타그램 주소를 교환해요.'

export const metadata: Metadata = {
  title: { absolute: `출석부 - ${HOME_TITLE}` },
  description: HOME_DESCRIPTION,
  openGraph: { title: HOME_TITLE, description: HOME_DESCRIPTION, url: '/', siteName: '출석부', locale: 'ko_KR', type: 'website' },
  alternates: { canonical: '/' },
}

// v2-04: 홈은 로그아웃 전용. 로그인 상태면 /account(06번에서 출석부)로 보낸다.
export default async function HomePage() {
  let signedIn = false
  try { signedIn = Boolean(await getAuthenticatedServerContext()) } catch { /* treat as signed out */ }
  if (signedIn) redirect('/account')

  const [launch, attendance, live] = await Promise.all([getPublicAccountLaunchState(), getHomeAttendance(), getHomeLive()])
  const placeholderSchools = Array.from(new Set([
    ...live.chips.map((chip) => chip.school_name),
    ...live.ticker.map((item) => item.school_name),
    ...PLACEHOLDER_FALLBACK,
  ])).slice(0, 6)
  await recordPublicAccountActivity('public_home_view', 'direct')
  return (
    <main className="mx-auto w-full max-w-content bg-white px-4 pb-6">
      <div className="flex h-12 items-center"><BrandMark /></div>
      <TopTrustBadge />
      <section aria-labelledby="home-title" className="pt-4">
        <h1 id="home-title" className="break-keep text-[28px] font-black leading-[1.2] tracking-[-0.6px] text-sl-ink">{HOME_TITLE}</h1>
        <p className="mt-2 break-keep text-[15px] leading-[1.5] text-sl-ink2">{HOME_DESCRIPTION}</p>
        <LiveTicker items={live.ticker} />
        {/* 검색창 아래 초록 버튼이 "내 학교 찾기"(검색어를 그대로 /search 결과로 넘김) */}
        <SearchBar variant="home" className="mt-4" placeholderSchools={placeholderSchools} />
        <SchoolChips chips={live.chips} />
        <HowItWorksStrip />
        {launch.state === 'open'
          ? <p className="mt-3 text-center text-sm text-sl-ink2">이미 시작했다면 <Link href="/account" className="schoollove-focus font-bold text-sl-brand-text underline">내 학교로 들어가기</Link></p>
          : <p role="status" className="mt-3 text-center text-sm text-sl-ink2">계정 시작은 현재 준비 중입니다. 학교 정보는 계속 둘러볼 수 있어요.</p>}
      </section>
      <OpenSchoolsGauge count={live.open_schools} />
      <MiniChalkboards posts={live.chalkboard} />
      <HomeAttendance data={attendance} />
      <TrustBadge className="mt-6" />
      <section aria-labelledby="home-privacy" className="mt-8 rounded-2xl bg-sl-bg2 px-4 py-4">
        <h2 id="home-privacy" className="text-[15px] font-extrabold text-sl-ink">개인 정보는 조심스럽게</h2>
        <p className="mt-1.5 text-[13px] leading-[1.6] text-sl-ink2">전체 이름은 같은 학교에 등록하고 명단 표시를 켠 성인 회원끼리만 확인해요. 로그인 전에는 가린 이름(김O수)만 보여요. 인스타그램 주소는 서로 수락할 때만 보여요. 만 19세 이상.</p>
        <p className="mt-3 flex flex-wrap gap-x-4 text-[13px] font-semibold text-sl-ink2">
          <Link className="schoollove-focus inline-flex min-h-11 items-center underline" href="/privacy">개인정보처리방침</Link>
          <Link className="schoollove-focus inline-flex min-h-11 items-center underline" href="/terms">이용약관</Link>
          <Link className="schoollove-focus inline-flex min-h-11 items-center underline" href="/contact">문의 및 삭제 요청</Link>
        </p>
      </section>
    </main>
  )
}
