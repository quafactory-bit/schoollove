'use client'

import InstantPhotos from '@/components/part2/InstantPhotos'
import { useCallback, useEffect, useRef, useState } from 'react'
import { sendFunnelEvent } from '@/lib/part2FunnelClient'
import {
  STATUS_NOTE_MAX, STATUS_TAGS, STATUS_TAG_MAX, SUMMONS_DAILY_LIMIT, SUMMONS_NAME_ERRORS,
  checkStatusTags, checkSummonsName, statusTagLabel, type StatusTag,
} from '@/lib/part2P3'

type Board = { locked: true; members: number; needed: number } | { locked: false; members: number; needed: number; entries: Array<{ display_name: string; tags: string[]; note: string | null }> }
type OwnSummons = { share_code: string; target_name: string; graduation_year: number; school_name: string; hidden: boolean }

// Part 2 P3 → 정보 다이어트(2026-12-04): 우리 반 두 번째 탭 "방명록 · 1컷".
// 오늘의 1컷 → 우리 반 방명록(3명부터 열림) → 내 근황 수정(기본 접힘) → 홈 방명록에 보이는 내 글(있을 때만).
export function GuestbookTab({ schoolId, year }: { schoolId: string; year: number }) {
  return (
    <div className="mt-4 space-y-4">
      <InstantPhotos schoolId={schoolId} />
      <YearChalkboard schoolId={schoolId} year={year} />
      <StatusTagsEditor />
      <MyChalkboardPosts />
    </div>
  )
}

/** 정보 다이어트(2026-12-04): 가정통신문은 우리 반 아래 버튼 1개 → 이 입력 창(모달) 하나로만 만든다. */
export function SummonsDialog({ open, onClose, schoolId, schoolName, year }: { open: boolean; onClose: () => void; schoolId: string; schoolName: string; year: number }) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => document.getElementById('summons-name')?.focus(), 50)
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', onKey) }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center" onClick={(event) => { if (!panel.current?.contains(event.target as Node)) onClose() }}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="summons-create" className="w-full max-w-content rounded-t-3xl bg-white px-4 pb-6 pt-3 sm:rounded-3xl" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}>
        <div className="flex justify-end"><button type="button" onClick={onClose} aria-label="닫기" className="schoollove-focus inline-flex h-10 w-10 items-center justify-center rounded-full text-[22px] text-sl-ink2">×</button></div>
        <SummonsCreator schoolId={schoolId} schoolName={schoolName} year={year} />
      </div>
    </div>
  )
}

function YearChalkboard({ schoolId, year }: { schoolId: string; year: number }) {
  const [board, setBoard] = useState<Board | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    fetch(`/api/part2/chalkboard?school_id=${encodeURIComponent(schoolId)}&year=${year}`, { cache: 'no-store' })
      .then(async (response) => {
        const body = await response.json().catch(() => ({})) as { board?: Board }
        if (alive) { if (response.ok && body.board) setBoard(body.board); else setFailed(true) }
      })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [schoolId, year])
  if (failed || !board) return null
  if (board.locked) {
    const left = Math.max(0, board.needed - board.members)
    return (
      <section aria-labelledby="board-lock" className="rounded-2xl border border-sl-line bg-white px-4 py-4">
        <h2 id="board-lock" className="break-keep text-[15px] font-black text-sl-ink">같은 학교·졸업연도 동창 {left}명만 더 등교하면 [우리 반 방명록]이 열립니다!</h2>
        <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-sl-line" role="progressbar" aria-valuemin={0} aria-valuemax={board.needed} aria-valuenow={board.members} aria-label="우리 학년 출석 수">
          <div className="h-full rounded-full bg-sl-ink" style={{ width: `${Math.min(100, (board.members / board.needed) * 100)}%` }} />
        </div>
        <p className="mt-1.5 text-[13px] font-bold text-sl-ink">현재 {board.members}/{board.needed}명</p>
      </section>
    )
  }
  return (
    <section aria-labelledby="board-open" className="rounded-2xl border border-sl-line bg-white px-4 py-4 text-sl-ink">
      <h2 id="board-open" className="text-[15px] font-black">우리 반 방명록 · {board.members}명 등교</h2>
      {board.entries.length === 0
        ? <p className="mt-2 text-[13px] text-sl-ink2">아직 근황을 적은 동창이 없어요. 아래 ‘내 근황 수정’에서 먼저 적어 보세요.</p>
        : <ul className="mt-2 space-y-1.5">{board.entries.map((entry, index) => (
          <li key={`${entry.display_name}-${index}`} className="text-[14px] leading-[1.5]"><b>{entry.display_name}</b>{entry.tags.length ? ` · ${entry.tags.map(statusTagLabel).join(' · ')}` : ''}{entry.note ? <span className="text-[17px]"> · ‘{entry.note}’</span> : null}</li>
        ))}</ul>}
      <p className="mt-2 text-[11.5px] text-sl-ink3">같은 학교·졸업연도 회원만 볼 수 있어요.</p>
    </section>
  )
}

