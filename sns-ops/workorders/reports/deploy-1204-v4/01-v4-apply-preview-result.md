# v4 근황 사진 migration — Preview DB 적용 결과 (2026-12-04)
대상: Preview `schoollove-preview`(`hukokfyphyrpfouazxhq`) SQL 편집기.
편집기 내용 = `01-v4-apply.sql` (12,384자, sha256 앞 16자리 `94428030fd5e0e10`) 일치 확인 후 실행. 가드 통과, 한 transaction.

| 확인 | 결과 |
|---|---|
| 이력 `20261204090000` | 1행 |
| 버킷 `instant-photos` 공개 여부 | false (비공개) |
| 버킷 파일 크기 한도 | 409,600 bytes |
| Storage 클라이언트 정책 | 0개 (서버 service role만 접근) |
| 표 RLS 강제 | true |
| anon·authenticated 표 직접 권한 | 없음 |
| anon·authenticated 함수 실행 권한 | 없음 |

운영 DB에는 적용하지 않았다(별도 승인 필요).
