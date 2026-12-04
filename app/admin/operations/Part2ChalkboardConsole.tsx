'use client'

import { useCallback, useEffect, useState } from 'react'

type Row = { id: string; school_name: string; graduation_year: number; initials: string; note: string | null; created_at: string; hidden: boolean }

// Part 2 UX: 홈 미니 방명록에 보이는 글(가입 때 본인이 선택 동의한 것만). 쓴 사람 정보는 보여 주지 않는다.
export default function Part2ChalkboardConsole() {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const response = await fetch('/api/admin/chalkboard-posts', { cache: 'no-store' }).catch(() => null)
    const body = await response?.json().catch(() => ({})) as { posts?: Row[] } | undefined
    if (!response?.ok || !Array.isArray(body?.posts)) { setError('방명록 글 목록을 불러오지 못했어요.'); return }
    setRows(body.posts); setError('')
  }, [])
  useEffect(() => { void load() }, [load])
  async function hide(id: string) {
    if (!window.confirm('이 방명록 글을 홈에서 내릴까요?')) return
    const response = await fetch('/api/admin/chalkboard-posts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) }).catch(() => null)
    if (!response?.ok) setError('내리지 못했어요.')
    await load()
  }
  return (
    <section aria-labelledby="chalkboard-admin" className="mt-8 rounded-2xl border border-[#16a34a]/30 bg-[#fcfaf5] p-4">
      <h2 id="chalkboard-admin" className="text-lg font-black text-[#14532d]">홈 방명록 글 (최근 100개)</h2>
      {error ? <p role="alert" className="mt-2 text-sm text-red-700">{error}</p> : null}
      {rows === null ? <p className="mt-2 text-sm text-gray-600">불러오는 중…</p> : rows.length === 0 ? <p className="mt-2 text-sm text-gray-600">아직 방명록 글이 없어요.</p> : (
        <ul className="mt-3 divide-y text-sm">{rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center gap-2 py-2">
            <span className="w-24 shrink-0 text-gray-500">{row.created_at.slice(0, 10)}</span>
            <span className="min-w-0 flex-1">{row.school_name} {row.graduation_year} · <b>{row.initials}</b>{row.note ? ` · ‘${row.note}’` : ''}</span>
            {row.hidden ? <span className="text-gray-500">내림</span> : <button type="button" onClick={() => void hide(row.id)} className="min-h-9 rounded border border-red-300 px-2 text-red-700">내리기</button>}
          </li>
        ))}</ul>
      )}
    </section>
  )
}
