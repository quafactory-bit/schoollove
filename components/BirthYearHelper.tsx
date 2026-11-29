'use client'

import { useState } from 'react'
import type { SchoolType } from '@/types/school'
import { BIRTH_YEAR_NOTE, birthYearOptions, graduationYearFromBirthYear, supportsBirthYearHelper } from '@/lib/policy/birthYear'

// Part 2 UX: 졸업연도 선택 옆 보조 토글. 출생연도를 고르면 초·중·고 기준 졸업연도를 대신 골라 준다.
// 출생연도는 계산에만 쓰고 저장하거나 보내지 않는다.
export default function BirthYearHelper({ schoolType, minYear, maxYear, onPick }: {
  schoolType: SchoolType | null | undefined
  minYear: number
  maxYear: number
  onPick: (graduationYear: number) => void
}) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  if (!supportsBirthYearHelper(schoolType)) return null
  return (
    <div className="mt-1.5">
      <button type="button" aria-expanded={open} onClick={() => { setOpen((value) => !value); setMessage('') }}
        className="schoollove-focus min-h-9 text-[13px] font-bold text-sl-brand-text underline">출생연도로 자동 계산</button>
      {open ? <div className="mt-1 rounded-xl bg-sl-bg2 px-3 py-2.5">
        <label className="block text-[12.5px] font-semibold text-sl-ink2">출생연도
          <select defaultValue="" onChange={(event) => {
            const graduation = graduationYearFromBirthYear(schoolType, Number(event.target.value))
            if (graduation === null) return
            if (graduation < minYear || graduation > maxYear) { setMessage('이 학교에서 고를 수 없는 졸업연도예요. 직접 골라 주세요.'); return }
            onPick(graduation)
            setMessage(`${event.target.value}년생 → ${graduation}년 졸업으로 골랐어요. ${BIRTH_YEAR_NOTE}`)
          }} className="schoollove-focus mt-1 block min-h-11 w-full rounded-lg bg-white px-2.5 text-[16px] font-bold text-sl-ink">
            <option value="" disabled>출생연도 선택</option>
            {birthYearOptions().map((year) => <option key={year} value={year}>{year}년생</option>)}
          </select>
        </label>
        {message ? <p role="status" className="mt-1.5 text-[12px] leading-[1.5] text-sl-ink2">{message}</p> : null}
      </div> : null}
    </div>
  )
}
