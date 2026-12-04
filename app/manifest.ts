import type { MetadataRoute } from 'next'

// v4 개편(2026-12-04): 서비스명 스쿨러브, 아이콘은 검정 + 흰 체크(-v3 새 파일. v2 초록 아이콘 파일은 되돌리기용으로 남김).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: '스쿨러브',
    short_name: '스쿨러브',
    description: '학교와 졸업연도로 우리 반 동창을 찾고, 서로 수락하면 인스타그램 주소를 교환해요.',
    start_url: '/account',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#0a0a0a',
    lang: 'ko',
    categories: ['social'],
    icons: [
      { src: '/icons/icon-v3-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-v3-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-v3-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