function StatusTagsEditor() {
  const [tags, setTags] = useState<StatusTag[]>([])
  const [note, setNote] = useState('')
  const [show, setShow] = useState(false)
  const [message, setMessage] = useState('')
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    fetch('/api/account/status-tags', { cache: 'no-store' }).then(async (response) => {
      const body = await response.json().catch(() => ({})) as { status?: { tags: StatusTag[]; note: string | null; show_on_school_page: boolean } }
      if (response.ok && body.status) { setTags(body.status.tags ?? []); setNote(body.status.note ?? ''); setShow(Boolean(body.status.show_on_school_page)) }
      setLoaded(true)
    }).catch(() => setLoaded(true))
  }, [])
  function toggle(tag: StatusTag) {
    setMessage('')
    setTags((current) => current.includes(tag) ? current.filter((item) => item !== tag) : current.length >= STATUS_TAG_MAX ? current : [...current, tag])
  }
  async function save() {
    const checked = checkStatusTags({ tags, note, show_on_school_page: show })
    if (!checked.ok) return setMessage(checked.reason === 'note_contact' ? '한마디에는 연락처·링크·아이디를 적을 수 없어요.' : `한마디는 ${STATUS_NOTE_MAX}자까지예요.`)
    const response = await fetch('/api/account/status-tags', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(checked.value) }).catch(() => null)
    setMessage(response?.ok ? '근황을 저장했어요.' : '지금은 저장하지 못했어요. 잠시 후 다시 시도해 주세요.')
  }
  if (!loaded) return null
  return (
    <details aria-labelledby="status-tags" className="rounded-2xl border border-sl-line px-4 py-3">
      <summary className="schoollove-focus flex min-h-10 cursor-pointer items-center justify-between gap-2">
        <h2 id="status-tags" className="text-[15px] font-extrabold text-sl-ink">내 근황 수정</h2>
        <span className="min-w-0 truncate text-[12.5px] font-semibold text-sl-ink3">{tags.length || note ? [tags.map(statusTagLabel).join(' · '), note ? `‘${note}’` : ''].filter(Boolean).join(' · ') : '선택'}</span>
      </summary>
      <p className="mt-2 text-[12.5px] font-semibold text-sl-ink3">근황 태그 최대 {STATUS_TAG_MAX}개</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {STATUS_TAGS.map((tag) => <button key={tag} type="button" aria-pressed={tags.includes(tag)} onClick={() => toggle(tag)}
          className={`schoollove-focus min-h-10 rounded-full px-3.5 text-[14px] font-bold ${tags.includes(tag) ? 'bg-sl-ink text-white' : 'bg-sl-bg2 text-sl-ink2'}`}>{statusTagLabel(tag)}</button>)}
      </div>
      <label className="mt-3 block text-[13px] font-bold text-sl-ink2">한마디 ({STATUS_NOTE_MAX}자)
        <input value={note} maxLength={STATUS_NOTE_MAX + 10} onChange={(event) => { setNote(event.target.value); setMessage('') }} placeholder="반가워! 잘 지내?" className="schoollove-focus mt-1 block min-h-11 w-full rounded-xl bg-sl-bg2 px-3.5 text-[16px] text-sl-ink" />
      </label>
      <label className="mt-3 flex items-start gap-2.5 text-[13.5px] font-semibold leading-[1.45] text-sl-ink">
        <input type="checkbox" checked={show} onChange={(event) => { setShow(event.target.checked); setMessage('') }} className="mt-0.5 h-5 w-5 shrink-0 accent-[#0a0a0a]" />
        <span>학교 페이지에 보이기 <small className="block font-medium text-sl-ink3">켜면 로그인 전 방문자에게도 가린 이름(김O수) 옆에 보여요.</small></span>
      </label>
      <button type="button" onClick={() => void save()} className="btn-secondary schoollove-focus mt-3 w-full text-[15px]">근황 저장</button>
      {message ? <p role="status" className="mt-2 text-[13px] font-bold text-sl-ink2">{message}</p> : null}
    </details>
  )
}

