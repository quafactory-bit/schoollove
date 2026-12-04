'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import type { OnboardingState } from '@/lib/onboarding'
import type { SchoolAutocompleteResult } from '@/lib/api/search'
import { useSchoolAutocomplete } from '@/lib/hooks/useSchoolAutocomplete'
import { buildGradeClassPayload, gradeNumbersForSchoolType } from '@/lib/accountGradeClass'
import { graduationYearRange, graduationYearRangeNotice } from '@/lib/policy/adultEligibility'
import { buildSignupSteps, signupFormErrors, type SignupChecks } from '@/lib/policy/signup'
import { clearSchoolIntent, clearSchoolYearHint, readSchoolIntent, readSchoolYearHint } from '@/lib/policy/schoolJourney'
import { clearFirstTouch, readFirstTouch } from '@/lib/signupAttribution'
import { SCHOOL_TYPE_LABELS } from '@/types/school'
import PageNav from '@/components/PageNav'
import CollectionNotice from '@/components/privacy/CollectionNotice'
import TrustBadge from '@/components/part2/TrustBadge'
import { clearChalkboardDraft, readChalkboardDraft, type ChalkboardDraft } from '@/lib/part2Chalkboard'
import BirthYearHelper from '@/components/BirthYearHelper'

// v2-05: 가입 한 화면(목업 2번). Google 로그인 뒤 이름·생년월일·학교·졸업연도·체크 3개를 한 번에 받고
// 기존 API를 아직 끝나지 않은 단계만 순서대로 부른다. 중간에 실패하면 앞 단계 결과는 남고 다시 누르면 이어서 저장한다.
// UX(2026-11-26): 앞에서 고른 학교·졸업연도는 1줄 요약(변경 버튼)으로 접고, 인스타 아이디는 가입 뒤(설정·첫 인스타 교환)로
// 미뤘다. 체크 3개는 그대로 두고 맨 위에 "모두 동의하기"를 둔다. 단계 표시(2/3)는 없앴다.
// 로그인 전 방명록 글은 본인이 선택 동의할 때만 가입 직후 서버에 저장해 홈 방명록에 보인다.
const stepFailure: Record<string, string> = {
  eligibility: '성인 확인을 저장하지 못했어요.',
  consents: '동의를 저장하지 못했어요.',
  profile: '이름을 저장하지 못했어요.',
  membership: '학교를 등록하지 못했어요.',
}

