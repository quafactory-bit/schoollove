import { Gaegu } from 'next/font/google'

// Part 2 UX (2026-11-26): chalk handwriting only for initials/notes inside the green chalkboards.
// Self-hosted by next/font at build time (no request to Google from visitors). display: swap keeps
// Pretendard visible while it loads, and preload is off so only the unicode-range slices a page
// actually uses are downloaded (Korean subsetting by unicode-range).
export const chalkFont = Gaegu({
  weight: ['400', '700'],
  display: 'swap',
  preload: false,
  variable: '--font-chalk',
  fallback: ['Pretendard Variable', 'Pretendard', 'system-ui', 'sans-serif'],
})
