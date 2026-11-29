'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { HomeLive } from '@/lib/part2Public'
import { shortSchoolName } from '@/lib/schoolName'

type TickerItem = HomeLive['ticker'][number]

const TICKER_INTERVAL_MS = 3500
export const OPEN_SCHOOLS_GOAL = 100

export function tickerText(item: TickerItem): string {
  const where = `${shortSchoolName(item.school_name)} ${item.graduation_year}년`
  switch (item.kind) {
    case 'checked_in': return `${where} 졸업 동창이 출석했어요`
    case 'roster_viewed': return `${where} 출석부를 누군가 둘러봤어요`
    case 'chalkboard_written': return `${where} 칠판에 찾는 친구 초성이 적혔어요`
    case 'summons_created': return `${where} 지명 소환장이 만들어졌어요`
  }
}

export function tickerTime(item: TickerItem): string {
  return item.time === 'just_now' ? '방금' : '오늘'
}

function yearHref(slug: string, year: number) {
  return `/school/${encodeURIComponent(slug)}/${year}`
}

/** One-line LIVE ticker: real anonymous events only (school·graduation year, no names), slides every 3.5s. */
export function LiveTicker({ items }: { items: TickerItem[] }) {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (items.length < 2) return
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % items.length), TICKER_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [items.length])
  if (items.length === 0) return null
  const item = items[index % items.length]
  return (
    <div className="mt-4 flex h-10 items-center gap-2 overflow-hidden rounded-full bg-[#f0fdf4] px-3.5" aria-label="실시간 활동">
      <span className="inline-flex shrink-0 items-center gap-1.5 text-[11.5px] font-black tracking-[0.5px] text-[#15803d]"><span aria-hidden="true" className="sl-live-dot" />LIVE</span>
      <div className="relative h-full min-w-0 flex-1 overflow-hidden" aria-live="off">
        <Link key={`${index}-${item.slug}-${item.kind}`} href={yearHref(item.slug, item.graduation_year)}
          className="sl-ticker-line schoollove-focus flex h-full items-center gap-1.5 text-[13.5px] font-bold text-sl-ink">
          <span className="min-w-0 truncate">{tickerText(item)}</span>
          <span className="shrink-0 text-[12px] font-semibold text-sl-ink3">· {tickerTime(item)}</span>
        </Link>
      </div>
    </div>
  )
}

/** Recently active schools as gently flowing chips (pauses on hover/focus, static with reduced motion). */
export function SchoolChips({ chips }: { chips: HomeLive['chips'] }) {
  if (chips.length === 0) return null
  const list = chips.length >= 3 ? [...chips, ...chips] : chips
  return (
    <div className="sl-chip-flow mt-3 overflow-x-auto" aria-label="지금 둘러보는 학교">
      <ul className={`flex w-max gap-2 ${chips.length >= 3 ? 'sl-chip-track' : ''}`}>
        {list.map((chip, index) => (
          <li key={`${chip.slug}-${index}`} aria-hidden={index >= chips.length ? true : undefined}>
            <Link href={`/school/${encodeURIComponent(chip.slug)}`} tabIndex={index >= chips.length ? -1 : undefined}
              className="schoollove-focus inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-sl-line bg-white px-3 text-[13px] font-bold text-sl-ink2">
              {shortSchoolName(chip.school_name)}
              {chip.has_roster ? null : <span className="rounded-full bg-[#fff7ed] px-1.5 py-0.5 text-[11px] font-black text-[#c2410c]">1대 반장 모집 중</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** "전국 100개 학교 출석부 열기" gauge — real count of schools with at least one checked-in member. */
export function OpenSchoolsGauge({ count }: { count: number }) {
  if (count < 1) return null
  const shown = Math.min(count, OPEN_SCHOOLS_GOAL)
  return (
    <section aria-labelledby="open-schools" className="mt-6 rounded-2xl border border-[#16a34a]/25 bg-[#fcfaf5] px-4 py-4">
      <h2 id="open-schools" className="break-keep text-[15px] font-black text-[#14532d]">전국 {OPEN_SCHOOLS_GOAL}개 학교 출석부 열기 도전 중</h2>
      <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-[#dcfce7]" role="progressbar" aria-valuemin={0} aria-valuemax={OPEN_SCHOOLS_GOAL} aria-valuenow={shown} aria-label="출석부가 열린 학교 수">
        <div className="h-full rounded-full bg-[#16a34a]" style={{ width: `${Math.max(2, (shown / OPEN_SCHOOLS_GOAL) * 100)}%` }} />
      </div>
      <p className="mt-1.5 text-[13px] font-bold text-[#14532d]">현재 <b className="text-[#d97706]">{count}</b> / {OPEN_SCHOOLS_GOAL}개 학교 오픈</p>
    </section>
  )
}

/** Up to 3 chalkboard posts that members chose to save at signup. Hidden when there are none. */
export function MiniChalkboards({ posts }: { posts: HomeLive['chalkboard'] }) {
  if (posts.length === 0) return null
  return (
    <section aria-labelledby="mini-chalkboards" className="mt-6">
      <h2 id="mini-chalkboards" className="text-[15px] font-extrabold text-sl-ink">전국 칠판에 남긴 한마디</h2>
      <ul className="mt-2.5 grid gap-2.5">
        {posts.map((post, index) => (
          <li key={`${post.slug}-${post.graduation_year}-${index}`}>
            <Link href={yearHref(post.slug, post.graduation_year)}
              className="schoollove-focus block rounded-xl border-4 border-[#8b5e34] bg-[#14532d] px-3.5 py-3 text-[#fcfaf5]">
              <span className="block text-[12px] font-bold text-[#fcfaf5]/75">{shortSchoolName(post.school_name)} · {post.graduation_year}년 졸업</span>
              <span className="sl-chalk-text mt-1 block text-[20px] font-bold leading-[1.3]">{post.initials} 찾아요{post.note ? <span className="font-normal"> — ‘{post.note}’</span> : null}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
