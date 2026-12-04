'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { DEFAULT_INSTANT_PHOTO_TTL, INSTANT_PHOTO_CAPTION_MAX, checkInstantPhotoCaption, remainingLabel, type InstantPhotoTtl } from '@/lib/instantPhoto'
import { compressInstantPhoto } from '@/lib/instantPhotoClient'

type Photo = { id: string; url: string; displayName: string; graduationYear: number; expiresAt: string; mine: boolean; caption?: string | null }

// v4 개편 PART 4: 우리 반 "오늘의 1컷". 가입 후 선택 사항, 1인 최신 1장(새로 올리면 교체),
// 7일(기본) 또는 24시간 뒤 자동 삭제. 같은 학교 우리 반 회원에게만 보인다. 남의 사진은 신고, 내 사진은 바로 삭제.
// 올리는 순서(운영자 피드백 2026-12-04): ① 사진 고르기 → ② 미리보기 + 한마디 + 삭제 시간 → ③ 등록하기(취소 가능).
// 사진은 고르는 즉시 이 휴대폰 안에서 줄이고 위치정보를 지운다. 등록하기를 누르기 전에는 서버로 보내지 않는다.
export default function InstantPhotos({ schoolId }: { schoolId: string }) {
  const [photos, setPhotos] = useState<Photo[] | null>(null)
  const [ttl, setTtl] = useState<InstantPhotoTtl>(DEFAULT_INSTANT_PHOTO_TTL)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [caption, setCaption] = useState('')
  const [draft, setDraft] = useState<{ blob: Blob; preview: string } | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const captionCheck = checkInstantPhotoCaption(caption)
  const captionError = captionCheck.ok ? '' : captionCheck.reason === 'length' ? `한마디는 ${INSTANT_PHOTO_CAPTION_MAX}자까지예요.` : '한마디에는 연락처·링크·아이디를 적을 수 없어요.'

  useEffect(() => () => { if (draft) URL.revokeObjectURL(draft.preview) }, [draft])

  const load = useCallback(async () => {
    const response = await fetch(`/api/part2/instant-photo?school_id=${encodeURIComponent(schoolId)}`, { cache: 'no-store' }).catch(() => null)
    const body = await response?.json().catch(() => ({})) as { photos?: Photo[] } | undefined
    setPhotos(response?.ok && Array.isArray(body?.photos) ? body.photos : [])
  }, [schoolId])
  useEffect(() => { void load() }, [load])

  async function pick(file: File) {
    setBusy(true); setMessage('')
    try {
      const blob = await compressInstantPhoto(file)
      setDraft({ blob, preview: URL.createObjectURL(blob) })
    } catch (error) {
      setMessage(error instanceof Error && error.message === 'TOO_LARGE' ? '사진이 너무 커요. 다른 사진을 골라 주세요.' : '이 사진은 올릴 수 없어요.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  function cancel() { setDraft(null); setCaption(''); setMessage('') }
  async function register() {
    if (!draft || !captionCheck.ok) return
    setBusy(true); setMessage('')
    try {
      const form = new FormData()
      form.append('photo', draft.blob, draft.blob.type === 'image/webp' ? 'photo.webp' : 'photo.jpg')
      form.append('ttl', ttl)
      form.append('caption', captionCheck.value)
      const response = await fetch('/api/part2/instant-photo', { method: 'POST', body: form })
      const body = await response.json().catch(() => ({})) as { message?: string }
      setMessage(response.ok ? (ttl === '7d' ? '등록했어요. 7일 뒤 자동으로 사라져요.' : '등록했어요. 24시간 뒤 자동으로 사라져요.') : body.message ?? '지금은 등록할 수 없어요.')
      if (response.ok) { setDraft(null); setCaption(''); await load() }
    } catch {
      setMessage('지금은 등록할 수 없어요. 잠시 후 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }
  async function removeMine() {
    if (!window.confirm('내 근황 사진을 지금 지울까요?')) return
    const response = await fetch('/api/part2/instant-photo', { method: 'DELETE' }).catch(() => null)
    setMessage(response?.ok ? '사진을 지웠어요.' : '지금은 지울 수 없어요.')
    await load()
  }
  async function report(id: string) {
    if (!window.confirm('이 사진을 신고할까요? 신고하면 바로 가려지고 운영자가 확인해요.')) return
    const response = await fetch('/api/part2/instant-photo/report', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) }).catch(() => null)
    setMessage(response?.ok ? '신고했어요. 사진은 바로 가려졌어요.' : '지금은 신고할 수 없어요.')
    await load()
  }

  const mine = photos?.find((photo) => photo.mine)
  return (
    <section aria-labelledby="instant-photos" className="rounded-2xl border border-sl-line px-4 py-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="instant-photos" className="text-[15px] font-extrabold text-sl-ink">오늘의 1컷</h2>
        <span className="text-[12px] text-sl-ink2">우리 학교 회원에게만 · 자동 삭제</span>
      </div>
      {photos && photos.length > 0 ? <ul className="-mx-1 mt-3 flex gap-2.5 overflow-x-auto px-1 pb-1">
        {photos.map((photo) => (
          <li key={photo.id} className="relative aspect-[4/5] w-[150px] shrink-0 overflow-hidden rounded-[18px] bg-sl-bg2">
            {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from private storage */}
            <img src={photo.url} alt={`${photo.displayName}님의 근황 사진`} className="h-full w-full object-cover" loading="lazy" />
            <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10.5px] font-bold text-white">{remainingLabel(photo.expiresAt)}</span>
            {photo.mine
              ? <button type="button" onClick={() => void removeMine()} className="schoollove-focus absolute right-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10.5px] font-bold text-sl-ink">삭제</button>
              : <button type="button" onClick={() => void report(photo.id)} className="schoollove-focus absolute right-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10.5px] font-bold text-sl-ink">신고</button>}
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2.5 pb-2 pt-8 text-white">
              {photo.caption ? <span className="block break-keep text-[12.5px] font-semibold leading-[1.35]">{photo.caption}</span> : null}
              <span className="mt-0.5 block text-[11.5px] font-bold text-white/80">{photo.mine ? '나' : photo.displayName} · {photo.graduationYear}</span>
            </span>
          </li>
        ))}
      </ul> : <p className="mt-2 text-[13px] text-sl-ink2">{photos ? '아직 올라온 사진이 없어요. 첫 1컷을 올려 보세요.' : '불러오는 중…'}</p>}

      {draft ? <div className="mt-3 rounded-2xl bg-sl-bg2 p-3">
        <p className="text-[13px] font-extrabold text-sl-ink">이 사진으로 등록할까요?</p>
        <div className="mt-2 flex gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the already-shrunk photo */}
          <img src={draft.preview} alt="등록할 사진 미리보기" className="aspect-[4/5] w-[96px] shrink-0 rounded-[14px] object-cover" />
          <label className="min-w-0 flex-1 text-[12.5px] font-bold text-sl-ink2">한마디 <span className="font-medium text-sl-ink3">(선택, {INSTANT_PHOTO_CAPTION_MAX}자)</span>
            <textarea value={caption} rows={3} maxLength={INSTANT_PHOTO_CAPTION_MAX + 10} onChange={(event) => { setCaption(event.target.value); setMessage('') }} placeholder="오늘 하늘 너무 예쁘다"
              aria-invalid={Boolean(captionError)} className="schoollove-focus mt-1 block w-full resize-none rounded-xl bg-white px-3 py-2 text-[15px] text-sl-ink" />
            <span className={`mt-1 block text-[11.5px] ${captionError ? 'font-bold text-[#ff3040]' : 'text-sl-ink3'}`}>{captionError || `${captionCheck.ok ? captionCheck.value.length : caption.length}/${INSTANT_PHOTO_CAPTION_MAX}`}</span>
          </label>
        </div>
        <div className="mt-2.5 flex gap-2" role="radiogroup" aria-label="자동 삭제 시간">
          {([['7d', '7일 뒤 삭제 (추천)'], ['24h', '24시간 뒤 삭제']] as const).map(([value, label]) => (
            <button key={value} type="button" role="radio" aria-checked={ttl === value} onClick={() => setTtl(value)}
              className={`schoollove-focus min-h-10 flex-1 rounded-full px-3 text-[12.5px] font-bold ${ttl === value ? 'bg-sl-ink text-white' : 'bg-white text-sl-ink2'}`}>{label}</button>
          ))}
        </div>
        <div className="mt-2.5 flex gap-2">
          <button type="button" onClick={cancel} disabled={busy} className="btn-secondary schoollove-focus flex-1 bg-white">취소</button>
          <button type="button" onClick={() => void register()} disabled={busy || Boolean(captionError)} className="btn-primary schoollove-focus flex-[2]">{busy ? '등록하는 중…' : '등록하기'}</button>
        </div>
      </div> : <label className={`btn-primary schoollove-focus mt-3 w-full cursor-pointer ${busy ? 'pointer-events-none opacity-50' : ''}`}>
        {busy ? '사진 준비하는 중…' : mine ? '새 사진 고르기' : '사진 고르기 (선택)'}
        <input ref={input} type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; if (file) void pick(file) }} />
      </label>}
      <p className="mt-1.5 text-[11.5px] leading-[1.5] text-sl-ink3">한 사람당 최신 1장(과 한마디)만 보여요. 연락처·링크·아이디는 적을 수 없어요. 올리기 전에 크기를 줄이고 위치 정보(GPS 등)를 지워요. 정한 시간이 지나거나 직접 지우거나 탈퇴하면 바로 사라져요.</p>
      {message ? <p role="status" className="mt-2 text-[13px] font-bold text-sl-ink2">{message}</p> : null}
    </section>
  )
}
