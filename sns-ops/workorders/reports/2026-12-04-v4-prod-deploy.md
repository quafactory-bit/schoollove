# v4 (스쿨러브 개편 + 오늘의 1컷) — 운영 반영 준비 (2026-12-04)

## 운영 반영 결과 (2026-12-04)
- **PRODUCTION_DEPLOYED.** main `452472a`(v2-simplified no-ff 병합, 최종 tree = v2-simplified) → Vercel Production 배포(push 후 약 2분 10초).
- 운영 DB: 사전 조회 통과 → `01-v4-apply.sql`·`02-caption-apply.sql` 적용(길이·sha256 일치 확인) → 사후 조회 정상(`deploy-1204-v4/04-prod-apply-result.md`).
- 공개 페이지 HTTP 200·Application error 0: 홈, `?ref=ig`, 검색, 로그인, 방침(시행일 2026-12-04 표시), 약관, 학교 2곳, 연도 3개, manifest(short_name 스쿨러브), 무드 사진, OG 이미지. 로그인 필요 페이지(가입·우리 반·알림)는 307 로그인 이동(정상). apex `?ref=ig` → 308 www 같은 쿼리.
- 홈 화면: 스쿨러브 로고, 운동장 노을 사진 + "AI 생성 이미지", 배경음악 캡슐(노을이 지는 시간 · ITDAMUSIC), "로그인 없이 우리 학교 등교하기".
- 운영에서 로그인 후 오늘의 1컷 업로드는 직접 확인하지 않음(Preview 실계정으로 확인).

## 배포 전 상태
- **PREVIEW_VERIFIED.** `v2-simplified`(main 이후 9개 커밋, 126개 파일) → `preview` 배포 완료.
- Preview DB에 `20261204090000`(근황 사진)·`20261204120000`(한마디) 적용·검증 완료(`01-…`, `02-…-preview-result.md`).
- 운영자가 Preview 실계정 A로 3단계 업로드(사진 고르기 → 미리보기·한마디·삭제 시간 → 등록하기) 확인: 사진·한마디·"D-6 자동 삭제" 표시 정상.
- 아직 확인 안 함: B 계정의 신고 → 즉시 가림, 관리자 "신고된 근황 사진" 목록.
- 테스트 1,971개 통과(프로젝트 테스트만; `.claude/worktrees/` 옛 작업 폴더 제외), `npm run build` 통과.
- **운영(www·운영 DB)은 아직 변경 없음.**

## 운영 반영 순서 (단계마다 운영자 승인)
| # | 할 일 | 파일 | 누가 |
|---|---|---|---|
| 1 | 운영 DB 사전 조회(읽기 전용) | `deploy-1204-v4/00-prod-precheck.sql` | Claude |
| 2 | 근황 사진 migration | `deploy-1204-v4/01-v4-apply.sql` (12,384자, sha256 앞 16자리 `94428030fd5e0e10`, Preview와 같은 파일) | Claude가 편집기에 넣고 확인 → 막히면 운영자가 Run |
| 3 | 한마디 migration | `deploy-1204-v4/02-caption-apply.sql` (4,232자, `26762b536886338c`) | 같음 |
| 4 | 사후 조회(읽기 전용) | `deploy-1204-v4/03-prod-postcheck.sql` | Claude |
| 5 | main 병합·push → Vercel Production | `v2-simplified` → `main` no-ff | Claude |
| 6 | 공개 페이지 점검 | 홈·검색·학교·연도·가정통신문·로그인·방침·약관 HTTP 200, Application error 0 | Claude |

개인정보처리방침 시행일은 `2026-12-04`로 바꿔 두었다(배포일이 바뀌면 다시 수정).

### 1번에서 멈추는 조건
- `recent_versions`에 `20261129090000`이 없거나, `photo_table_exists`가 true, `bucket_rows`가 1 이상.
- `adult_helper_ok`·`referenced_tables_ok`가 false, `launch_state`가 `open`이 아님.

## 롤백 경로
1. Vercel Production 직전 배포 → Instant Rollback.
2. `git revert -m 1 <main 병합 커밋>`(새 커밋).
3. DB는 추가만 함(새 표 1개·비공개 버킷 1개·서비스 역할 전용 함수). 이전 앱은 이 표를 쓰지 않으므로 그대로 동작. 지울 필요가 생기면 별도 승인.

## 배포 뒤 운영자가 할 일
- ITDAMUSIC 영상에 감사 댓글(곡 주인 요청).
- 운영 계정으로 오늘의 1컷 1장 올려 보고 직접 지우기.
