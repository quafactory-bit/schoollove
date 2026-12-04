'use client'

import { MoodThumb } from '@/components/modern/MoodHero'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { sendFunnelEvent } from '@/lib/part2FunnelClient'
import { searchSchools, type SchoolSearchResult } from '@/lib/api/search'
import { getSchoolRosterFlags } from '@/lib/part2Public'
import type { PopularSchool } from '@/lib/part2PublicServer'
import SearchBar from './SearchBar'
import { schoolTypeLabel } from '@/lib/utils'
import { recallSchoolQuery } from '@/lib/policy/schoolJourney'
import { School, ArrowUpRight } from 'lucide-react'
import PageNav from '@/components/PageNav'
import {
  AUTOCOMPLETE_MIN_QUERY_LENGTH,
  normalizeAutocompleteQuery,
} from '@/lib/policy/schoolSearchAutocomplete'

type Status = 'idle' | 'loading' | 'ok' | 'error'

export default function SchoolSearchResults({ popular = [] }: { popular?: PopularSchool[] }) {
  const [status, setStatus] = useState<Status>('idle')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SchoolSearchResult[]>([])
  const [rosterFlags, setRosterFlags] = useState<Record<string, boolean>>({})

  // "가장 마지막으로 시작된 실행"만 결과를 반영한다. 개발 모드 React Strict Mode가
  // 마운트 useEffect를 두 번 실행해도 앞선 응답이 최신 검색 결과를 덮어쓰지 않는다.
  const executionRef = useRef(0)

  const runSearch = useCallback((raw: string) => {
    const normalized = normalizeAutocompleteQuery(raw)
    if (normalized.length < AUTOCOMPLETE_MIN_QUERY_LENGTH) {
      // 두 글자 미만(빈 문자열 포함)은 "검색어 없음" 안내와 동일하게 취급한다 — 저장
      // 단계(SearchBar)에서 이미 2글자 미만을 걸러 sessionStorage에 쓰지 않으므로, 정상
      // 사용 흐름에서는 이 분기에 도달하지 않는다. 방어적으로만 남겨둔다.
      executionRef.current += 1
      setStatus('idle')
      setQuery('')
      setResults([])
      return
    }

    const executionId = ++executionRef.current
    setQuery(normalized)
    setStatus('loading')

    searchSchools(normalized).then(
      (schools) => {
        if (executionRef.current !== executionId) return
        setResults(schools)
        setRosterFlags({})
        setStatus('ok')
        // Badges are optional: unknown schools simply show no badge.
        void getSchoolRosterFlags(schools.map((school) => school.id)).then((flags) => {
          if (executionRef.current === executionId) setRosterFlags(flags)
        })
      },
      () => {
        if (executionRef.current !== executionId) return
        setStatus('error')
      }
    )
  }, [])

  useEffect(() => {
    const saved = recallSchoolQuery()
    if (saved) runSearch(saved)
    return () => { executionRef.current += 1 }
  }, [runSearch])

  return (
    <main className="sl-search-page mx-auto max-w-content bg-white px-4 pb-8">
      <PageNav title="학교 찾기" back={false} />
      <h2 className="mb-4 mt-2 text-[28px] font-black tracking-[-0.6px] text-sl-ink">우리 학교 찾기</h2>
      <SearchBar variant="search" className="sl-search-form" initialQuery={query} onFullSearch={runSearch} />
      <p className="mt-3 rounded-lg bg-white px-4 py-3 text-xs leading-5 text-gray-500">
        학교 이름과 지역 등 공개 학교 정보를 찾아요. 가입 후 학교를 등록하고 명단 표시를 켜면 정확한 사람 찾기를 바로 이용할 수 있어요.
      </p>

      {status === 'idle' && (
        <div className="mt-8">
          {popular.length > 0 ? <section aria-labelledby="popular-schools" className="mb-8">
            <h2 id="popular-schools" className="text-[15px] font-extrabold text-sl-ink">지금 동창들이 많이 찾는 학교</h2>
            <ul className="mt-2.5 flex flex-wrap gap-2">
              {popular.map((school) => <li key={school.slug}>
                <Link href={`/school/${school.slug}`} className="schoollove-focus inline-flex h-10 items-center rounded-full border border-sl-line bg-white px-3.5 text-[14px] font-bold text-sl-ink">{school.school_name}</Link>
              </li>)}
            </ul>
          </section> : null}
          <div className="text-center">
          <p className="text-sm text-gray-500">학교 이름을 검색해보세요.</p>
          <p className="mt-1 text-xs text-gray-400">
            다른 탭에서 왔거나 임시 검색어가 사라졌다면 이곳에 다시 입력해 주세요.
          </p>
          </div>
        </div>
      )}

      {status === 'loading' && (
        <p className="mt-16 text-center text-sm text-gray-400">검색하는 중...</p>
      )}

      {status === 'error' && (
        <div className="mt-16 text-center">
          <p className="text-sm text-gray-500">지금은 검색 결과를 불러올 수 없어요.</p>
          <button
            type="button"
            onClick={() => runSearch(query)}
            className="mt-3 text-sm font-medium text-schoollove-text hover:underline"
          >
            다시 시도
          </button>
        </div>
      )}

      {status === 'ok' && results.length === 0 && (
        <div className="mt-16 text-center">
          <p className="text-sm font-medium text-gray-600">&apos;{query}&apos; 검색 결과가 없어요.</p>
          <p className="mt-1 text-xs text-gray-400">
            학교명과 지역을 다시 확인해 주세요.
          </p>
        </div>
      )}

      {status === 'ok' && results.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-sm font-semibold text-gray-500">
            &apos;{query}&apos; 검색 결과 {results.length}건
          </h2>
          <div className="space-y-2">
            {results.map((school) => (
              <Link
                key={school.id}
                href={`/school/${school.slug}`}
                onClick={() => sendFunnelEvent('school_result_selected', school.id)}
                className="schoollove-focus sl-search-result"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <MoodThumb mood="schoolBuilding" size={52} />
                  <div className="min-w-0 break-words">
                    <div className="text-sm font-medium text-gray-800">{school.school_name}</div>
                    <div className="mt-0.5 text-xs text-gray-400">
                      {school.sido} {school.sigungu} · {schoolTypeLabel(school.school_type)}
                    </div>
                  </div>
                </div>
                {rosterFlags[school.id] === true
                  ? <span className="ml-auto shrink-0 rounded-full bg-sl-bg2 px-2.5 py-1 text-[12px] font-extrabold text-sl-ink">우리 반 열림 · 들어가 보기 →</span>
                  : rosterFlags[school.id] === false
                    ? <span className="ml-auto shrink-0 rounded-full bg-white px-2.5 py-1 text-[12px] font-extrabold text-sl-ink">1대 반장 모집 중</span>
                    : <span className="sl-result-arrow"><span className="sr-only">학교 보기</span><ArrowUpRight size={18} aria-hidden="true" /></span>}
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  )
}
