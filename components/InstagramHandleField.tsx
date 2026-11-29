'use client'

import { extractInstagramHandle, instagramProfileUrl, isInstagramHandle } from '@/lib/policy/instagramHandle'

// Part 2 UX: one Instagram ID input used in settings and on the connection screen.
// Pasting "@id" or a full instagram.com link keeps only the ID, and a check link opens the profile in a new tab.
export default function InstagramHandleField({ id, value, onChange, disabled = false, className = '' }: {
  id: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  className?: string
}) {
  const valid = isInstagramHandle(value)
  return (
    <div className={className}>
      <span className="flex min-h-12 w-full items-center rounded-xl border border-gray-300 bg-white px-3.5">
        <span aria-hidden="true" className="mr-1 text-[16px] font-bold text-gray-400">@</span>
        <input id={id} value={value} disabled={disabled} maxLength={200} autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode="email"
          placeholder="instagram_id" onChange={(event) => onChange(extractInstagramHandle(event.target.value))}
          className="schoollove-focus min-h-11 w-full bg-transparent text-[16px] font-semibold text-gray-900 outline-none disabled:text-gray-400" />
      </span>
      {value ? valid
        ? <a href={instagramProfileUrl(value)} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-flex min-h-9 items-center text-[13px] font-bold text-sl-brand-text underline">내 인스타 잘 열리는지 확인 ↗</a>
        : <p className="mt-1.5 text-[12.5px] font-semibold text-red-700">영문·숫자·마침표·밑줄 30자 이내로 적어 주세요.</p>
        : null}
    </div>
  )
}
