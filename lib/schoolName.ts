// Browser-safe copy of the short school name rule used in push payloads (lib/push/contracts.ts imports node:crypto).
export function shortSchoolName(schoolName: string): string {
  return schoolName.trim()
    .replace(/고등학교$/, '고')
    .replace(/중학교$/, '중')
    .replace(/초등학교$/, '초')
}
