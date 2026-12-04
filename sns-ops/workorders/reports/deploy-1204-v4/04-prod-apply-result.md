# v4 운영 DB 적용 결과 (2026-12-04)
대상: 운영 `schoollovei`(`ucnybhzpbatzcipwqtox`) SQL 편집기. 운영자 승인("응, 적용해") 후 실행.

| 순서 | 파일 | 편집기 내용 확인 | 결과 |
|---|---|---|---|
| 1 | `01-v4-apply.sql` | 12,384자, sha256 앞 16자리 `94428030fd5e0e10` 일치 | 가드 통과. ledger 1행, 버킷 비공개, 한도 409,600, RLS 강제, anon·authenticated 표·함수 권한 없음, Storage 정책 0 |
| 2 | `02-caption-apply.sql` | 4,232자, `26762b536886338c` 일치 | 가드 통과. ledger 1행, caption nullable, 함수 클라이언트 권한 없음 |
| 3 | `03-prod-postcheck.sql`(읽기) | — | v4_versions 20261204090000·20261204120000, list_v2 true, photo_rows 0, bucket_public false, storage_policies 0, client_fn_privilege false |

사용자 데이터 변경 없음. 앱(www)은 아직 이전 버전(새 표를 쓰지 않음).
