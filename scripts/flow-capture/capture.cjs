// 고객 흐름 캡처(가입 → 최종 단계). 실제 Next 빌드 + 로컬 가짜 Supabase 서버만 사용한다.
// Google·원격 DB·실제 계정에는 접속하지 않는다. 로그인 쿠키·브로커 키는 실행할 때마다 새로 만든 가짜 값이다.
// 결과 PNG는 artifacts/flow-capture/ (git 제외 폴더)에 저장된다.
// 실행: node scripts/flow-capture/capture.cjs [--skip-build]
const { chromium } = require('@playwright/test')
const { execFileSync, spawn } = require('node:child_process')
const { createServer } = require('node:http')
const crypto = require('node:crypto')
const fs = require('node:fs'), path = require('node:path')

const origin = 'http://localhost:3147', api = 'http://127.0.0.1:3146'
const folder = path.resolve('artifacts/flow-capture')
const rand = () => crypto.randomBytes(32).toString('base64url')
const jwk = Buffer.from(JSON.stringify(crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ format: 'jwk' }))).toString('base64url')
const env = {
  ...process.env, NODE_ENV: 'production',
  NEXT_PUBLIC_SUPABASE_URL: api, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'local-public-fixture', SUPABASE_SERVICE_ROLE_KEY: 'local-server-fixture',
  NEXT_PUBLIC_SITE_URL: origin, NEXT_PUBLIC_SITE_DOMAIN: '', VERCEL_ENV: 'preview',
  UPSTASH_REDIS_REST_URL: api, UPSTASH_REDIS_REST_TOKEN: 'local-limiter-fixture', ADMIN_PASSWORD: 'local-admin-fixture',
  SCHOOLLOVE_SOCIAL_BROKER_EXPOSURE: 'preview',
  SCHOOLLOVE_GOOGLE_CLIENT_ID: 'local-fixture', SCHOOLLOVE_GOOGLE_CLIENT_SECRET: 'local-fixture', SCHOOLLOVE_SUPABASE_GOOGLE_CLIENT_SECRET: 'local-fixture',
  SCHOOLLOVE_SOCIAL_BROKER_UPSTREAM_CONTINUATION_KEY_V1: rand(), SCHOOLLOVE_SOCIAL_BROKER_BROWSER_SESSION_KEY_V1: rand(),
  SCHOOLLOVE_SOCIAL_BROKER_UPSTREAM_PKCE_KEY_V1: rand(), SCHOOLLOVE_SOCIAL_BROKER_DOWNSTREAM_NONCE_KEY_V1: rand(),
  SCHOOLLOVE_SOCIAL_BROKER_SUBJECT_KEY_K01: rand(), SCHOOLLOVE_RECOVERY_EMAIL_HMAC_KEY_V1: rand(),
  SCHOOLLOVE_RECOVERY_EMAIL_ENCRYPTION_KEY_V1: rand(), SCHOOLLOVE_RECOVERY_OTP_MAC_KEY_V1: rand(),
  SCHOOLLOVE_RECOVERY_RESEND_API_KEY: 'local-fixture', SCHOOLLOVE_RECOVERY_EMAIL_FROM: 'local@example.test',
  SCHOOLLOVE_SOCIAL_BROKER_OIDC_SIGNING_PRIVATE_JWK_V1: jwk,
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

const userId = '00000000-0000-4000-8000-00000000u001'.replace('u', 'a')
const base = { school_type: 'high', sido: '서울', sigungu: '서초구', address: '', school_code: '', created_at: '2026-01-01T00:00:00Z' }
const school = { id: '00000000-0000-4000-8000-000000000021', school_name: '서울서초고등학교', slug: 'seocho-high', ...base }
const schools = [school, { id: '00000000-0000-4000-8000-000000000022', school_name: '서울반포고등학교', slug: 'banpo-high', ...base }]
const profile = { id: '00000000-0000-4000-8000-0000000000b1', owner_user_id: userId, display_name: '김민수', instagram_handle: 'minsu.kim', profile_photo_url: null, introduction: null, profile_visibility: 'private', status: 'active', created_at: '2026-11-20T00:00:00Z', updated_at: '2026-11-20T00:00:00Z' }
const membership = { id: '00000000-0000-4000-8000-0000000000c1', school_id: school.id, graduation_year: 2008, class_number: null, class_history: [], school: { id: school.id, school_name: school.school_name, school_type: 'high', sido: '서울', sigungu: '서초구', slug: school.slug } }
const roster = ['김민수', '이지은', '박서진', '최우현', '정하늘'].map((display_name) => ({ display_name, graduation_year: 2008, class_history: [] }))
const friendId = '00000000-0000-4000-8000-0000000000b2'
// new(가입 전) → registered(가입 직후, 2008년에 혼자) → friends(며칠 뒤 동창 4명 합류) → connected(이지은과 서로 수락)
let phase = 'new'
const homeLive = {
  ticker: [
    { kind: 'checked_in', school_name: '서울서초고등학교', slug: 'seocho-high', graduation_year: 2010, time: 'just_now' },
    { kind: 'chalkboard_written', school_name: '서울반포고등학교', slug: 'banpo-high', graduation_year: 2008, time: 'today' },
    { kind: 'roster_viewed', school_name: '서울서초고등학교', slug: 'seocho-high', graduation_year: 2005, time: 'today' },
  ],
  open_schools: 12,
  chalkboard: [
    { school_name: '서울반포고등학교', slug: 'banpo-high', graduation_year: 2008, initials: '박ㅈ현', note: '3반 반장 기억나?' },
    { school_name: '서울서초고등학교', slug: 'seocho-high', graduation_year: 2005, initials: 'ㅇㅅㅁ', note: null },
  ],
  chips: [
    { school_name: '서울서초고등학교', slug: 'seocho-high', has_roster: true },
    { school_name: '서울반포고등학교', slug: 'banpo-high', has_roster: false },
  ],
}

const json = (value) => JSON.stringify(value)
function table(name) {
  const done = phase !== 'new'
  switch (name) {
    case 'adult_eligibility_records': return done ? [{ id: 'e1' }] : []
    case 'consent_records': return done ? ['terms', 'privacy_collection', 'adult_confirmation', 'private_by_default'].map((consent_type) => ({ consent_type })) : []
    case 'private_profiles': return done ? [profile] : []
    case 'profile_school_memberships': return done ? [membership] : []
    case 'school_roster_consents': return done ? [{ membership_id: membership.id, withdrawn_at: null }] : []
    case 'schools': return schools
    case 'connections': return phase === 'connected' ? [{ id: 'c1', user_low_id: userId, user_high_id: friendId, status: 'active', connected_at: '2026-11-29T03:00:00Z' }] : []
    default: return []
  }
}

let server, next, browser
const shots = []
async function run() {
  try {
    server = createServer(async (req, res) => {
      const headers = { 'content-type': 'application/json', 'access-control-allow-origin': origin, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PATCH,OPTIONS' }
      if (req.method === 'OPTIONS') { res.writeHead(204, headers); res.end(); return }
      let raw = ''; for await (const chunk of req) raw += chunk
      const url = new URL(req.url, api), fn = url.pathname.split('/').pop()
      const respond = (value, status = 200) => { res.writeHead(status, headers); res.end(json(value)) }
      if (url.pathname === '/auth/v1/user') return respond({ id: userId, aud: 'authenticated', role: 'authenticated', email: 'local@example.test', app_metadata: {}, user_metadata: {}, created_at: '2026-11-20T00:00:00Z' })
      if (!url.pathname.startsWith('/rest/v1/')) return respond({ result: [79, 80] })
      const input = raw ? JSON.parse(raw) : {}
      if (url.pathname.startsWith('/rest/v1/rpc/')) {
        if (fn === 'get_public_account_launch_state') return respond([{ state: 'open', registration_enabled: true, private_profile_enabled: true, school_membership_enabled: true, emergency_stopped: false }])
        if (fn === 'search_schools_v2' || fn === 'search_schools_with_activity') return respond(schools)
        if (fn === 'school_year_counts_v2') return respond(input.p_school_id !== school.id ? [] : phase === 'new' ? [{ graduation_year: 2010, count: 4 }, { graduation_year: 2005, count: 1 }] : [{ graduation_year: 2010, count: 4 }, { graduation_year: 2008, count: phase === 'registered' ? 1 : 5 }, { graduation_year: 2005, count: 1 }])
        if (fn === 'part2_home_live') return respond(homeLive)
        if (fn === 'part2_year_masked_preview_v2') return respond(input.p_year !== 2010 ? [] : [{ masked_name: '이O은', tags: ['직장인'], note: '다들 보고 싶다!' }, { masked_name: '박O진', tags: [], note: null }, { masked_name: '최O현', tags: ['육아 중'], note: null }, { masked_name: '정O늘', tags: [], note: null }])
        if (fn === 'part2_school_roster_flags') return respond((input.p_school_ids ?? []).map((id) => ({ school_id: id, has_roster: id === school.id })))
        if (fn === 'part2_home_attendance') return respond({ visible: true, recent_total: 6, ticker: [{ school_name: school.school_name, slug: school.slug, graduation_year: 2008, count: 2 }, { school_name: school.school_name, slug: school.slug, graduation_year: 2005, count: 1 }], top: [{ school_name: school.school_name, slug: school.slug, count: 6 }] })
        if (fn === 'part2_popular_schools') return respond(schools.map(({ school_name, slug }) => ({ school_name, slug })))
        if (fn === 'part2_get_public_summons') return respond([{ school_name: school.school_name, school_slug: school.slug, graduation_year: 2008, target_name: '홍길동' }])
        if (fn === 'get_school_member_roster') return respond(phase === 'registered' ? roster.slice(0, 1) : roster)
        if (fn === 'public_account_access_active' || fn === 'public_account_feature_enabled' || fn === 'has_current_adult_access') return respond(true)
        if (fn === 'has_beta_feature_access' || fn === 'has_beta_onboarding_access') return respond(false)
        if (fn.startsWith('record_') || fn.startsWith('part2_record')) return respond(true)
        return respond({ code: 'LOCAL_FIXTURE_UNAVAILABLE' }, 503)
      }
      let rows = table(fn)
      const owners = url.searchParams.get('owner_user_id')
      if (fn === 'private_profiles' && owners?.startsWith('in.')) rows = owners.includes(friendId) ? [{ owner_user_id: friendId, display_name: '이지은' }] : []
      const slug = url.searchParams.get('slug'); if (fn === 'schools' && slug) rows = rows.filter((s) => 'eq.' + s.slug === slug)
      const sid = url.searchParams.get('id'); if (fn === 'schools' && sid?.startsWith('eq.')) rows = rows.filter((s) => 'eq.' + s.id === sid)
      if ((req.headers.accept ?? '').includes('vnd.pgrst.object')) return rows.length ? respond(rows[0]) : respond({ code: 'PGRST116' }, 406)
      respond(rows)
    })
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(3146, '127.0.0.1', resolve) })
    // 가짜 서버 단계 전환은 스크립트 안에서 변수로 직접 바꾼다.

    if (!process.argv.includes('--skip-build')) execFileSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], { env, stdio: 'inherit', windowsHide: true, timeout: 900000 })
    next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '3147', '-H', '127.0.0.1'], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    const serverLog = []; next.stdout.on('data', (d) => serverLog.push(String(d))); next.stderr.on('data', (d) => serverLog.push(String(d)))
    let started = false
    for (let i = 0; i < 80; i++) { try { if ((await fetch(origin)).status === 200) { started = true; break } } catch {} await pause(500) }
    if (!started) throw new Error('next start not ready\n' + serverLog.join(''))

    browser = await chromium.launch({ channel: 'chrome', headless: true })
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    })
    await context.route(/^https?:\/\/(?!localhost:3147|127\.0\.0\.1:3146)/, (route) => route.abort())
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    fs.mkdirSync(folder, { recursive: true })
    const shot = async (name, title, full = true) => {
      await pause(400)
      await page.screenshot({ path: path.join(folder, name + '.png'), fullPage: full })
      shots.push({ file: name + '.png', title, url: page.url().replace(origin, '') })
      console.log('SHOT', name, page.url().replace(origin, ''))
    }
    const go = async (p) => { await page.goto(origin + p); await page.waitForLoadState('networkidle').catch(() => {}) }

    // ── 1. 로그인 전: 발견 ─────────────────────────
    await go('/?ref=threads'); await shot('01-home', '홈 (SNS에서 유입)')
    await page.getByRole('combobox', { name: '학교 이름 찾기' }).fill('서초고'); await page.keyboard.press('Enter')
    await page.waitForURL('**/search', { timeout: 15000 }); await page.waitForLoadState('networkidle').catch(() => {})
    await pause(1200); await shot('03-search-results', '홈에서 검색 → 바로 검색 결과')
    await go('/school/seocho-high'); await shot('04-school', '학교 페이지 (졸업연도 고르기)')
    await go('/school/seocho-high/2010'); await shot('05-year-preview', '기수 페이지 (가린 이름 미리보기)')
    // 가입자가 없는 졸업연도: 칠판에 초성·한마디 적기(브라우저에만 저장)
    await go('/school/seocho-high/2008'); await shot('05c-year-empty', '기수 페이지 (아직 가입자 없음)')
    await page.getByLabel('찾는 친구 초성').fill('김ㅇ수'); await page.getByLabel(/한마디/).fill('반가워! 잘 지내?')
    await page.getByRole('button', { name: '방명록에 남기기' }).click()
    await page.getByText('방명록에 남겼어요 ✓').waitFor({ timeout: 10000 })
    await shot('05e-chalkboard-done', '방명록에 남기기 완료')
    await go('/summons/0123456789ab'); await shot('05b-summons', '[곁가지] 지명 소환장 링크로 들어온 경우')
    await go('/school/seocho-high/2008')
    await page.getByRole('button', { name: 'Google로 1대 반장 등교하기' }).click()
    await page.waitForURL('**/login**', { timeout: 15000 }); await page.waitForLoadState('networkidle').catch(() => {})
    await shot('06-login', 'Google 로그인')

    // ── 2. 로그인 후: 가입 ─────────────────────────
    const fakeJwt = ['e30', Buffer.from(json({ sub: userId, exp: Math.floor(Date.now() / 1000) + 86400 })).toString('base64url'), 'sig'].join('.')
    await context.addCookies([{ name: 'sl_user_access', value: fakeJwt, url: origin }, { name: 'sl_user_refresh', value: 'local-fixture', url: origin }])
    await context.route('**/api/onboarding**', (r) => r.fulfill({ json: { state: { stage: 'adult_required', adultReady: false, consentsReady: false, profileReady: false, schoolReady: false, complete: false } } }))
    for (const p of ['eligibility', 'consents', 'profile', 'memberships']) {
      await context.route(`**/api/account/${p}`, (r) => r.request().method() === 'POST' ? r.fulfill({ status: p === 'memberships' ? 201 : 200, json: {} }) : r.fallback())
    }
    await context.route('**/api/part2/chalkboard-posts', (r) => r.request().method() === 'POST' ? r.fulfill({ status: 201, json: { saved: true } }) : r.fulfill({ json: { posts: [] } }))
    await go('/onboarding'); await page.getByText('변경').first().waitFor({ timeout: 10000 }).catch(() => {})
    await shot('07-signup-empty', '가입 한 화면 (학교·연도 한 줄로 접힘)')
    await page.getByLabel('우리 반에 보일 이름').fill('김민수')
    await page.getByLabel('생년월일').fill('1989-05-01')
    await page.getByRole('checkbox', { name: /모두 동의하기/ }).check()
    await page.getByRole('checkbox', { name: /홈 화면 방명록에도 보여 주기/ }).check().catch(() => console.log('NO_CHALK_CONSENT'))
    await shot('08-signup-filled', '가입 한 화면 (입력 완료)')
    phase = 'registered'
    await page.getByRole('button', { name: '등록하고 우리 반 보기' }).click()
    await page.waitForURL('**/onboarding/installed', { timeout: 20000 }); await page.waitForLoadState('networkidle').catch(() => {})
    await shot('09-install', '홈 화면에 추가 안내')

    // ── 3. 가입 후: 출석부와 인스타 교환 ─────────────
    await context.route('**/api/connections/notifications/summary', (r) => r.fulfill({ json: { unreadCount: phase === 'friends' ? 1 : 0 } }))
    await context.route(/\/api\/part2\/chalkboard\?/, (r) => r.fulfill({ json: { board: phase === 'registered' ? { locked: true, members: 1, needed: 3 } : { locked: false, members: 5, needed: 3, entries: [{ display_name: '이지은', tags: ['직장인'], note: '다들 보고 싶다!' }, { display_name: '최우현', tags: ['육아 중'], note: null }] } } }))
    await context.route('**/api/account/status-tags', (r) => r.fulfill({ json: { status: { tags: ['직장인'], note: null, show_on_school_page: false } } }))
    await context.route('**/api/summons/own', (r) => r.fulfill({ json: { summons: [] } }))
    await context.route('**/api/connections/search', (r) => r.fulfill({ json: { state: 'match_available', matchToken: 'local-fixture' } }))
    await go('/account'); await shot('10a-roster-alone', '우리 반 (혼자일 때 · 1대 반장)')
    phase = 'friends'
    let photoUp = false
    const photoList = () => [
      ...(photoUp ? [{ id: 'p0', url: origin + '/images/mood/rooftop-dusk.webp', displayName: '김민수', graduationYear: 2008, expiresAt: new Date(Date.now() + 7 * 864e5 - 6e4).toISOString(), mine: true, caption: '오늘 하늘 너무 예쁘다' }] : []),
      { id: 'p1', url: origin + '/images/mood/cafe-iced-coffee.webp', displayName: '이지은', graduationYear: 2008, expiresAt: new Date(Date.now() + 5 * 864e5).toISOString(), mine: false, caption: '퇴근하고 한 잔' },
    ]
    await context.route('**/api/part2/instant-photo**', (r) => r.request().method() === 'POST' ? (photoUp = true, r.fulfill({ status: 201, json: { ok: true } })) : r.fulfill({ json: { photos: photoList() } }))
    await go('/account'); await shot('10-roster', '우리 반 (동창들이 들어온 뒤)')
    // 탭 1 우리 반 명단: 인스타 친구 신청 → 하단 1줄 액션 바의 가정통신문 만들기(입력 창)
    const requestButton = page.getByRole('button', { name: '인스타 친구 신청' }).first()
    await context.route('**/api/connections/requests', (r) => r.request().method() === 'POST' ? r.fulfill({ status: 201, json: {} }) : r.fallback())
    if (await requestButton.count()) { await requestButton.click(); await pause(600); await shot('11-request-sent', '인스타 친구 신청 보냄', false) }
    else console.log('NO_REQUEST_BUTTON')
    await page.getByRole('button', { name: '가정통신문 만들기' }).click()
    await page.getByRole('dialog').waitFor({ timeout: 10000 })
    await pause(400); await shot('10f-summons-modal', '가정통신문 만들기 (버튼 1개 → 입력 창)', false)
    await page.getByRole('button', { name: '닫기' }).click()
    // 탭 2 방명록 · 1컷: 오늘의 1컷(사진 고르기 → 미리보기·한마디·삭제 시간 → 등록하기) → 반 방명록 → 내 근황 수정(접힘)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.getByRole('tab', { name: '방명록 · 1컷' }).click()
    await pause(800); await shot('10e-guestbook-tab', '우리 반 · 방명록 · 1컷 탭')
    const photoSection = page.locator('section[aria-labelledby="instant-photos"]')
    await photoSection.scrollIntoViewIfNeeded()
    await photoSection.locator('input[type=file]').setInputFiles(path.resolve('artifacts/test-photos/test-phone-photo.jpg'))
    await page.getByText('이 사진으로 등록할까요?').waitFor({ timeout: 20000 })
    await photoSection.locator('textarea').fill('오늘 하늘 너무 예쁘다')
    await pause(300)
    await photoSection.screenshot({ path: path.join(folder, '10c-photo-draft.png') })
    shots.push({ file: '10c-photo-draft.png', title: '오늘의 1컷: 미리보기·한마디·삭제 시간', url: '/account' }); console.log('SHOT 10c-photo-draft')
    await photoSection.getByRole('button', { name: '등록하기' }).click()
    await page.getByText(/등록했어요/).waitFor({ timeout: 15000 })
    await pause(800)
    await photoSection.screenshot({ path: path.join(folder, '10d-photo-done.png') })
    shots.push({ file: '10d-photo-done.png', title: '오늘의 1컷: 등록 완료', url: '/account' }); console.log('SHOT 10d-photo-done')
    // 설정(톱니바퀴 → /settings): 학교 추가·프로필·인스타 아이디·학교 이력·알림·탈퇴
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.getByRole('link', { name: '설정' }).click()
    await page.waitForURL('**/settings'); await page.waitForLoadState('networkidle').catch(() => {})
    await shot('10s-settings-top', '설정 화면 (톱니바퀴로 들어옴)', false)
    await page.evaluate(() => document.querySelectorAll('#account-settings details').forEach((d) => { d.open = true }))
    await pause(400)
    await shot('10b-settings', '설정 전체 (학교 추가·프로필·인스타 아이디·알림·탈퇴)')

    await context.unroute('**/api/connections/requests')
    const now = new Date().toISOString()
    await context.route('**/api/connections/requests', (r) => r.request().method() === 'GET'
      ? r.fulfill({ json: { received: [{ id: 'r1', senderName: '이O은', relationshipType: 'same_school', message: '출석부에서 인스타 주소를 요청했어요', status: 'pending', sentAt: now, school: { schoolName: school.school_name, graduationYear: 2008 } }], sent: [] } })
      : r.fallback())
    await context.route('**/api/connections/requests/r1', (r) => r.fulfill({ json: { state: 'accepted', connectionId: 'c1', instagramShared: true } }))
    await context.route(/\/api\/connections$/, (r) => r.fulfill({ json: { connections: [] } }))
    await context.route('**/api/connections/notifications', (r) => r.fulfill({ json: { notifications: [{ id: 'n1', type: 'request_received', createdAt: now, read: false }] } }))
    await go('/notifications'); await shot('12-notifications', '알림 (수락하고 인스타 보기)')

    // 수락 → 연결 화면으로 바로 이동. 수락이 곧 서로 공개 동의라 상대 인스타가 바로 열린다.
    let myHandleSaved = false
    await context.route('**/api/connections/c1', (r) => r.fulfill({ json: { connection: { id: 'c1', status: 'active', displayName: '이지은' }, capabilities: { messaging: false, instagramPermission: true } } }))
    await context.route('**/api/connections/c1/messages', (r) => r.fulfill({ json: { conversation: { messages: [] } } }))
    await context.route('**/api/connections/c1/instagram', (r) => r.fulfill({ json: { instagramHandle: 'jieun.lee', myInstagramConfigured: myHandleSaved, myInstagramVisible: true, counterpartShared: true } }))
    await context.route('**/api/account/instagram', (r) => { myHandleSaved = true; return r.fulfill({ json: { instagram_handle: 'minsu.kim' } }) })
    phase = 'connected'
    await page.getByRole('button', { name: '수락하고 인스타 보기' }).click()
    await page.waitForURL('**/connections/c1', { timeout: 15000 }); await page.waitForLoadState('networkidle').catch(() => {})
    await shot('13-accepted', '수락 즉시 연결 화면 (상대 인스타 + 내 아이디 등록)')
    await page.locator('#connection-instagram').fill('https://www.instagram.com/minsu.kim/')
    await pause(300); await shot('13c-register-id', '내 인스타 아이디 바로 등록 (주소 붙여넣기 → 아이디만)', false)
    await page.getByRole('button', { name: '등록하고 이 친구에게 보이기' }).click()
    await pause(900); await shot('14-instagram', '최종: 서로 인스타 주소 확인')
    await go('/account'); await shot('15-roster-connected', '우리 반에 "연결됨 · 인스타 보기"')

    fs.writeFileSync(path.join(folder, 'shots.json'), json(shots, null, 2))
    if (errors.length) console.log('PAGE_ERRORS', errors)
    console.log('FLOW_CAPTURE_DONE', shots.length)
  } finally {
    await browser?.close().catch(() => {})
    next?.kill()
    server?.close()
  }
}
run().catch((error) => { console.error(error); process.exitCode = 1 })
