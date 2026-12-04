# v4 운영 DB 사전 조회 결과 (2026-12-04)
대상: 운영 `schoollovei`(`ucnybhzpbatzcipwqtox`, PRODUCTION 표시 확인) SQL 편집기, `00-prod-precheck.sql`(읽기 전용).

| 확인 | 결과 | 판정 |
|---|---|---|
| recent_versions | 20261119030000, 20261119120000, 20261120090000, 20261129090000 | UX migration 있음 ✓ |
| photo_table_exists | false | ✓ |
| bucket_rows (instant-photos) | 0 | ✓ |
| adult_helper_ok | true | ✓ |
| referenced_tables_ok | true | ✓ |
| launch_state | open | ✓ |

멈출 조건 없음 → 적용 가능(운영자 승인 대기).
