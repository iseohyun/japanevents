/**
 * @file js/app.js
 * @description japanevents.iseohyun.com — 일본 지역 행사 (이 사이트만의 파일).
 *   화면 자체는 admin.yahotravel.co.kr 의 「행사」(js/views/events.js)를 그대로 복사해 쓴다 — tools/sync-from-admin.mjs.
 *   여기서는 뼈대(Shell.mount)를 행사 레일 하나로 세우고, 로그인 · 플랜 없이 #/events 만 보여 준다.
 *   야호트래블 이름 · 로고가 박힌 곳(로고 · 창 제목 · 패널 아래 판 번호)만 이 파일에서 바꿔 끼운다 — 복사본은 손대지 않는다.
 *   #/events[/<YYYY-MM>]   행사 (그 밖의 주소는 모두 여기로)
 */
window.App = (function () {
  const SITE = "일본 행사";
  const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="9" y="15" width="46" height="34" rx="4" fill="none" stroke="var(--fg)" stroke-width="2.4"/><circle cx="32" cy="32" r="9" fill="#bc002d"/></svg>`;
  let dispose = null, seq = 0;

  function start() {
    Shell.mount({ rail: [{ id: "events", icon: "flag", label: "행사" }] });
    const logo = document.querySelector(".rail .logo");
    if (logo) { logo.innerHTML = LOGO; logo.setAttribute("href", "#/events"); logo.title = SITE; logo.setAttribute("aria-label", SITE); }
    const foot = document.querySelector(".panel-foot");
    if (foot) foot.textContent = `원본 admin ${window.SiteVersion}`;
    // 창 제목의 사이트 이름만 바꾼다 (머리줄 글자는 원래대로)
    Shell.setTitle = t => { document.querySelector(".header .title").textContent = t || ""; document.title = (t ? t + " — " : "") + SITE; };
    window.addEventListener("hashchange", route);
    route();
  }

  function refresh() { route(); }

  async function route() {
    const my = ++seq;
    if (dispose) { try { dispose(); } catch (e) { /* 무시 */ } dispose = null; }
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    if (parts[0] !== "events") { history.replaceState(null, "", "#/events"); parts.splice(0, parts.length, "events"); }
    const el = Shell.freshView();
    document.querySelector(".content").scrollTop = 0;
    Shell.setRail("events"); Shell.setTabs([]);
    Shell.setHeaderExtra(null); Shell.setMapFix(false); Shell.setPrefetch(null);
    try {
      Shell.setTitle("행사");
      const d = await EventsView.render(el, { ym: parts[1] });
      if (my === seq) dispose = d; else if (d) { try { d(); } catch (e) { /* 무시 */ } }
    } catch (e) {
      if (my !== seq) return;
      el.innerHTML = `<div class="note-box warn">화면을 열지 못했습니다: ${Shell.esc(e.message || e)}</div>`;
    }
  }

  return { start, refresh };
})();
App.start();