export default function OnboardingClient() {
  const [state, setState] = useState<OnboardingState | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [schoolQuery, setSchoolQuery] = useState('')
  const [school, setSchool] = useState<SchoolAutocompleteResult | null>(null)
  const [graduationYear, setGraduationYear] = useState('')
  const [gradeClassValues, setGradeClassValues] = useState<Record<number, string>>({})
  const [checks, setChecks] = useState<SignupChecks>({ adult: false, roster: false, terms: false })
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  // Part 2 P2: 로그인 전 방명록(이 브라우저 localStorage)을 이어받는다. 서버로 보내지 않는다.
  const [chalkboard, setChalkboard] = useState<ChalkboardDraft | null>(null)
  const [pendingYear, setPendingYear] = useState<number | null>(null)
  // 앞 화면에서 학교·졸업연도가 넘어왔으면 1줄 요약으로 접는다. '변경'을 누르면 펼친다.
  const [folded, setFolded] = useState(false)
  const [shareChalkboard, setShareChalkboard] = useState(false)
  const schools = useSchoolAutocomplete(school ? '' : schoolQuery)

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/onboarding?source=direct', { cache: 'no-store' })
      const body = await response.json().catch(() => ({})) as { state?: OnboardingState }
      if (!response.ok || !body.state) throw new Error('ONBOARDING_STATE_UNAVAILABLE')
      if (body.state.complete) { window.location.replace('/account'); return }
      setState(body.state); setLoadError(false)
    } catch { setLoadError(true) }
  }, [])
  useEffect(() => { void load() }, [load])

  // 로그인 전 학교 페이지에서 고른 학교(기존 학교 intent)를 이어받는다.
  // Part 2 P2: 학교 intent가 없으면(다른 탭·바깥 브라우저로 넘어온 경우) 방명록에 적은 학교·졸업연도를 쓴다.
  useEffect(() => {
    const draft = readChalkboardDraft()
    setChalkboard(draft)
    const intent = readSchoolIntent()
    const slug = intent?.slug ?? draft?.slug
    if (!slug) return
    const hint = readSchoolYearHint()
    if (hint && hint.slug === slug) setPendingYear(hint.year)
    else if (draft && draft.slug === slug) setPendingYear(draft.year)
    const controller = new AbortController()
    fetch(`/api/schools/selection?slug=${encodeURIComponent(slug)}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        const data = await response.json().catch(() => ({})) as { school?: SchoolAutocompleteResult }
        if (response.ok && data.school?.slug === slug) { choose(data.school); setFolded(true) }
      }).catch(() => { /* 직접 검색하면 된다 */ })
    return () => controller.abort()
  }, [])

  function choose(next: SchoolAutocompleteResult) {
    setSchool(next); setSchoolQuery(next.school_name); setGraduationYear(''); setGradeClassValues({})
  }

  const yearOptions = school ? (({ min, max }) => Array.from({ length: max - min + 1 }, (_, index) => max - index))(graduationYearRange(school.school_type)) : []
  // 방명록의 졸업연도는 이 학교에서 고를 수 있는 연도일 때만 한 번 채운다.
  useEffect(() => {
    if (pendingYear === null || !school) return
    const { min, max } = graduationYearRange(school.school_type)
    if (pendingYear >= min && pendingYear <= max) setGraduationYear(String(pendingYear))
    else setFolded(false)
    setPendingYear(null)
  }, [pendingYear, school])
  const gradeNumbers = gradeNumbersForSchoolType(school?.school_type ?? null)
  const progress = state ?? { adultReady: false, consentsReady: false, profileReady: false, schoolReady: false }
  const form = { displayName, birthDate, schoolId: school?.id ?? '', schoolType: school?.school_type ?? null, graduationYear, checks }
  const allChecked = checks.adult && checks.roster && checks.terms
  const chalkboardMatches = Boolean(chalkboard && school && school.slug === chalkboard.slug && String(chalkboard.year) === graduationYear)
  const showSummary = folded && Boolean(school) && Boolean(graduationYear)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!state) return
    const found = signupFormErrors(form, progress)
    setErrors(found)
    if (found.length) return
    setBusy(true)
    for (const step of buildSignupSteps(form, progress, buildGradeClassPayload(gradeClassValues), readFirstTouch())) {
      const response = await fetch(step.endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(step.payload) }).catch(() => null)
      const body = await response?.json().catch(() => ({})) as { error?: string; attribution_recorded?: boolean } | undefined
      if (!response?.ok) {
        setErrors([`${stepFailure[step.key]} ${body?.error ?? '잠시 후 다시 눌러 주세요.'}`])
        setBusy(false)
        await load()
        return
      }
      if (step.key === 'profile' && body?.attribution_recorded === true) clearFirstTouch()
    }
    // 선택 동의한 경우에만 방명록 글을 서버에 저장한다. 실패해도 가입은 끝난 상태이고 방명록 글은 이 휴대폰에 남는다.
    if (shareChalkboard && chalkboardMatches && chalkboard && school) {
      const saved = await fetch('/api/part2/chalkboard-posts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
        school_id: school.id, graduation_year: Number(graduationYear), initials: chalkboard.initials, note: chalkboard.note, consent: true,
      }) }).catch(() => null)
      if (saved?.ok) clearChalkboardDraft()
    }
    clearSchoolIntent()
    clearSchoolYearHint()
    // v2-08: 가입 직후 한 번 "홈 화면에 추가" 안내를 거쳐 우리 반으로 간다.
    window.location.replace('/onboarding/installed')
  }

  const paused = state?.stage === 'access_paused'
  return <main className="sl-onboarding mx-auto min-h-screen max-w-content bg-white pb-8">
    <PageNav title="내 학교 등록" back={false} />
    <div className="px-4">
      <h1 className="mt-1 text-[28px] font-black leading-[1.15] tracking-[-0.6px] text-sl-ink">내 학교를<br />등록해요</h1>
      <p className="mt-2 text-[15px] leading-[1.45] text-sl-ink2">등록하면 같은 학교 우리 반이 바로 보여요.</p>
      {/* 정보 다이어트(2026-12-04): 위쪽 운영자 공지 카드를 빼서 스크롤 없이 이름·생년월일·필수 동의가 보이게 한다. */}
      {chalkboard && school?.slug === chalkboard.slug ? <div role="status" className="mt-3 rounded-xl border border-sl-line bg-white px-3.5 py-2.5 text-sl-ink">
        <p className="text-[12.5px] font-bold text-sl-ink3">로그인 전에 방명록에 적은 글 (이 휴대폰에만 저장돼 있어요)</p>
        <p className="mt-0.5 text-[20px] font-bold leading-[1.3]">{chalkboard.initials}{chalkboard.note ? <span className="font-normal"> — ‘{chalkboard.note}’</span> : null}</p>
      </div> : null}

      {loadError ? <div role="alert" className="mt-5 rounded-[14px] bg-sl-bg2 px-4 py-3 text-sm text-sl-ink2">시작 상태를 불러오지 못했어요. <button type="button" onClick={() => void load()} className="schoollove-focus font-bold underline">다시 시도</button></div> : null}
      {!state && !loadError ? <p role="status" className="mt-5 text-sm text-sl-ink2">불러오는 중…</p> : null}
      {paused ? <p role="status" className="mt-5 rounded-[14px] bg-sl-warn-soft px-4 py-3 text-sm text-sl-warn-text">지금은 계정 정보를 저장할 수 없어요. <Link href="/account" className="underline">내 계정</Link>에서 상태를 확인해 주세요.</p> : null}

      {state && !paused ? <form onSubmit={submit} noValidate>
        {!state.profileReady ? <label className="mt-3.5 block">
          <span className="mb-1.5 block text-[13px] font-extrabold text-sl-ink2">우리 반에 보일 이름</span>
          <input value={displayName} onChange={event => setDisplayName(event.target.value)} maxLength={50} autoComplete="name" placeholder="실명을 적으면 친구가 알아보기 쉬워요" className="schoollove-focus min-h-[52px] w-full rounded-xl bg-sl-bg2 px-3.5 text-[17px] font-extrabold text-sl-ink" />
        </label> : null}

        {showSummary && school ? <div className="mt-3.5 flex min-h-[52px] items-center gap-2 rounded-xl bg-sl-bg2 px-3.5">
          <p className="min-w-0 flex-1 truncate text-[15.5px] font-extrabold text-sl-ink">{school.school_name} · {graduationYear}년 졸업</p>
          <button type="button" onClick={() => setFolded(false)} className="schoollove-focus min-h-9 shrink-0 rounded-full border border-sl-line bg-white px-3 text-[13px] font-bold text-sl-ink2">변경</button>
        </div> : <>
        <div className="relative mt-3.5">
          <label htmlFor="signup-school" className="mb-1.5 block text-[13px] font-extrabold text-sl-ink2">학교</label>
          <input id="signup-school" role="combobox" aria-expanded={!school && schools.results.length > 0} aria-controls="signup-school-options" autoComplete="off" value={schoolQuery}
            onChange={event => { setSchoolQuery(event.target.value); setSchool(null); setGraduationYear(''); setGradeClassValues({}) }}
            placeholder="학교 이름을 검색하세요" className="schoollove-focus min-h-[52px] w-full rounded-xl bg-sl-bg2 px-3.5 text-[17px] font-extrabold text-sl-ink" />
          {school ? <p className="mt-1 text-xs font-semibold text-sl-ink3">{school.sido} {school.sigungu} · {SCHOOL_TYPE_LABELS[school.school_type]}</p> : null}
          {!school && schools.results.length > 0 ? <div id="signup-school-options" role="listbox" className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-auto rounded-xl border border-sl-line bg-white p-1 shadow-lg">
            {schools.results.map(result => <button key={result.id} type="button" role="option" aria-selected={false} onMouseDown={event => event.preventDefault()} onClick={() => choose(result)} className="block min-h-11 w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-sl-bg2">
              <span className="font-bold text-sl-ink">{result.school_name}</span><span className="ml-2 text-xs text-sl-ink3">{result.sido} {result.sigungu} · {SCHOOL_TYPE_LABELS[result.school_type]}</span>
            </button>)}
          </div> : null}
          {!school && schools.status === 'error' ? <p className="mt-1 text-xs text-sl-ink2">지금은 학교 검색을 불러올 수 없어요. 잠시 후 다시 입력해 주세요.</p> : null}
        </div>

        <label className="mt-3.5 block">
          <span className="mb-1.5 block text-[13px] font-extrabold text-sl-ink2">졸업연도</span>
          <select value={graduationYear} disabled={!school} onChange={event => setGraduationYear(event.target.value)} className="schoollove-focus min-h-[52px] w-full rounded-xl bg-sl-bg2 px-3.5 text-[17px] font-extrabold text-sl-ink">
            <option value="">{school ? '졸업연도 선택' : '학교를 먼저 선택해 주세요'}</option>
            {yearOptions.map(year => <option key={year} value={year}>{year}년</option>)}
          </select>
        </label>
        {school ? <BirthYearHelper schoolType={school.school_type} minYear={graduationYearRange(school.school_type).min} maxYear={graduationYearRange(school.school_type).max} onPick={(year) => setGraduationYear(String(year))} /> : null}
        {school ? <p className="mt-2.5 rounded-xl bg-sl-warn-soft px-3 py-2.5 text-[12.5px] font-semibold leading-[1.5] text-sl-warn-text">{graduationYearRangeNotice(school.school_type)}</p> : null}
        </>}

        {gradeNumbers.length > 0 ? <details className="mt-3 rounded-xl border border-sl-line px-3.5 py-2">
          <summary className="schoollove-focus min-h-9 cursor-pointer py-1.5 text-sm font-bold text-sl-ink2">반 입력 (선택)</summary>
          <div className="grid grid-cols-3 gap-2 pb-2">{gradeNumbers.map(grade => <label key={grade} className="text-xs font-semibold text-sl-ink2">{grade}학년 반
            <input type="number" min={1} max={100} inputMode="numeric" value={gradeClassValues[grade] ?? ''} onChange={event => setGradeClassValues(current => ({ ...current, [grade]: event.target.value }))} className="schoollove-focus mt-1 min-h-11 w-full rounded-lg bg-sl-bg2 px-2 text-base font-bold text-sl-ink" />
          </label>)}</div>
        </details> : null}

        {!state.adultReady ? <label className="mt-3.5 block">
          <span className="mb-1.5 block text-[13px] font-extrabold text-sl-ink2">생년월일</span>
          <input type="date" value={birthDate} onChange={event => setBirthDate(event.target.value)} className="schoollove-focus min-h-[52px] w-full rounded-xl bg-sl-bg2 px-3.5 text-[17px] font-extrabold text-sl-ink" />
          <span className="mt-1 block text-xs leading-5 text-sl-ink3">만 19세 이상인지 계산하는 데만 쓰고 저장하지 않아요. 자기진술 방식이며 신분증 기반 본인확인이 아닙니다.</span>
        </label> : null}

        <div className="mt-3.5 rounded-2xl border border-sl-line px-3.5">
          <label className="flex min-h-12 items-start gap-3 py-3 text-[15px] font-extrabold leading-[1.4] text-sl-ink">
            <input type="checkbox" checked={allChecked} onChange={event => setChecks({ adult: event.target.checked, roster: event.target.checked, terms: event.target.checked })} className="mt-0.5 h-[22px] w-[22px] shrink-0 accent-[#0a0a0a]" />
            <span>필수 항목에 모두 동의하기 <small className="mt-0.5 block text-[12.5px] font-semibold text-sl-ink3">만 19세 이상이며 이용약관·개인정보처리방침에 모두 동의합니다</small></span>
          </label>
          {([
            ['adult', <>만 19세 이상 본인이에요. 본인 정보만 등록해요.</>],
            ['roster', <>이름·졸업연도가 같은 학교 회원에게 보여요. 언제든 숨길 수 있어요. 인스타 주소 등 나머지는 비공개예요.</>],
            ['terms', <><Link href="/terms" className="underline">이용약관</Link> · <Link href="/privacy#collection" className="underline">개인정보 수집·이용</Link> 동의</>],
          ] as const).map(([key, label]) => <label key={key} className="flex min-h-12 items-start gap-3 border-t border-sl-line py-3 text-[14.5px] font-semibold leading-[1.4] text-sl-ink">
            <input type="checkbox" checked={checks[key]} onChange={event => setChecks(current => ({ ...current, [key]: event.target.checked }))} className="mt-0.5 h-[22px] w-[22px] shrink-0 accent-[#0a0a0a]" />
            <span>{label}</span>
          </label>)}
        </div>
        <details className="mt-2 text-xs text-sl-ink3"><summary className="schoollove-focus min-h-9 cursor-pointer py-1.5 font-semibold">필수 개인정보 수집·이용 안내 보기</summary><div className="pb-2"><CollectionNotice /></div></details>
        {chalkboardMatches && chalkboard ? <label className="mt-2 flex items-start gap-3 rounded-2xl border border-sl-line bg-white px-3.5 py-3 text-[14px] font-semibold leading-[1.45] text-sl-ink">
          <input type="checkbox" checked={shareChalkboard} onChange={event => setShareChalkboard(event.target.checked)} className="mt-0.5 h-[22px] w-[22px] shrink-0 accent-[#0a0a0a]" />
          <span>(선택) 방명록에 적은 ‘{chalkboard.initials}’{chalkboard.note ? ` · ‘${chalkboard.note}’` : ''}를 홈 화면 방명록에도 보여 주기
            <small className="mt-0.5 block text-[12px] font-medium text-sl-ink3">학교·졸업연도와 초성·한마디만 보여요. 내 이름·인스타는 보이지 않고, 설정에서 언제든 내릴 수 있어요. 체크하지 않으면 이 휴대폰에만 남아요.</small></span>
        </label> : null}

        {errors.length ? <ul role="alert" className="mt-3 space-y-1 rounded-xl bg-sl-warn-soft px-3 py-2.5 text-[13px] font-semibold text-sl-warn-text">{errors.map(error => <li key={error}>{error}</li>)}</ul> : null}
        <button disabled={busy} className="btn-primary schoollove-focus mt-3.5 w-full">{busy ? '등록하는 중…' : '등록하고 우리 반 보기'}</button>
      </form> : null}
      <TrustBadge className="mt-5" />
    </div>
  </main>
}
