'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { sendFunnelEvent } from '@/lib/part2FunnelClient'
import { sendActivity } from '@/lib/part2Activity'
import { saveSchoolIntent, saveSchoolYearHint } from '@/lib/policy/schoolJourney'
import { CHALKBOARD_NOTE_MAX, checkInitials, checkNote, readChalkboardDraft, saveChalkboardDraft } from '@/lib/part2Chalkboard'

const INITIALS_ERRORS = {
  length: '초성은 2~4글자로 적어 주세요. (예: 김ㅇ수)',
  characters: '한글 초성만 적을 수 있어요. (예: 김ㅇ수)',
  full_name: '이름 전체 대신 초성을 섞어 주세요. (예: 김민수 → 김ㅇ수)',
} as const

// Part 2 P1: 0명인 졸업연도의 비로그인 방명록. 입력은 이 브라우저(localStorage)에만 둔다.
// 정보 다이어트(2026-12-04): 검정 칠판 대신 흰 바탕 + 1px 연회색(#EAEAEA) 테두리 카드.
// UX(2026-11-26): 서버 저장은 가입 화면에서 본인이 선택 동의할 때만. 다 적은 뒤에는 주황 버튼 1개만 남기고
// 아래 초록 "Google로 등교하기"(children)는 숨긴다. 작성 사실만 익명 집계(학교·졸업연도)로 남긴다.
export default function Chalkboard({ slug, schoolId, year, canStart, children }: { slug: string; schoolId: string; year: number; canStart: boolean; children?: ReactNode }) {
  const router = useRouter()
  const [initials, setInitials] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [started, setStarted] = useState(false)
  const counted = useRef(false)

  useEffect(() => {
    const draft = readChalkboardDraft()
    if (draft && draft.slug === slug && draft.year === year) {
      setInitials(draft.initials)
      setNote(draft.note)
      setSaved(true)
    }
  }, [slug, year])

  function submit(event: React.FormEvent) {
    event.preventDefault()
    const checked = checkInitials(initials)
    if (!checked.ok) return setError(INITIALS_ERRORS[checked.reason])
    const noteChecked = checkNote(note)
    if (!noteChecked.ok) return setError(noteChecked.reason === 'length' ? `한마디는 ${CHALKBOARD_NOTE_MAX}자까지예요.` : '한마디에는 연락처·링크·아이디를 적을 수 없어요.')
    if (!saveChalkboardDraft({ slug, year, initials: checked.value, note: noteChecked.value })) return setError('이 브라우저에 저장할 수 없어요. 로그인 뒤 다시 적어 주세요.')
    setError(null)
    setInitials(checked.value)
    setNote(noteChecked.value)
    setSaved(true)
    if (!started) { setStarted(true); sendFunnelEvent('chalkboard_initials_started') }
    if (!counted.current) { counted.current = true; sendActivity('chalkboard_written', schoolId, year) }
  }

  return (
    <>
    <section aria-labelledby="chalkboard-title" className="mt-4 rounded-2xl border border-sl-line bg-white px-4 py-4 text-sl-ink">
      <h2 id="chalkboard-title" className="break-keep text-[17px] font-black leading-[1.4]">우리 학년 1대 반장(첫 등교생) 자리가 비어 있어요!</h2>
      <p className="mt-1.5 break-keep text-[13.5px] leading-[1.55] text-sl-ink2">찾는 친구 초성(예: 김ㅇ수)과 한마디를 방명록에 먼저 적어두세요.</p>
      <form onSubmit={submit} className="mt-3 space-y-2.5" noValidate>
        <label className="block text-[12.5px] font-bold">찾는 친구 초성
          <input value={initials} onChange={(e) => { setInitials(e.target.value); setSaved(false) }} maxLength={8} inputMode="text" autoComplete="off" placeholder="김ㅇ수" className="schoollove-focus mt-1 block h-11 w-full rounded-lg bg-sl-bg2 px-3 text-[16px] font-bold text-sl-ink placeholder:text-sl-ink3" />
        </label>
        <label className="block text-[12.5px] font-bold">한마디 <span className="font-medium text-sl-ink3">(선택, {CHALKBOARD_NOTE_MAX}자)</span>
          <input value={note} onChange={(e) => { setNote(e.target.value); setSaved(false) }} maxLength={CHALKBOARD_NOTE_MAX + 10} autoComplete="off" placeholder="반가워! 잘 지내?" className="schoollove-focus mt-1 block h-11 w-full rounded-lg bg-sl-bg2 px-3 text-[16px] text-sl-ink placeholder:text-sl-ink3" />
        </label>
        {error ? <p role="alert" className="text-[13px] font-bold text-[#ff3040]">{error}</p> : null}
        <button type="submit" className="schoollove-dark-action schoollove-focus h-11 w-full rounded-lg bg-sl-ink text-[15px] font-black text-white">{saved ? '방명록에 남겼어요 ✓' : '방명록에 남기기'}</button>
      </form>
      {saved ? <div className="mt-3 rounded-lg bg-sl-bg2 px-3 py-2.5">
        <p className="text-[22px] font-bold leading-[1.25]">{initials}{note ? <span className="font-normal"> — ‘{note}’</span> : null}</p>
        <p className="mt-1 text-[13px] leading-[1.55] text-sl-ink2">지금은 <b>이 휴대폰에만</b> 저장돼요. 가입할 때 원하면 홈 방명록에도 보여 줄 수 있어요.</p>
        {canStart ? <button type="button" className="schoollove-dark-action schoollove-focus mt-2 h-11 w-full rounded-lg bg-sl-ink text-[15px] font-black text-white" onClick={() => { saveSchoolIntent(slug); saveSchoolYearHint(slug, year); router.push(`/login?next=${encodeURIComponent(`/school/${slug}/${year}`)}`) }}>Google로 1대 반장 등교하기</button> : null}
      </div> : <p className="mt-2.5 text-[11.5px] leading-[1.5] text-sl-ink3">로그인 전에는 서버에 저장하지 않아요. 연락처·아이디는 적을 수 없어요.</p>}
    </section>
    {saved && canStart ? null : children}
    </>
  )
}
