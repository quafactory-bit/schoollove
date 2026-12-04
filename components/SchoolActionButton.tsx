'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { saveSchoolIntent, saveSchoolYearHint } from '@/lib/policy/schoolJourney'

export type SchoolActionMode = 'start' | 'register' | 'roster'

// v2-04: 학교·연도 페이지의 주 버튼. 로그아웃 → Google로 시작, 로그인·미등록 → 등록, 등록됨 → 우리 반.
// 학교 선택은 기존 학교 intent(sessionStorage)로 넘겨 로그인·계정 화면이 이어받게 한다.
export default function SchoolActionButton({ mode, slug, year }: { mode: SchoolActionMode; slug: string; year?: number }) {
  const router = useRouter()
  const [unavailable, setUnavailable] = useState(false)
  if (mode === 'roster') return <Link href="/account" className="btn-primary schoollove-focus mt-3.5 w-full">우리 반 보기</Link>

  const href = mode === 'start' ? `/login?next=${encodeURIComponent(`/school/${slug}`)}` : '/account'
  return (
    <div className="mt-3.5">
      <button
        type="button"
        className={mode === 'start' ? 'schoollove-dark-action schoollove-focus inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl bg-sl-ink px-4 text-[16px] font-extrabold text-white' : 'btn-primary schoollove-focus w-full'}
        onClick={() => {
          if (!saveSchoolIntent(slug)) setUnavailable(true)
          else if (year) saveSchoolYearHint(slug, year)
          router.push(href)
        }}
      >
        {mode === 'start' ? <><GoogleBadge />Google로 등교하기</> : '이 학교 등록하기'}
      </button>
      {unavailable ? <p role="status" className="mt-2 text-xs leading-5 text-sl-ink2">이 탭에 학교 선택을 보관할 수 없어요. 로그인 뒤 학교를 직접 검색해 주세요.</p> : null}
    </div>
  )
}

function GoogleBadge() {
  // SVG fill: the dark-button rule forces span text to white, which hid a text "G".
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="11" fill="#ffffff" /><text x="11" y="15.5" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="13" fontWeight="900" fill="#4285f4">G</text></svg>
}
