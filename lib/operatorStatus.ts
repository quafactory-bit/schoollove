// Part 2 UX: "사장님 운영 중" one-line widget under the trust badge. Edit these two values when you ship.
// Keep the message to things that are actually live on the site.
export const OPERATOR_STATUS = {
  updatedAt: '2026-11-29',
  message: '서로 수락하면 인스타 주소가 바로 열리도록 바꿨어요!',
} as const

export function formatOperatorDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? `${Number(match[2])}월 ${Number(match[3])}일` : value
}
