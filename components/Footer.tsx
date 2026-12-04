import Link from 'next/link'

// 정보 다이어트(2026-12-04): 화면마다 반복되던 개인정보 안내 카드 대신, 모든 화면 맨 아래 1줄 요약 + 링크 1줄.
// '무광고'는 운영자 요청(2026-11-29)으로 쓰지 않는다.
export const FOOTER_SUMMARY = '1인 제작 · 인스타는 서로 수락할 때만 공개 · 만 19세 이상'

export default function Footer() {
  return (
    <footer className="mt-10 border-t border-sl-line bg-white">
      <div className="mx-auto max-w-content px-4 py-4 text-center text-[12px] text-sl-ink3">
        <p className="break-keep">{FOOTER_SUMMARY}</p>
        <p className="mt-1 flex flex-wrap items-center justify-center gap-x-2 font-semibold text-sl-ink2">
          <Link href="/privacy" className="inline-flex min-h-11 items-center">개인정보처리방침</Link>
          <span aria-hidden="true">·</span>
          <Link href="/terms" className="inline-flex min-h-11 items-center">이용약관</Link>
          <span aria-hidden="true">·</span>
          <Link href="/contact" className="inline-flex min-h-11 items-center">문의·삭제 요청</Link>
          <span aria-hidden="true">·</span>
          <span className="text-schoollove-text">© 2026 스쿨러브</span>
        </p>
      </div>
    </footer>
  )
}
