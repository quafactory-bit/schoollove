# 운영 DB 적용 결과 (2026-11-29)
대상: 운영 `schoollovei`(`ucnybhzpbatzcipwqtox`) SQL 편집기.
편집기 내용 = `01-ux-apply.sql` (22,676자, sha256 앞 16자리 `2e55764a14701834`) 일치 확인 후 실행. 가드 통과, 한 transaction으로 적용.

| 확인 | 결과 |
|---|---|
| 이력 `20261129090000` | 1행 |
| 새 표 2개 RLS 강제 | true |
| anon·authenticated 표 직접 권한 | 없음(false) |
| 함수 권한 | home_live AUS / record_activity·grant_mutual_instagram·admin 2개 --S / own 칠판 글 3개 -US |
| 근황 태그 새 CHECK | 1개 |
| part2_home_live() | ticker 1건(서울과학고 1990 · today — 운영 테스트 계정 출석), open_schools 4, chalkboard 0, chips 0 |

주의: 운영 홈 LIVE·게이지에 운영 테스트 계정(서울과학고 1990)의 출석이 포함된다. www 배포 전에 테스트 계정을 정리할지 운영자 결정 필요.
