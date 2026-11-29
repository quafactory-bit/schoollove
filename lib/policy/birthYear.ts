import type { SchoolType } from '@/types/school'

// Part 2 UX: "출생연도로 자동 계산". Korean school year (3월 입학, 2월 졸업) for people born March–December:
// 초 8살 입학 → 출생연도+13, 중 → +16, 고 → +19. 1~2월생(빠른년생)은 1년 빠를 수 있어 안내 문구로 알린다.
// 대학·전문대학은 학업 기간이 달라 계산하지 않는다.
const BIRTH_TO_GRADUATION: Partial<Record<SchoolType, number>> = { elementary: 13, middle: 16, high: 19 }

export function graduationYearFromBirthYear(schoolType: SchoolType | null | undefined, birthYear: number): number | null {
  if (!schoolType || !Number.isInteger(birthYear)) return null
  const offset = BIRTH_TO_GRADUATION[schoolType]
  return offset === undefined ? null : birthYear + offset
}

export function supportsBirthYearHelper(schoolType: SchoolType | null | undefined): boolean {
  return Boolean(schoolType && BIRTH_TO_GRADUATION[schoolType] !== undefined)
}

/** Adults only (만 19세 이상): birth years from 1935 to (this year − 19), newest first. */
export function birthYearOptions(now = new Date()): number[] {
  const max = now.getFullYear() - 19
  return Array.from({ length: max - 1935 + 1 }, (_, index) => max - index)
}

export const BIRTH_YEAR_NOTE = '1~2월생(빠른년생)이면 한 해 빠를 수 있어요. 결과를 확인해 주세요.'
