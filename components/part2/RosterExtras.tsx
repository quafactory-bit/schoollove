'use client'

import { useEffect, useState } from 'react'
import { BellRing, School } from 'lucide-react'
import { enableCurrentDevicePush, getBrowserPushStatus, type BrowserPushStatus } from '@/lib/push/browser'

// Part 2 UX (Phase 3-5): 1대 반장(혼자인 기수)에게 "2번째 친구가 들어오면 알림 받기" 원클릭 스위치.
// 기존 "새 동문" 푸시를 그대로 쓴다(같은 학교·졸업연도에 새 동문이 들어오면 보내는 알림). 새 데이터는 저장하지 않는다.
export function FirstMemberAlert() {
  const [status, setStatus] = useState<BrowserPushStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let active = true
    void getBrowserPushStatus().then((value) => { if (active) setStatus(value) }).catch(() => undefined)
    return () => { active = false }
  }, [])
  if (!status || status === 'not-configured' || status === 'unsupported') return null

  async function enable() {
    setBusy(true)
    try {
      const next = await enableCurrentDevicePush()
      setStatus(next)
      if (next === 'denied') setNotice('알림이 차단돼 있어요. 브라우저 설정에서 허용하면 켤 수 있어요.')
    } catch { setNotice('지금은 알림을 켤 수 없어요.') }
    finally { setBusy(false) }
  }

  return (
    <section aria-label="2번째 친구 알림" className="mt-3 rounded-2xl border border-sl-line bg-white px-3.5 py-3">
      <p className="flex items-start gap-2.5 text-[14px] font-bold leading-[1.45] text-sl-ink">
        <BellRing className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <span>지금은 내가 우리 반 1대 반장이에요.<small className="mt-0.5 block text-[12px] font-semibold text-sl-ink2">우리 반에 2번째 친구가 들어오면 바로 알려 드릴게요.</small></span>
      </p>
      {status === 'enabled'
        ? <p className="mt-2 text-[13px] font-bold text-sl-ink">알림이 켜져 있어요 ✓</p>
        : status === 'ios-install-required'
          ? <p className="mt-2 text-[12.5px] leading-[1.5] text-sl-ink">아이폰은 Safari에서 ‘홈 화면에 추가’한 뒤 앱으로 열면 알림을 켤 수 있어요.</p>
          : <button type="button" role="switch" aria-checked={false} disabled={busy || status === 'denied'} onClick={() => void enable()}
              className="schoollove-focus mt-2.5 min-h-11 w-full rounded-xl bg-sl-ink px-4 text-[14.5px] font-black text-white disabled:opacity-50">2번째 친구가 들어오면 알림 받기</button>}
      {notice ? <p role="status" className="mt-2 text-xs text-sl-ink">{notice}</p> : null}
    </section>
  )
}

/** 초·중·고 추가 등록 유도. 근거 없는 배수 대신 실제로 생기는 일(다른 학교 우리 반이 함께 열림)만 말한다. */
export function AddSchoolBanner() {
  // 정보 다이어트(2026-12-04): 우리 반이 아니라 /settings 맨 위에서만 보인다. 누르면 접힌 학교 추가 칸을 펼친다.
  function open() {
    const target = document.getElementById('add-school') ?? document.getElementById('account-settings')
    for (let node = target?.parentElement; node; node = node.parentElement) if (node instanceof HTMLDetailsElement) node.open = true
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  return (
    <button type="button" onClick={open} className="schoollove-focus mt-4 flex w-full items-center gap-3 rounded-2xl border border-sl-line bg-white px-3.5 py-3 text-left">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-sl-brand-soft text-sl-brand"><School className="h-5 w-5" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1 text-[14px] font-bold leading-[1.45] text-sl-ink">초등학교·중학교도 등록해 보세요<small className="mt-0.5 block text-[12px] font-semibold text-sl-ink3">학교마다 우리 반이 따로 열려서 더 많은 동창을 만날 수 있어요. 최대 3곳.</small></span>
      <span aria-hidden="true" className="text-sl-ink3">›</span>
    </button>
  )
}
