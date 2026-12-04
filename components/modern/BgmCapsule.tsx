'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { BGM_TRACKS, nextTrackIndex } from '@/lib/bgmTracks'

// v4 개편 PART 3: 인스타 노트 스타일 BGM 미니 캡슐.
// - 기본 정지. ▶를 누르기 전에는 YouTube에 아무 요청도 보내지 않는다(쿠키 줄인 youtube-nocookie 사용).
// - 오디오만 숨겨 틀지 않는다: 재생 중에는 공식 YouTube 플레이어(200px 이상)와 출처가 캡슐 아래에 펼쳐져 보인다.
//   펼친 창을 닫으면 재생도 멈춘다.
// - ⏭ 로 다음 곡. 출처 표기는 업로더가 요구한 그대로.
type YTPlayer = { playVideo(): void; pauseVideo(): void; loadVideoById(id: string): void; destroy(): void }
type YTNamespace = { Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer }
type YTWindow = Window & { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void }

let apiPromise: Promise<YTNamespace> | null = null
function loadYouTubeApi(): Promise<YTNamespace> {
  const w = window as YTWindow
  if (w.YT?.Player) return Promise.resolve(w.YT)
  if (apiPromise) return apiPromise
  apiPromise = new Promise((resolve, reject) => {
    const previous = w.onYouTubeIframeAPIReady
    w.onYouTubeIframeAPIReady = () => { previous?.(); if (w.YT) resolve(w.YT) }
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    script.onerror = () => { apiPromise = null; reject(new Error('YT_API_UNAVAILABLE')) }
    document.head.appendChild(script)
  })
  return apiPromise
}

export default function BgmCapsule({ className = '' }: { className?: string }) {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const host = useRef<HTMLDivElement>(null)
  const player = useRef<YTPlayer | null>(null)
  const track = BGM_TRACKS[index]

  useEffect(() => () => { player.current?.destroy(); player.current = null }, [])

  const start = useCallback(async (trackIndex: number) => {
    setError('')
    setOpen(true)
    try {
      const YT = await loadYouTubeApi()
      const id = BGM_TRACKS[trackIndex].id
      if (player.current) { player.current.loadVideoById(id); setPlaying(true); return }
      if (!host.current) return
      const mount = document.createElement('div')
      host.current.replaceChildren(mount)
      player.current = new YT.Player(mount, {
        host: 'https://www.youtube-nocookie.com',
        width: '100%', height: '200', videoId: id,
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1 },
        events: {
          onReady: (event: { target: YTPlayer }) => { event.target.playVideo(); setPlaying(true) },
          onStateChange: (event: { data: number }) => {
            if (event.data === 0) { const next = nextTrackIndex(trackIndex); setIndex(next); player.current?.loadVideoById(BGM_TRACKS[next].id) }
            if (event.data === 1) setPlaying(true)
            if (event.data === 2) setPlaying(false)
          },
          onError: () => setError('이 곡을 지금 재생할 수 없어요. 다음 곡을 눌러 보세요.'),
        },
      })
    } catch { setError('음악 플레이어를 불러오지 못했어요.') }
  }, [])

  function toggle() {
    if (playing) { player.current?.pauseVideo(); setPlaying(false); return }
    if (player.current) { player.current.playVideo(); setPlaying(true); setOpen(true); return }
    void start(index)
  }
  function next() {
    const n = nextTrackIndex(index)
    setIndex(n)
    if (player.current || playing) void start(n)
  }
  function close() {
    player.current?.pauseVideo(); setPlaying(false); setOpen(false)
  }

  return (
    <div className={`max-w-[300px] ${className}`}>
      <div className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/90 py-1 pl-3 pr-1 text-[12.5px] font-semibold text-sl-ink shadow-sm backdrop-blur">
        <span aria-hidden="true">♪</span>
        <button type="button" onClick={() => setOpen((value) => !value)} className="schoollove-focus min-w-0 truncate text-left" aria-expanded={open} aria-label={`지금 곡: ${track.title} — ${track.artist}. 플레이어와 출처 ${open ? '접기' : '펼치기'}`}>
          {track.title} · <span className="text-sl-ink2">{track.artist}</span>
        </button>
        <button type="button" onClick={toggle} aria-label={playing ? '일시정지' : '재생'} className="schoollove-focus inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sl-ink text-[11px] text-white">{playing ? '❚❚' : '▶'}</button>
        <button type="button" onClick={next} aria-label="다음 곡" className="schoollove-focus inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] text-sl-ink">⏭</button>
      </div>
      <div hidden={!open} className="mt-2 w-[300px] max-w-[calc(100vw-56px)] overflow-hidden rounded-2xl bg-white p-2 text-sl-ink shadow-lg">
        <div ref={host} className="min-h-[200px] overflow-hidden rounded-xl bg-black" />
        <p className="mt-2 px-1 text-[11.5px] leading-[1.5] text-sl-ink2">
          {track.credit} · <a href={track.link} target="_blank" rel="noopener noreferrer" className="underline">{track.linkLabel}</a>
        </p>
        {error ? <p role="status" className="mt-1 px-1 text-[11.5px] text-[#ff3040]">{error}</p> : null}
        <button type="button" onClick={close} className="schoollove-focus mt-1 min-h-9 w-full rounded-full bg-sl-bg2 text-[12.5px] font-bold">닫고 멈추기</button>
      </div>
    </div>
  )
}
