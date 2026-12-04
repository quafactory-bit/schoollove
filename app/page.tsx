import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { getPublicAccountLaunchState, recordPublicAccountActivity } from '@/lib/publicAccountLaunch'
import { getAuthenticatedServerContext } from '@/lib/user-auth'
import SearchBar from '@/components/SearchBar'
import BrandMark from '@/components/BrandMark'
import { getHomeLive } from '@/lib/part2Public'
import MoodHero from '@/components/modern/MoodHero'
import BgmCapsule from '@/components/modern/BgmCapsule'
import { LiveTicker, MiniChalkboards, SchoolChips } from '@/components/part2/HomeLive'

export const dynamic = 'force-dynamic'

// 홈 검색창 타이핑 예시: 실제 활동한 학교를 먼저 쓰고, 없으면 실제 존재하는 학교 이름으로 채운다.
const PLACEHOLDER_FALLBACK = ['서울서초초등학교', '인천부평중학교', '서울과학고등학교']

const HOME_TITLE = '그때 그 친구, 지금 뭐 하는지 궁금하지 않아요?'
const HOME_DESCRIPTION = '학교와 졸업연도로 우리 반 동창을 찾고, 서로 수락하면 인스타그램 주소를 교환해요.'

export const metadata: Metadata = {
  title: { absolute: `스쿨러브 - ${HOME_TITLE}` },
  description: HOME_DESCRIPTION,
  openGraph: { title: HOME_TITLE, description: HOME_DESCRIPTION, url: '/', siteName: '스쿨러브', locale: 'ko_KR', type: 'website' },
  alternates: { canonical: '/' },
}

// v2-04: 홈은 로그아웃 전용. 로그인 상태면 /account(06번에서 우리 반)로 보낸다.
export default async function HomePage() {
  let signedIn = false
  try { signedIn = Boolean(await getAuthenticatedServerContext()) } catch { /* treat as signed out */ }
  if (signedIn) redirect('/account')

  const [launch, live] = await Promise.all([getPublicAccountLaunchState(), getHomeLive()])
  const placeholderSchools = Array.from(new Set([
    ...live.chips.map((chip) => chip.school_name),
    ...live.ticker.map((item) => item.school_name),
    ...PLACEHOLDER_FALLBACK,
  ])).slice(0, 6)
  await recordPublicAccountActivity('public_home_view', 'direct')
  return (
    <main className="mx-auto w-full max-w-content bg-white px-4 pb-6">
      <div className="flex h-12 items-center"><BrandMark /></div>
      {/* 정보 다이어트(2026-12-04, 1화면 1목표): 홈은 4블록만 둔다.
          ① 히어로(BGM 캡슐) + 검색 + 검정 버튼 + 학교 칩 ② LIVE 1줄 ③ 반 방명록 카드 2장 ④ 1줄 푸터(레이아웃 공통).
          운영자 공지·이용 흐름 바·100개 학교 게이지·TOP 학교·개인정보 카드는 화면에서만 내렸다(컴포넌트는 보존). */}
      <MoodHero mood="fieldSunset" priority topLeft={<BgmCapsule />}>
        <h1 id="home-title" className="break-keep text-[26px] font-black leading-[1.2] tracking-[-0.6px]">{HOME_TITLE}</h1>
        <p className="mt-1.5 break-keep text-[14px] leading-[1.5] text-white/85">{HOME_DESCRIPTION}</p>
      </MoodHero>
      <section aria-labelledby="home-title" className="pt-2">
        {/* 검색창 아래 검정 버튼 "로그인 없이 우리 학교 등교하기"(검색어를 그대로 /search 결과로 넘김) */}
        <SearchBar variant="home" className="mt-3" placeholderSchools={placeholderSchools} />
        <SchoolChips chips={live.chips} />
        {launch.state === 'open'
          ? <p className="mt-2.5 text-center text-[13px] text-sl-ink3">이미 시작했다면 <Link href="/account" className="schoollove-focus font-bold text-sl-ink2 underline">내 학교로 들어가기</Link></p>
          : <p role="status" className="mt-2.5 text-center text-[13px] text-sl-ink3">계정 시작은 현재 준비 중입니다. 학교 정보는 계속 둘러볼 수 있어요.</p>}
      </section>
      <LiveTicker items={live.ticker} />
      <MiniChalkboards posts={live.chalkboard} />
    </main>
  )
}
