// v4 개편(2026-12-04): 화면 상단 실사 무드 사진. 모두 AI로 만든 이미지(사람·글자·실제 학교 없음)이며
// 화면에 "AI 생성 이미지"로 표기한다. public/images/mood/*.webp (폭 최대 1080px, WebP).
export const MOOD = {
  fieldSunset: { src: '/images/mood/field-sunset.webp', alt: '노을 지는 학교 운동장', width: 896, height: 1120 },
  classroom: { src: '/images/mood/classroom-sunlight.webp', alt: '햇살이 드는 빈 교실', width: 896, height: 1120 },
  yearbook: { src: '/images/mood/yearbook.webp', alt: '창가 책상 위 졸업앨범', width: 896, height: 1120 },
  cafe: { src: '/images/mood/cafe-iced-coffee.webp', alt: '카페 창가의 아이스커피', width: 896, height: 1120 },
  schoolBuilding: { src: '/images/mood/school-building.webp', alt: '아침 햇살의 학교 건물', width: 1080, height: 604 },
  hallway: { src: '/images/mood/hallway-lockers.webp', alt: '노을빛 학교 복도와 사물함', width: 896, height: 1120 },
  rooftop: { src: '/images/mood/rooftop-dusk.webp', alt: '해 질 녘 학교 옥상', width: 896, height: 1120 },
} as const
export type MoodKey = keyof typeof MOOD
