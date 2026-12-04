'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { HomeLive } from '@/lib/part2Public'
import { shortSchoolName } from '@/lib/schoolName'
import Image from 'next/image'
import { MOOD } from '@/lib/moodPhotos'

type TickerItem = HomeLive['ticker'][number]

const TICKER_INTERVAL_MS = 3500
export const OPEN_SCHOOLS_GOAL = 100

export function tickerText(item: TickerItem): string {
  const where = `${shortSchoolName(item.school_name)} ${item.graduation_year}년`
  switch (item.kind) {
    case 'checked_in': return `${where} 졸업 동창이 등교했어요`
    case 'roster_viewed': return `${where} 우리 반을 누군가 둘러봤어요`
    case 'chalkboard_written': return `${where} 방명록에 찾는 친구 초성이 적혔어요`
    case 'summons_created': return `${where} 가정통신문이 만들어졌어요`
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
    <div className="mt-4 flex h-10 items-center gap-2 overflow-hidden rounded-full bg-sl-bg2 px-3.5" aria-label="실시간 활동">
      <span className="inline-flex shrink-0 items-center gap-1.5 text-[11.5px] font-black tracking-[0.5px] text-sl-ink"><span aria-hidden="true" className="sl-live-dot" />LIVE</span>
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
              {chip.has_roster ? null : <span className="rounded-full bg-sl-bg2 px-1.5 py-0.5 text-[11px] font-black text-[#ff3040]">1대 반장 모집 중</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** "전국 100개 학교 등교" gauge — real count of schools with at least one checked-in member. */
export function OpenSchoolsGauge({ count }: { count: number }) {
  if (count < 1) return null
  const shown = Math.min(count, OPEN_SCHOOLS_GOAL)
  return (
    <section aria-labelledby="open-schools" className="mt-6 rounded-2xl border border-sl-line bg-white px-4 py-4">
      <h2 id="open-schools" className="break-keep text-[15px] font-black text-sl-ink">전국 {OPEN_SCHOOLS_GOAL}개 학교 등교 도전 중</h2>
      <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-sl-line" role="progressbar" aria-valuemin={0} aria-valuemax={OPEN_SCHOOLS_GOAL} aria-valuenow={shown} aria-label="우리 반이 열린 학교 수">
        <div className="h-full rounded-full bg-sl-ink" style={{ width: `${Math.max(2, (shown / OPEN_SCHOOLS_GOAL) * 100)}%` }} />
      </div>
      <p className="mt-1.5 text-[13px] font-bold text-sl-ink">현재 <b className="text-sl-ink">{count}</b> / {OPEN_SCHOOLS_GOAL}개 학교 오픈</p>
    </section>
  )
}

const CARD_PHOTOS = [MOOD.hallway, MOOD.rooftop] as const

/** v4: 반 방명록 카드 2장(5:5 실사 배경). 가입 때 본인이 공개에 동의한 글만, 0건이면 숨김. */
export function MiniChalkboards({ posts }: { posts: HomeLive['chalkboard'] }) {
  if (posts.length === 0) return null
  return (
    <section aria-labelledby="mini-chalkboards" className="mt-5">
      <h2 id="mini-chalkboards" className="text-[15px] font-extrabold text-sl-ink">반 방명록 · 짝꿍 한마디</h2>
      <ul className="mt-2.5 grid grid-cols-2 gap-2.5">
        {posts.slice(0, 2).map((post, index) => (
          <li key={`${post.slug}-${post.graduation_year}-${index}`}>
            <Link href={yearHref(post.slug, post.graduation_year)}
              className="schoollove-focus relative block aspect-[4/5] overflow-hidden rounded-[20px] bg-sl-bg2 text-white">
              <Image src={CARD_PHOTOS[index % CARD_PHOTOS.length].src} alt="" fill sizes="(max-width: 600px) 50vw, 300px" className="object-cover" />
              <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-transparent via-black/10 to-black/70" />
              <span className="absolute inset-x-0 bottom-0 p-3">
                <span className="block text-[11.5px] font-semibold text-white/75">{shortSchoolName(post.school_name)} · {post.graduation_year}년 졸업</span>
                <span className="mt-0.5 block break-keep text-[16px] font-extrabold leading-[1.3]">{post.initials} 찾아요</span>
                {post.note ? <span className="mt-0.5 block break-keep text-[12.5px] leading-[1.4] text-white/85">‘{post.note}’</span> : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
