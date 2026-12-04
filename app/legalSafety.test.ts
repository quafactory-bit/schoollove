import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const privacy = readFileSync(join(process.cwd(), 'app/privacy/page.tsx'), 'utf8')
const terms = readFileSync(join(process.cwd(), 'app/terms/page.tsx'), 'utf8')
const invite = readFileSync(join(process.cwd(), 'app/invite/page.tsx'), 'utf8')
const home = readFileSync(join(process.cwd(), 'app/page.tsx'), 'utf8')
const footer = readFileSync(join(process.cwd(), 'components/Footer.tsx'), 'utf8')
const layout = readFileSync(join(process.cwd(), 'app/layout.tsx'), 'utf8')

describe('PHASE 10A public notices', () => {
  it('states the actual public-list and registration suspension', () => {
    expect(privacy).toContain('인터넷에 공개되는 개인 명단과 공개 사람 검색을 제공하지 않습니다')
    expect(privacy).toContain('별도 초대·참여 신청·운영자 승인 없이 사람 찾기를 이용할 수 있습니다')
    expect(privacy).toContain('검색 결과 수·상대 계정 ID는 반환하지 않습니다')
    // 선택 푸시 알림(v2-09)과 어긋나는 옛 문장이 돌아오지 않게 한다.
    expect(privacy).toContain('본인이 직접 켠 경우에만 브라우저 푸시로도 보냅니다')
    expect(privacy).not.toContain('외부 이메일·푸시로 발송하지 않습니다')
    expect(privacy).toContain('성인 비공개 계정은 launch 상태가 별도로 승인된 때에만 시작')
    expect(terms).toContain('인터넷에 공개되는 개인 명단과 공개 이름 검색은 제공하지 않습니다')
    expect(terms).toContain('공개 계정 launch가 승인된 경우')
    expect(terms).toContain('체크를 풀어도 학교 등록은 가능합니다')
  })

  it('documents the 19+ self-only future boundary and deletion contact', () => {
    for (const source of [privacy, terms]) {
      expect(source).toContain('만 19세 이상')
      expect(source).toContain('본인 정보')
      expect(source).toContain('schoollove.contact@gmail.com')
    }
  })

  it('does not present either notice as completed legal advice', () => {
    expect(privacy).toContain('최종 법률 검토를 대체하지 않습니다')
    expect(terms).toContain('최종 법률 검토를 대체하지 않습니다')
  })

  it('keeps the public Google-branding notice paths as rendered Next pages and links to those exact canonical paths from Home', () => {
    for (const source of [privacy, terms]) {
      expect(source).toContain('export default function')
      expect(source).not.toMatch(/notFound\(|redirect\(/)
    }
    // 정보 다이어트(2026-12-04): 홈의 개인정보 카드를 내리고, 홈을 포함한 모든 화면 공통 1줄 푸터에서 링크한다.
    expect(footer).toContain('href="/privacy"')
    expect(footer).toContain('href="/terms"')
    expect(layout).toContain('<Footer />')
    expect(home).not.toContain('개인 정보는 조심스럽게')
  })

  it('disables the former invite/share registration funnel', () => {
    expect(invite).toContain('초대 기능을 잠시 중단했습니다')
    expect(invite).not.toMatch(/navigator\.share|navigator\.clipboard|\/submit/)
  })
})