function SummonsCreator({ schoolId, schoolName, year }: { schoolId: string; schoolName: string; year: number }) {
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [own, setOwn] = useState<OwnSummons[]>([])
  const load = useCallback(() => {
    fetch('/api/summons/own', { cache: 'no-store' }).then(async (response) => {
      const body = await response.json().catch(() => ({})) as { summons?: OwnSummons[] }
      if (response.ok && Array.isArray(body.summons)) setOwn(body.summons)
    }).catch(() => undefined)
  }, [])
  useEffect(() => { load() }, [load])

  async function share(code: string, targetName: string) {
    sendFunnelEvent('summons_share_clicked')
    const url = `${window.location.origin}/summons/${code}`
    const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> }
    try {
      if (typeof nav.share === 'function') { await nav.share({ title: `가정통신문 · ${targetName}님을 찾고 있어요`, url }); setMessage('가정통신문을 공유했어요.'); return }
      await navigator.clipboard.writeText(url)
      setMessage('링크를 복사했어요. 인스타 스토리나 단톡방에 붙여 넣어 보세요.')
    } catch { setMessage(url) }
  }
  async function create() {
    const checked = checkSummonsName(name)
    if (!checked.ok) return setMessage(SUMMONS_NAME_ERRORS[checked.reason])
    const response = await fetch('/api/summons/own', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ school_id: schoolId, graduation_year: year, target_name: checked.value }) }).catch(() => null)
    const body = await response?.json().catch(() => ({})) as { share_code?: string; message?: string } | undefined
    if (!response?.ok || !body?.share_code) return setMessage(body?.message ?? '지금은 가정통신문을 만들 수 없어요.')
    setName(''); load()
    await share(body.share_code, checked.value)
  }
  async function hide(code: string) {
    if (!window.confirm('이 가정통신문을 내릴까요?')) return
    await fetch('/api/summons/own', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ share_code: code }) }).catch(() => null)
    load()
  }
  const active = own.filter((item) => !item.hidden)
  return (
    <section id="summons-create-section" aria-labelledby="summons-create">
      <h2 id="summons-create" className="text-[17px] font-extrabold text-sl-ink">가정통신문 만들기</h2>
      <p className="mt-1 break-keep text-[13px] leading-[1.55] text-sl-ink2">“{schoolName} {year}년 졸업생 누군가가 ‘김민수’님을 찾고 있습니다” 카드를 만들어 공유해요. 만든 사람은 카드에 나오지 않아요. 하루 {SUMMONS_DAILY_LIMIT}장까지.</p>
      <div className="mt-2.5 flex gap-2">
        <input id="summons-name" value={name} maxLength={20} onChange={(event) => { setName(event.target.value); setMessage('') }} placeholder="찾는 친구 이름" aria-label="찾는 친구 이름" className="schoollove-focus min-h-11 min-w-0 flex-1 rounded-xl bg-sl-bg2 px-3.5 text-[16px] font-bold text-sl-ink" />
        <button type="button" onClick={() => void create()} className="schoollove-focus min-h-11 shrink-0 rounded-xl bg-sl-ink px-4 text-[15px] font-black text-white">만들고 링크 받기</button>
      </div>
      <p className="mt-1.5 text-[11.5px] leading-[1.5] text-sl-ink3">이름이 올라간 사람은 카드에서 바로 내릴 수 있어요 · 90일 뒤 자동으로 닫혀요.</p>
      {message ? <p role="status" className="mt-2 text-[13px] font-bold text-sl-ink2">{message}</p> : null}
      {active.length ? <ul className="mt-2.5 divide-y divide-sl-line">{active.map((item) => (
        <li key={item.share_code} className="flex min-h-12 items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[14.5px] font-bold text-sl-ink">‘{item.target_name}’님 가정통신문</span>
          <button type="button" onClick={() => void share(item.share_code, item.target_name)} className="schoollove-focus min-h-10 rounded-full bg-sl-ink px-3 text-[13px] font-bold text-white">공유</button>
          <button type="button" onClick={() => void hide(item.share_code)} className="schoollove-focus min-h-10 px-2 text-[13px] font-semibold text-sl-ink3 underline">내리기</button>
        </li>
      ))}</ul> : null}
    </section>
  )
}

type OwnPost = { id: string; school_name: string; graduation_year: number; initials: string; note: string | null }

/** Part 2 UX: posts I agreed to show on the home chalkboard — listed only when there are any, each can be taken down. */
function MyChalkboardPosts() {
  const [posts, setPosts] = useState<OwnPost[]>([])
  const load = useCallback(() => {
    fetch('/api/part2/chalkboard-posts', { cache: 'no-store' }).then(async (response) => {
      const body = await response.json().catch(() => ({})) as { posts?: OwnPost[] }
      if (response.ok && Array.isArray(body.posts)) setPosts(body.posts)
    }).catch(() => undefined)
  }, [])
  useEffect(() => { load() }, [load])
  if (posts.length === 0) return null
  async function hide(id: string) {
    if (!window.confirm('홈 방명록에서 이 글을 내릴까요?')) return
    await fetch('/api/part2/chalkboard-posts', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) }).catch(() => null)
    load()
  }
  return (
    <section aria-labelledby="my-chalkboard-posts" className="rounded-2xl border border-sl-line px-4 py-4">
      <h2 id="my-chalkboard-posts" className="text-[15px] font-extrabold text-sl-ink">홈 방명록에 보이는 내 글</h2>
      <ul className="mt-2 divide-y divide-sl-line">{posts.map((post) => (
        <li key={post.id} className="flex min-h-12 items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[14px] text-sl-ink">{post.school_name} {post.graduation_year} · <span className="text-[17px] font-bold">{post.initials}</span>{post.note ? ` · ‘${post.note}’` : ''}</span>
          <button type="button" onClick={() => void hide(post.id)} className="schoollove-focus min-h-10 px-2 text-[13px] font-semibold text-sl-ink3 underline">내리기</button>
        </li>
      ))}</ul>
    </section>
  )
}
