import Link from 'next/link'
import type { HomeAttendance as HomeAttendanceData } from '@/lib/part2Public'

// Part 2 P1 → UX(2026-11-26): LIVE 티커와 "최근 7일 출석 N명"은 홈 상단 1줄 티커·100개 학교 게이지로 옮겼다.
// 여기에는 출석 열기 TOP 5만 남긴다. 실제 집계만, 점수·레벨 없음, 이름·인스타 없음.
// DB가 최근 7일 출석 5건 미만이면 visible:false를 돌려주고, 이때 영역 전체를 그리지 않는다.
export default function HomeAttendance({ data }: { data: HomeAttendanceData }) {
  if (!data.visible || data.top.length === 0) return null
  return (
    <section aria-labelledby="home-top" className="mt-6 rounded-2xl bg-[#14532d] px-4 py-4 text-[#fcfaf5]">
      <div className="rounded-xl bg-[#fcfaf5] px-3 py-3 text-[#14532d]">
        <h2 id="home-top" className="text-[14px] font-black">출석부가 많이 열린 학교 TOP {data.top.length}</h2>
        <ol className="mt-1.5">
          {data.top.map((row, index) => (
            <li key={row.slug}>
              <Link href={`/school/${encodeURIComponent(row.slug)}`} className="schoollove-focus flex h-10 items-center gap-2 text-[14.5px] font-bold">
                <span className="w-5 text-center font-black text-[#d97706]">{index + 1}</span>
                <span className="min-w-0 flex-1 truncate">{row.school_name}</span>
                <span className="shrink-0 font-black text-[#16a34a]">{row.count}명</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
