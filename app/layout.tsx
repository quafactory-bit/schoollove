import type { Metadata, Viewport } from 'next'
import './globals.css'
// v2-07: v1 게임 스타일(game.css·scenes.css·fantasy.css)은 파일만 남기고 불러오지 않는다.
import { Providers } from './providers'
import { ConnectionNotificationProvider } from '@/components/ConnectionNotificationProvider'
import Footer from '@/components/Footer'
import TabBar from '@/components/TabBar'
import PrivacySafeAnalytics from '@/components/PrivacySafeAnalytics'
import FunnelTracker from '@/components/FunnelTracker'
import ServiceWorkerRegister from '@/components/pwa/ServiceWorkerRegister'
import Script from 'next/script'
import { chalkFont } from '@/lib/fonts'

export const viewport: Viewport = {
  themeColor: '#FFFFFF',
  width: 'device-width',
  initialScale: 1,
}

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://www.schoollove.kr'),
  title: {
    default: '출석부 - 기억 속 친구의 인스타그램주소 찾기',
    template: '%s | 출석부',
  },
  description: '학교와 졸업연도로 같은 기수 출석부를 보고, 서로 수락하면 인스타그램 주소를 교환해요.',
  // 링크 미리보기: 기본 이미지는 app/opengraph-image.tsx(파일 규칙)로 붙는다.
  openGraph: { siteName: '출석부', locale: 'ko_KR', type: 'website' },
  twitter: { card: 'summary_large_image' },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: '출석부',
  },
  formatDetection: { telephone: false },
  verification: {
    other: {
      'naver-site-verification': [
        '73076bec23ea237533a3dcee3e0e9a27c743e249',
        '8f7bff53dc148b7cd36104080a3bcac3e5fde0e1',
      ],
    },
  },
  icons: {
    icon: '/icons/icon-v2-192.png',
    apple: '/icons/apple-touch-icon-v2.png',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={chalkFont.variable}>
      <head>
        {/* v2-08: 설치 시트 이벤트를 일찍 잡아 두고(브라우저 자체 설치 띠는 막음), 가입 직후 설치 안내 화면에서만 쓴다. */}
        <Script id="sl-install-capture" strategy="beforeInteractive">{`window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__slInstallPrompt=e;});`}</Script>
      </head>
      <body className="antialiased">
        <Providers>
          <ConnectionNotificationProvider>
            {/* 하단 고정 탭 바(56px + 안전 영역)에 내용이 가리지 않게 여백을 둔다. */}
            <div style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>
              {children}
              <Footer />
            </div>
            <TabBar />
          </ConnectionNotificationProvider>
        </Providers>
        <ServiceWorkerRegister />
        <FunnelTracker />
        <PrivacySafeAnalytics />
      </body>
    </html>
  )
}
