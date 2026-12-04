import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8')
const client = read('app/connections/ConnectionsClient.tsx')
const provider = read('components/ConnectionNotificationProvider.tsx')
const badge = read('components/ConnectionNotificationBadge.tsx')
const tabBar = read('components/TabBar.tsx')
const desktopNav = read('components/DesktopNav.tsx')
const exportSource = read('lib/dataExport.ts')

describe('connection notifications product contract', () => {
  it('uses app-only copy and destinations without identity or private-data fields', () => {
    // Part 2 UX(2026-11-26): 용어 통일 — '인스타 친구 신청' / '수락하고 인스타 보기'.
    expect(client).toContain("request_received: '새 인스타 친구 신청이 왔어요.'")
    expect(client).toContain("request_reminded: '받은 인스타 친구 신청이 다시 알려졌어요.'")
    expect(client).toContain("request_accepted: '인스타 친구 신청이 수락됐어요. 서로의 인스타를 확인해 보세요.'")
    expect(client).toContain('수락하고 인스타 보기')
    expect(client).toContain('수락하면 서로의 인스타그램 주소가 공개돼요.')
    expect(client).not.toMatch(/새 안부|안부 수락/)
    expect(client).toContain("return type === 'request_accepted' ? 'connected' : 'received'")
    // v2-06: 알림 탭에서 '서로 수락한 친구' 섹션이 받은 요청보다 앞으로 왔다. 알림 영역은 그 섹션 전까지다.
    const notificationSection = client.slice(client.indexOf('const notificationCopy'), client.indexOf('<section id="connected"'))
    expect(notificationSection).not.toMatch(/senderName|displayName|schoolName|graduation|instagram|message/i)
  })

  it('loads on mount and refreshes once after a local read event, with no polling or realtime subscription', () => {
    expect(provider).toContain("/api/connections/notifications/summary")
    expect(provider).toContain("window.addEventListener('connection-notifications-changed', loadUnreadCount)")
    expect(client).toContain("window.dispatchEvent(new Event('connection-notifications-changed'))")
    expect(provider).toContain('}, [pathname, shouldLoad])')
    expect(provider).not.toMatch(/setInterval|realtime|Notification\.requestPermission|serviceWorker|websocket/i)
    expect(client).toContain('await loadConnectionFeed()')
    expect(read('app/connections/connectionFeed.ts')).toContain("fetch('/api/connections/notifications')")
    expect(client).not.toMatch(/notifications[\s\S]*\/messages|notifications[\s\S]*instagram/i)
  })

  it('renders the connection nav badge only for a non-zero unread count', () => {
    expect(badge).toContain('if (!unreadCount) return null')
    expect(badge).toContain("unreadCount > 9 ? '9+' : String(unreadCount)")
    expect(tabBar).toContain("label: '종례 알림'")
    expect(tabBar).toContain('dot && unreadCount ?')
    expect(desktopNav).toContain('내 연결')
  })

  it('adds only event type and timestamps to the owner export', () => {
    const notificationExport = exportSource.match(/\.from\('notifications'\)\.select\('([^']+)'\)/)?.[1]
    expect(notificationExport).toBe('kind,created_at,read_at')
    expect(exportSource).toContain(".eq('in_app_visible',true).not('request_id','is',null)")
    expect(exportSource).toContain("event_type: kind === 'connection_request' ? 'request_received'")
    expect(notificationExport).not.toMatch(/request_id|user_id/)
  })
})
