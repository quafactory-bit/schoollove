import Image from 'next/image'
import type { ReactNode } from 'react'
import { MOOD, type MoodKey } from '@/lib/moodPhotos'

// v4 개편: 화면 상단 50% 실사 사진 카드(둥근 모서리 26px). 사진은 AI 생성 이미지라 오른쪽 아래에 작게 표기한다.
// children은 사진 위에 겹치는 요소(제목·BGM 캡슐 등). 아래쪽은 어둡게 깔아 흰 글자가 읽히게 한다.
export default function MoodHero({ mood, children, ratio = '4 / 5', priority = false, className = '', topLeft }: {
  mood: MoodKey
  children?: ReactNode
  ratio?: string
  priority?: boolean
  className?: string
  topLeft?: ReactNode
}) {
  const photo = MOOD[mood]
  return (
    // The capsule sits outside the clipped photo box so its expanded player is never cut off or covered.
    <div className={`relative ${className}`}>
      <div className="relative overflow-hidden rounded-[26px] bg-sl-bg2" style={{ aspectRatio: ratio, maxHeight: '56vh', width: '100%' }}>
        <Image src={photo.src} alt={photo.alt} fill priority={priority} sizes="(max-width: 600px) 100vw, 600px" className="object-cover" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/65" />
        {children ? <div className="absolute inset-x-0 bottom-0 z-10 p-4 text-white">{children}</div> : null}
        <span className="absolute bottom-2 right-3 z-10 text-[10px] font-medium text-white/60">AI 생성 이미지</span>
      </div>
      {topLeft ? <div className="absolute left-3 top-3 z-30">{topLeft}</div> : null}
    </div>
  )
}

/** Small square photo thumbnail for list rows (search results etc.). */
export function MoodThumb({ mood, size = 52 }: { mood: MoodKey; size?: number }) {
  const photo = MOOD[mood]
  return (
    <span className="relative inline-block shrink-0 overflow-hidden rounded-[12px] bg-sl-bg2" style={{ width: size, height: size }}>
      <Image src={photo.src} alt="" fill sizes={`${size}px`} className="object-cover" />
    </span>
  )
}
