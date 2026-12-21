# Common GUI 동기화 기록

> 원본: https://iseohyun.com/#/sh-standard/webapp-common-gui/rules/changes.md (계열: `…/series/plans/rules/changes.md`)
> 이 사이트의 화면은 admin(`yahotravel/yahotravel-admin`)의 「행사」 복사본이다(`tools/sync-from-admin.mjs`).
> 항목마다의 결정은 admin의 `.agents/rules/common-gui.md`를 따른다. 여기에는 판과 이 사이트만의 것만 적는다.

- 확인한 판: v0.7.0 (2026-12-21) — admin과 같음
- 화면 틀: 씀 (레일 「행사」 하나 · 패널 · 헤더 · 설정 창)
- 계열: Plans 계열
- 계열 판: v0.3.0 (2026-12-21) — admin과 같음

## 이 사이트가 admin과 다르게 한 것

| 항목 | 이 사이트 | 까닭 |
| :--- | :--- | :--- |
| 레일 | 「행사」 하나, 로그인 · 설정 페이지 · 플랜 칸 없음 | 로그인 · 백엔드 없는 공개 사이트 |
| 설정 창 | 플랜 화면 전용 줄(일정 재생 · 지금으로 · 상호 표기)과 admin 판 줄을 숨김(`css/site.css`) | 행사 화면만 있음 |

## Common 항목

| 항목 ID | 판 | 결정 | 날짜 | 메모 |
| :--- | :--- | :--- | :--- | :--- |
| shared-files | v0.7.0 | 적용 | 2026-12-21 | admin과 같은 공유 파일을 복사 목록(`COPY`)에 더함: css/shell.css · app-tokens.css · icon-roles.json · plans-icon-roles.json. `index.html`이 tokens → shell → app-tokens → app → site 차례로 부름 |
| check-app | v0.7.0 | 적용 | 2026-12-21 | 동기화 때 `check-app.mjs`로 확인 |

## 계열 항목

| 항목 ID | 판 | 결정 | 날짜 | 메모 |
| :--- | :--- | :--- | :--- | :--- |
| series-plans | v0.3.0 | 적용 | 2026-12-21 | admin과 같음. 이 기록 파일을 새로 둠 |
