'use client'

import { useCallback, useEffect, useState } from 'react'

type Row = { id: string; created_at: string; expires_at: string; hidden: boolean; report_count: number; url: string | null; caption?: string | null }

// v4 개편 PART 4: 신고된 근황 사진(올린 사람 정보 없음). 신고되면 이미 가려져 있고, 여기서 영구 삭제한다.
export default function Part2InstantPhotoConsole() {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const response = await fetch('/api/admin/instant-photos', { cache: 'no-store' }).catch(() => null)
    const body = await response?.json().catch(() => ({})) as { photos?: Row[] } | undefined
    if (!response?.ok || !Array.isArray(body?.photos)) { setError('신고된 사진 목록을 불러오지 못했어요.'); return }
    setRows(body.photos); setError('')
  }, [])
  useEffect(() => { void load() }, [load])
  async function remove(id: string) {
    if (!window.confirm('이 사진을 영구 삭제할까요?')) return
    const response = await fetch('/api/admin/instant-photos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) }).catch(() => null)
    if (!response?.ok) setError('삭제하지 못했어요.')
    await load()
  }
  return (
    <section aria-labelledby="instant-admin" className="mt-8 rounded-2xl border border-gray-200 bg-white p-4">
      <h2 id="instant-admin" className="text-lg font-black">신고된 근황 사진</h2>
      {error ? <p role="alert" className="mt-2 text-sm text-red-700">{error}</p> : null}
      {rows === null ? <p className="mt-2 text-sm text-gray-600">불러오는 중…</p> : rows.length === 0 ? <p className="mt-2 text-sm text-gray-600">신고된 사진이 없어요.</p> : (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{rows.map((row) => (
          <li key={row.id} className="rounded-xl border border-gray-200 p-2 text-xs">
            {/* eslint-disable-next-line @next/next/no-img-element -- 10-minute signed URL */}
            {row.url ? <img src={row.url} alt="신고된 근황 사진" className="aspect-[4/5] w-full rounded-lg object-cover" /> : <div className="aspect-[4/5] rounded-lg bg-gray-100" />}
            {row.caption ? <p className="mt-1 font-semibold">‘{row.caption}’</p> : null}
            <p className="mt-1">신고 {row.report_count} · {row.hidden ? '가림' : '공개'} · {row.created_at.slice(0, 10)}</p>
            <button type="button" onClick={() => void remove(row.id)} className="mt-1 min-h-9 w-full rounded border border-red-300 text-red-700">영구 삭제</button>
          </li>
        ))}</ul>
      )}
    </section>
  )
}
