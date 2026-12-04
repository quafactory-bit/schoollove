// v4 개편(2026-12-04): 검정 둥근 사각형 안 흰 체크. 서비스 이름 "스쿨러브"(운영자 결정, 2026-10-23의 "출석부"에서 변경).
export const BRAND_NAME = '스쿨러브'

export function BrandIcon({ size = 26 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center bg-sl-brand"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.27) }}
    >
      <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none" stroke="#ffffff" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  )
}

export default function BrandMark({ size = 26, showName = true }: { size?: number; showName?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-[19px] font-black tracking-[-0.4px] text-sl-ink">
      <BrandIcon size={size} />
      {showName ? <span>{BRAND_NAME}</span> : <span className="sr-only">{BRAND_NAME}</span>}
    </span>
  )
}
