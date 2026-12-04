// v4 개편 BGM. 업로더가 설명란에 무료 사용을 직접 밝힌 곡만 넣는다(2026-12-04 확인).
// 1) 잇다뮤직 「노을이 지는 시간」: "나눔 무료음원", 사용처에 출처와 링크 필수, 재가공·재업 금지, 사용 시 댓글 요청.
// 2) Keys of Moon Music 「Warm Memories」: "You can use this music track for any your project", 작가 표기 + 채널 링크.
// 제외: RyuPia 모음(곡별 출처·라이선스 없음), Kevin MacLeod 예비곡(제3자 영상).
// 재생은 YouTube 공식 IFrame Player(youtube-nocookie)로만 하고, 재생 중에는 플레이어와 출처가 화면에 보인다.
export type BgmTrack = { id: string; title: string; artist: string; credit: string; link: string; linkLabel: string }

export const BGM_TRACKS: readonly BgmTrack[] = [
  {
    id: 'aeSu_fF_JiM', title: '노을이 지는 시간', artist: 'ITDAMUSIC',
    credit: 'Song : 노을이 지는 시간 / Music by ITDAMUSIC',
    link: 'https://youtu.be/aeSu_fF_JiM', linkLabel: '공식 영상',
  },
  {
    id: 'pLjgc4udm5k', title: 'Warm Memories', artist: 'Keys of Moon Music',
    credit: 'Warm Memories by Keys of Moon Music',
    link: 'https://www.youtube.com/channel/UCWtFgusZT03fNCqtPBrhh9g', linkLabel: 'Keys of Moon Music 채널',
  },
] as const

export function nextTrackIndex(current: number, total = BGM_TRACKS.length): number {
  return total === 0 ? 0 : (current + 1) % total
}
