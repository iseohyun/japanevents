# japanevents — 에이전트 안내

japanevents.iseohyun.com — 일본 47개 도도부현 지역 행사(지자체 오픈데이터) 달별 목록 · 지도 · 1년 보기 · 찾기 · 거르기.
순수 HTML · JS · CSS, 빌드 없음, GitHub Pages 배포(`.github/workflows/pages.yml`, 도메인 `CNAME`), 로그인 · 백엔드 없음(공개).
응답 · 주석 · 화면 글은 한국어로 쓴다.

## 원본은 admin

이 사이트는 admin.yahotravel.co.kr(저장소 `yahotravel/yahotravel-admin`, 로컬 `C:\git\yahotravel-admin`)의 레일 「행사」를 **그대로 복사**한 것이다.
admin의 「행사」는 그대로 있고, 두 곳이 같은 화면을 보여 준다.

- 복사본(손으로 고치지 않음): `css/tokens.css` · `css/app.css` · `js/util.js` · `js/shell.js` · `js/map.js` · `js/views/*.js` · `data/*.js`
  — 목록은 `tools/sync-from-admin.mjs` 의 `COPY`. 화면 · 자료를 고치려면 admin에서 고치고 커밋한 뒤 아래를 돌린다.
- 이 사이트만의 파일: `index.html` · `js/app.js`(뼈대를 행사 레일 하나로, 로고 · 창 제목만 바꿔 끼움) · `css/site.css`(설정 창의 플랜 전용 줄 숨김) · `icons/` · `CNAME`.
- 행사 자료를 만드는 도구(`tools/events-jp.mjs`)도 admin에만 있다.

```
node tools/sync-from-admin.mjs           # admin 의 커밋된 판(HEAD)을 복사 + index.html ?v= 갱신 + admin-source.json 기록
node tools/sync-from-admin.mjs --check   # 복사본이 admin 과 같은지 · ?v= 가 맞는지 (CI도 같은 검사, 어긋나면 배포 안 함)
```

**자동 동기화**: `.github/workflows/sync.yml`이 30분마다 admin의 GitHub `main`을 받아 위 sync를 돌리고, 바뀐 것이 있으면
github-actions 봇이 커밋 · push한 뒤 배포(`pages.yml`)를 부른다. 그래서 admin에서 커밋하고 **push까지 해야** 이 사이트에 반영된다.
바로 반영하려면 Actions의 「Sync from admin」을 손으로 돌린다(`gh workflow run sync.yml -R iseohyun/japanevents`).
봇 커밋이 원격에 쌓이므로 이 저장소에서 작업하기 전에 `git pull`을 먼저 한다.

## 규칙

- 화면 · 동작은 SH Standard(WebApp · Plans Common GUI)를 따른다 — admin이 따르는 그대로 복사되므로 여기서 따로 맞추지 않는다.
- 커밋은 사용자가 확인하고 요청할 때만, `git push`는 사용자가 명시적으로 말할 때만 한다.
- 커밋 전에 `node tools/sync-from-admin.mjs --check`와 바뀐 js의 `node --check`를 통과시킨다.
