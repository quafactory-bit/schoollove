# Part 2 UX 개편 — 운영 반영 준비 (2026-11-29)

## 운영 반영 결과 (2026-11-29)
- **PRODUCTION_DEPLOYED.** main `cd85ee6`(v2-simplified `f31856a` no-ff 병합, 최종 tree = v2-simplified) → Vercel Production 배포(push 후 약 2분 15초).
- 운영 DB: 사전 조회 통과(인스타 전역 중단 0, launch open) → `01-ux-apply.sql` 적용(22,676자, sha256 `2e55764a…` 일치 확인) → 검증 정상(`deploy-1129-ux/01-ux-apply-result.md`).
- 운영 테스트 계정 2개(테스트용 계정 1·2, 서울과학고 1990) 탈퇴 요청 → 관리자 2단계 실제 삭제 → 로그인·프로필·학교·연결·탈퇴 요청 0건 확인. 홈 LIVE 0건, 열린 학교 4→3.
- 개인정보처리방침 시행일 2026-11-29.
- 배포 뒤 공개 페이지 14개(홈 `?ref=ig`·`?ref=threads` 포함, 검색, 학교·연도, 로그인, 방침, 약관, 가입, 출석부, 알림, 설치 안내) **HTTP 200, Application error 0**. apex `schoollove.kr/?ref=ig` → 308 `www` 같은 쿼리 유지. 390px 홈: 신뢰 배지 + "사장님 운영 중", 타이핑 예시, "현재 3 / 100개 학교 오픈". LIVE는 오늘 실제 활동이 없어 숨김(정상).
- 운영 로그인 후 화면(가입·출석부·알림·인스타 연결)은 운영에서 직접 확인하지 않음(Preview 실계정으로 확인 완료).

## 배포 전 상태
- **PREVIEW_VERIFIED.** `v2-simplified` `eddc2de`(UX 본체 `afb8585` + 후속 수정 4개) → `preview` 브랜치 배포 완료.
- Preview DB(`schoollove-preview`)에 migration `20261129090000` 적용·검증 완료.
- Preview 실계정 A·B로 확인: 가입 화면(인스타 칸 없음·모두 동의하기·2/3 없음), 1대 반장 알림, 빈 연도 탭 숨김, 소환장 버튼, 학교 추가 배너, 인스타 교환 요청 → 수락하고 인스타 보기 → 연결 화면 바로 이동 → 아이디 등록 → 상대 화면 "인스타 열기", 출석부 "연결됨 · 인스타 보기".
- 공개 페이지 12개 HTTP 200, Application error 0.
- **운영(www·운영 DB)은 아직 변경 없음.**

## 운영 반영 순서 (단계마다 운영자 승인)
| # | 할 일 | 파일·명령 | 누가 |
|---|---|---|---|
| 1 | 운영 DB 사전 조회(읽기 전용) | `deploy-1129-ux/00-precheck.sql` | Claude 실행, 결과 보고 |
| 2 | 운영 DB migration 적용 | `deploy-1129-ux/01-ux-apply.sql` (22,676자, sha256 `2e55764a14701834…`, 안의 migration sha256 `5a85f73c4c210450…`) | Claude가 편집기에 넣고 길이·해시 확인 → 자동 안전 검사로 막히면 **운영자가 Run** |
| 3 | 운영 DB 사후 확인(읽기 전용) | `deploy-1129-ux/02-postcheck.sql` | Claude |
| 4 | 개인정보처리방침 시행일 변경 | `lib/privacyNotice.ts`의 `PRIVACY_NOTICE_REVISION`을 운영 배포일로 | Claude 커밋 |
| 5 | main 병합·push → Vercel Production 배포 | `v2-simplified` → `main` no-ff 병합 | Claude (승인 후) |
| 6 | 운영 공개 페이지 점검 | 홈·검색·학교·연도·방침·가입·출석부·알림 HTTP 200, Application error 0, 홈 LIVE·게이지 | Claude |
| 7 | 운영 테스트 계정 정리 | 운영의 "테스트용 계정 1·2"(서울과학고 1990) — 운영자 결정 | 운영자 |

### 1번에서 멈추는 조건
- `ig_global_stop`이 1 이상: 운영자가 예전에 인스타 기능 전역 중단을 걸어 둔 것. 그대로 두면 적용 뒤에도 인스타가 열리지 않는다. 풀지 여부는 운영자 결정(별도 DB 변경).
- `recent_versions`에 `20261119120000`(P3)이 없거나, 새 표가 이미 있으면 적용하지 않는다(적용 SQL의 가드도 같은 조건으로 중단).
- `launch_state`가 `open`이 아니면 보고 후 멈춘다.

### 적용 SQL이 하는 일
- 일반 회원 `instagram_permission`을 사람 찾기와 같은 조건으로 열기(전역 중단 플래그 우선).
- 수락 시 양쪽 공개 함수(서비스 역할 전용), 익명 활동 집계 표, 선택 동의 칠판 글 표(둘 다 RLS 강제·명시적 권한), 홈 LIVE 함수, 근황 태그 2개 추가(기존 CHECK를 상위 집합으로 교체).
- 기존 표·열 삭제·이름 변경 없음, 사용자 데이터 변경 없음. 한 transaction이라 가드 실패 시 아무것도 바뀌지 않는다.

## 롤백 경로
1. Vercel → Deployments(Production) → 직전 배포 `⋯` → Instant Rollback.
2. 코드: `git revert -m 1 <main 병합 커밋>`(새 커밋, 강제 push 없음).
3. DB: 추가 위주라 이전 앱도 그대로 동작한다. 단, 인스타 권한이 열린 상태는 남는다 — 되돌리려면 전역 중단 플래그(`beta_feature_flags`에 `instagram_permission` enabled=false 1행)를 넣는다(운영자 승인).

## 운영 반영 뒤 운영자가 확인할 것
- 홈: LIVE 한 줄(오늘 활동이 있을 때만), "전국 100개 학교" 게이지(현재 운영 출석 학교 수), 신뢰 배지 아래 "사장님 운영 중" 한 줄(문구는 `lib/operatorStatus.ts`).
- 학교·연도 페이지: 칠판 작성 후 주황 버튼 하나, 손글씨 글꼴.
- 개인정보처리방침: 시행일과 인스타·LIVE·칠판 글 문단.

SNS 일지용 한 줄: 수락하면 서로 인스타가 바로 열리게 하고, 홈에 실시간 활동·칠판·100개 학교 도전 게이지를 붙임 | 인스타 기능이 일반 가입자에게 꺼져 있던 걸 테스트하다 발견 | Preview에서 실제 계정 두 개로 끝까지 확인한 뒤 운영에 올리기로 함
