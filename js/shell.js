/**
 * @file js/shell.js
 * @description 화면 뼈대(레일 · 패널 · 헤더 · 탭 · 설정 창 · 모달 · 알림). WebApp Common GUI 「화면」 규칙을 순수 HTML/JS로 옮겼다.
 *   계산 · 표기 같은 공통 도구는 js/util.js 에 있다(먼저 불러온다). 이 파일은 같은 Shell 이름에 뼈대 함수를 더한다.
 *   레일: 무엇을 놓을지는 app.js 가 넘겨 준다(플랜 · 달력 · 지도 · 행사, 맨 아래 설정 · 로그인). 고객 공유 화면(share.html)은 레일 · 패널 없이(bare).
 *   화면 전환은 app.js 의 주소(#/...) 라우터가 맡고, 이 파일은 그릴 자리만 만든다.
 *   헤더 오른쪽: 페이지 공유 · 미리 받기 · 페이지 고정 아이콘, 지도 고정(일정 탭), 설정 창.
 *   이 기기에 기억하는 것(localStorage): 패널 열림 yaho_admin_panel_v1, 고정한 페이지 yaho_admin_home_v1(로그아웃하면 지운다).
 *     설정(project_settings_v1)은 util.js 가 읽고 쓰며, 여기서는 설정 창 · 설정 페이지를 그린다.
 *   캐시 태그(window.SiteVersion)의 원본이 아래 한 줄이다. 판을 올릴 때는 손으로 고치지 않고 node tools/version.mjs 를 돌린다
 *     — 이 줄과 index.html · share.html 의 ?v= 를 함께 바꾸고, 어긋난 곳이 없는지 검사한다.
 */
window.AppVersion = "v0.2.0";
window.SiteVersion = "20261222v69";

Object.assign(window.Shell, (function () {
  const { icon, esc, readSettings, saveSettings, applySettings, DEFAULT_CUSTOM_THEME, DEFAULT_CUSTOM_SEA, isDarkHex, contrastRatio, mq } = Shell;
  const CG = window.CgShell;
  const PANEL_KEY = "yaho_admin_panel_v1", PANEL_W_KEY = "yaho_admin_panel_w_v1";
  const LOGO_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="25" fill="none" stroke="var(--brand-navy)" stroke-width="2.2"/><path d="M 10.2 44 Q 22 38.5 28 23 L 36 23 Q 42 38.5 53.8 44" fill="none" stroke="var(--brand-navy)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M 23.7 31.9 Q 27 34.4 29.4 31.8 Q 32 29.5 34.6 31.8 Q 37 34.4 40.3 31.9" fill="none" stroke="var(--brand-navy)" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="round"/><circle cx="43.5" cy="19.5" r="3.5" fill="none" stroke="var(--brand-accent)" stroke-width="2.2"/><path d="M 21 49.2 Q 32 47.4 43 49.2" fill="none" stroke="var(--brand-accent)" stroke-width="2.2" stroke-linecap="round"/></svg>`;

  let opts = null, app = null, tabHandler = null, toastTimer = null;
  /* 세 칸 축 (Common GUI 「화면」 › 세 칸 축, 틀은 공유 파일 css/shell.css 의 cg- 클래스):
     모바일(Shell.BP.phone 이하) 레일 · 패널이 한 서랍 · 반쪽 패널은 본문 위에 덮어 열림(처음 닫힘) · 전체(Shell.BP.half 초과) 패널이 본문을 밂(열림을 기억) */
  const axis = () => (mq("phone").matches ? "mobile" : mq("half").matches ? "half" : "full");
  const isNarrow = () => axis() === "mobile";
  let halfPanel = false;   // 반쪽 칸의 패널은 기억하지 않는다 — 칸이 바뀌거나 다시 열면 닫힌 채

  /* 긴 글 줄임: 5줄을 넘으면 … 으로 줄이고, 누르면 원문 전체 · 다시 누르면 접기.
     ck(text) 를 class 에 붙인다 — 펼친 글은 기억해 두어 화면을 다시 그려도(30초마다 등) 펼친 채로 */
  const CLAMP_OPEN = new Set();
  const ck = text => " clamp5" + (CLAMP_OPEN.has(String(text).trim()) ? " open" : "");
  document.addEventListener("click", e => {
    const c = e.target.closest(".clamp5"); if (!c) return;
    const open = c.classList.contains("open");
    if (!open && c.scrollHeight <= c.clientHeight + 1) return;   // 줄어들지 않았으면 원래 동작대로
    e.stopPropagation(); e.preventDefault();
    c.classList.toggle("open", !open);
    const key = c.textContent.trim(); if (open) CLAMP_OPEN.delete(key); else CLAMP_OPEN.add(key);
  }, true);

  /**
   * 뼈대를 그린다.
   * @param {object} o { rail:[{id,icon,label}], railFoot: () => html, onRail(id), bare: 레일 · 패널 없이 (고객 공유 화면), settingsExtra: () => html }
   */
  function mount(o) {
    opts = o;
    app = document.createElement("div");
    app.className = "app cg-shell" + (o.bare ? " bare" : "");
    app.dataset.side = readSettings().railSide === "right" ? "right" : "left";
    try {
      const pw = parseInt(localStorage.getItem(PANEL_W_KEY) || "", 10);
      if (pw >= 180 && pw <= 480) app.style.setProperty("--panel-w", pw + "px");
    } catch (e) { /* 저장된 폭 읽기 실패 무시 */ }
    app.innerHTML = `
      ${o.bare ? "" : `<aside class="cg-sidebar">
      <nav class="rail cg-rail" aria-label="주 메뉴">
        <div class="cg-rail-group">
        <a class="logo" href="#/plans" title="야호트래블 플랜 관리 (홈)" aria-label="야호트래블 플랜 관리 홈">${LOGO_SVG}</a>
        ${(o.rail || []).map(r => `<a class="rail-btn cg-rail-btn" data-rail="${r.id}" href="#/${r.id}" title="${r.label}" aria-label="${r.label}">${icon(r.icon)}</a>`).join("")}
        ${(o.planRail || []).length ? `<div class="rail-sep" hidden></div>` + o.planRail.map(r => `<a class="rail-btn cg-rail-btn ${r.cls || ""}" data-prail="${r.id}" href="#/plans" title="${r.label}" aria-label="${r.label}" hidden>${icon(r.icon)}</a>`).join("") : ""}
        </div>
        <div class="cg-rail-group">
        ${o.settingsPage ? `<a class="rail-btn cg-rail-btn" data-rail="settings" href="#/settings" title="전체 설정" aria-label="전체 설정">${icon("gear")}</a>` : ""}
        <div class="rail-foot"></div>
        <button type="button" class="rail-btn cg-rail-btn" data-act="info" title="정보 · 도움말" aria-label="정보 · 도움말">${icon("info")}</button>
        <div class="rail-install"></div>
        </div>
      </nav>
      <section class="panel cg-panel" aria-label="패널">
        <div class="panel-head cg-panel-head"><span class="panel-title"></span>
          <button class="icon-btn cg-icon-btn" data-act="panel" title="패널 닫기" aria-label="패널 닫기">${icon("x")}</button></div>
        <div class="panel-body cg-panel-body"></div>
        <div class="panel-foot cg-panel-foot"><button type="button" class="ver-btn" data-act="check-upd" title="누르면 최신 버전을 확인합니다">${window.AppVersion} · ${window.SiteVersion}</button></div>
        <div class="cg-resizer" aria-hidden="true" title="끌어서 패널 너비 조절 (더블클릭 초기화)"></div>
      </section>
      </aside>
      <div class="cg-backdrop" data-act="drawer-close"></div>`}
      <div class="main cg-column">
        <header class="header cg-header">
          ${o.bare ? `<span class="brand"><span class="brand-mark">${LOGO_SVG}</span><span>YAHO TRAVEL</span></span>` : `<button class="icon-btn cg-icon-btn cg-menu-btn" data-act="menu" title="메뉴" aria-label="메뉴">${icon("menu")}</button>`}
          <span class="title cg-title"></span>
          <div class="tabs-wrap cg-header-mid"><div class="tabs" role="tablist"></div></div>
          <div class="right cg-header-end">
            <span class="hdr-acts"></span>
            <button class="icon-btn cg-icon-btn" data-act="mapfix" title="지도 고정" aria-label="지도 고정" hidden>${icon("map")}</button>
            <button class="icon-btn cg-icon-btn" data-act="settings" title="설정" aria-label="설정">${icon("gear")}</button>
            <a class="icon-btn cg-icon-btn cg-undo-pulse" data-act="settings-back" href="#/plans" title="돌아가기" aria-label="돌아가기" hidden>${icon("undo")}</a>
          </div>
          <div class="pop" id="settings-pop"></div>
          <div class="cg-toast" role="status"></div>
        </header>
        <div class="pop-scrim" aria-hidden="true"></div>
        <main class="content cg-main"><div class="content-inner" id="view"></div></main>
      </div>
      <div class="toast" role="status"></div>
      <div class="modal-bg" id="modal"><div class="modal"></div></div>`;
    document.body.prepend(app);
    if (!o.bare) {
      syncPanel();
      CG.bindPanelResize(app, { storageKey: PANEL_W_KEY, onToast: toast });
      CG.bindEdgeSwipe(app, { isMobile: isNarrow });
      // 칸이 바뀌면 서랍 · 반쪽 패널을 닫고, 패널 상태를 그 칸에 맞춘다
      ["phone", "half"].forEach(n => mq(n).addEventListener("change", () => { halfPanel = false; app.removeAttribute("data-drawer"); syncPanel(); }));
    }
    if (o.railFoot) app.querySelector(".rail-foot").innerHTML = o.railFoot();
    if (app.querySelector(".rail-install")) app.querySelector(".rail-install").innerHTML = installBtn();
    refreshActs(); window.addEventListener("hashchange", refreshActs);   // 고정 표시는 주소마다 다르다

    app.addEventListener("click", e => {
      const a = e.target.closest("[data-act]");
      if (a) {
        const act = a.dataset.act;
        if (act === "menu") { if (isNarrow()) app.dataset.drawer = "open"; else togglePanel(); }
        else if (act === "panel") { if (isNarrow()) app.removeAttribute("data-drawer"); else togglePanel(); }
        else if (act === "drawer-close") app.removeAttribute("data-drawer");
        else if (act === "settings") toggleSettings();
        else if (act === "info") openInfoDrawer();
        else if (act === "check-upd") checkUpdate(true);
        else if (act === "mapfix") { const s = readSettings(); s.mapFixed = !s.mapFixed; saveSettings(s); applyMapFix(); Shell.toast(s.mapFixed ? "지도 고정 — 일정만 아래 상자 안에서 넘깁니다" : "지도 고정 해제 — 화면을 밀면 지도가 위로 올라갑니다"); }
        return;
      }
      // 패널 · 레일 안의 링크를 누르면 휴대폰 서랍은 닫는다
      // 반쪽 칸의 덮는 패널도 고르면 닫는다
      if (e.target.closest(".panel a, .panel .nav-item, .rail a")) { app.removeAttribute("data-drawer"); if (axis() === "half" && halfPanel) { halfPanel = false; syncPanel(); } }
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") { closeModal(); closeSettings(); app.removeAttribute("data-drawer"); if (halfPanel) { halfPanel = false; syncPanel(); } }
    });
    document.addEventListener("click", e => {
      const pop = document.getElementById("settings-pop");
      // composedPath: 창 안 버튼을 누르면 창을 다시 그려 그 버튼이 문서에서 떨어져도 「창 안」으로 본다
      const path = e.composedPath ? e.composedPath() : [];
      if (pop.classList.contains("open") && !path.includes(pop) && !e.target.closest("#settings-pop") && !e.target.closest('[data-act="settings"]')) closeSettings();
    });
    document.getElementById("modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });
    watchUpdate();
    // 본문 상자 폭(WebApp Common GUI 「한눈에 보기」 › 폭 기준은 한 곳에): css 의 @container body 와 같은 기준값(Shell.BP.side)으로
    //   .app.stacked(지도와 목록이 위아래로)를 붙인다 — 헤더의 「지도 고정」처럼 본문 밖에서 상자 폭을 알아야 하는 것이 읽는다
    const content = app.querySelector(".content");
    if (content && window.ResizeObserver) new ResizeObserver(() => {
      const v = view() || content, cs = getComputedStyle(v);   // @container 은 안쪽 여백을 뺀 폭으로 잰다
      const w = v.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), on = w <= Shell.BP.side;
      if (app.classList.contains("stacked") !== on) { app.classList.toggle("stacked", on); window.dispatchEvent(new Event("resize")); }
    }).observe(content);
  }

  /* 새 판 알림 (WebApp Common GUI 「화면」 › 오류 경계와 버전) — 앱을 연 직후 · 화면이 다시 보일 때 · 30분마다
   * 서버의 index.html 을 캐시 없이 받아 <meta name="build"> 를 지금 판(window.SiteVersion)과 견준다.
   * 더 새 판이면 화면 아래 가운데에 「새 버전이 있습니다 · 새로 고침 · 닫기」. 저절로 다시 불러오지 않는다.
   * 닫은 판은 다시 알리지 않고(이 기기에 기억), 그 뒤의 새 판은 다시 알린다.
   * 통신이 안 되면 서비스 워커가 저장본을 줄 수 있어, 「더 새 판」일 때만 알린다(같거나 옛 판이면 조용히) */
  const UPD_SKIP_KEY = "yaho_admin_upd_skip_v1", UPD_EVERY = 30 * 60 * 1000;
  const verKey = v => { const m = /^(\d{8})v(\d+)$/.exec(v || ""); return m ? [+m[1], +m[2]] : null; };
  const newer = (a, b) => { const x = verKey(a), y = verKey(b); return !!x && !!y && (x[0] > y[0] || (x[0] === y[0] && x[1] > y[1])); };
  let updBusy = false;
  async function checkUpdate(manual) {
    if (updBusy) return;
    if (!navigator.onLine) { if (manual) toast("오프라인 상태라 최신 버전을 확인할 수 없습니다"); return; }
    updBusy = true;
    try {
      const r = await fetch(new URL("index.html", location.href).pathname + "?_=" + Date.now(), { cache: "no-store" });
      if (!r.ok) { if (manual) toast("버전을 확인하지 못했습니다"); return; }
      const m = /<meta name="build" content="([^"]+)"/.exec(await r.text()), build = m && m[1];
      let skip = ""; try { skip = localStorage.getItem(UPD_SKIP_KEY) || ""; } catch (e) { /* 기억 못 해도 알림은 뜬다 */ }
      if (build && newer(build, window.SiteVersion) && (manual || build !== skip)) showUpdate(build);
      else if (manual) toast(`최신 버전입니다 (${window.AppVersion} · ${window.SiteVersion})`);
    } catch (e) {
      console.info("새 판 확인을 건너뜀:", e.message || e);
      if (manual) toast("버전을 확인하지 못했습니다");
    }
    finally { updBusy = false; }
  }
  function showUpdate(build) {
    let bar = document.querySelector(".upd-bar");
    if (!bar) { bar = document.createElement("div"); bar.className = "upd-bar"; bar.setAttribute("role", "status"); document.body.appendChild(bar); }
    bar.innerHTML = `<span>새 버전이 있습니다</span>
      <button class="btn sm primary" data-upd="reload">새로 고침</button>
      <button class="icon-btn" data-upd="close" title="닫기" aria-label="닫기">${icon("x")}</button>`;
    bar.querySelector('[data-upd="reload"]').onclick = () => location.reload();
    bar.querySelector('[data-upd="close"]').onclick = () => { try { localStorage.setItem(UPD_SKIP_KEY, build); } catch (e) { /* 무시 */ } bar.remove(); };
  }
  function watchUpdate() {
    checkUpdate();
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkUpdate(); });
    setInterval(checkUpdate, UPD_EVERY);
  }

  function refreshRailFoot() {
    if (opts && opts.railFoot && app.querySelector(".rail-foot")) app.querySelector(".rail-foot").innerHTML = opts.railFoot();
    if (app && app.querySelector(".rail-install")) app.querySelector(".rail-install").innerHTML = installBtn();
  }

  /* 앱 설치 단추 (Plans 계열 「설치와 기기 사본」) — 레일 맨 아래. 설치해서 연 창(standalone)에서는 숨긴다.
     크롬 · 엣지 · 안드로이드: beforeinstallprompt 를 받아 두었다가 누르면 설치 창. iOS 사파리: 「공유 → 홈 화면에 추가」 안내 */
  let installEvt = null;
  const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const isIos = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function installBtn() {
    if (standalone() || !(installEvt || isIos())) return "";
    return `<button class="rail-btn cg-rail-btn" data-shell="install" title="앱 설치" aria-label="앱 설치">${icon("download")}</button>`;
  }
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; refreshRailFoot(); });
  addEventListener("appinstalled", () => { installEvt = null; refreshRailFoot(); toast("설치했습니다 — 홈 화면에서 여세요"); });
  document.addEventListener("click", async e => {
    if (!e.target.closest('[data-shell="install"]')) return;
    if (installEvt) { const ev = installEvt; installEvt = null; ev.prompt(); try { await ev.userChoice; } catch (er) { /* 닫음 */ } refreshRailFoot(); return; }
    modal(`<div style="text-align:center"><h3 style="margin:0 0 8px">홈 화면에 추가</h3>
      <p>사파리 아래쪽의 <b>공유</b> 단추(${icon("share", "ic-14")})를 누르고<br><b>「홈 화면에 추가」</b>를 고르세요.</p>
      <p class="muted" style="font-size:12px">설치하면 주소창 없이 열리고, 미리 받은 일정은 통신 없이도 볼 수 있습니다</p>
      <div class="row-actions" style="justify-content:center;margin-top:14px"><button class="btn" onclick="Shell.closeModal()">닫기</button></div></div>`, true);
  });
  // 화면을 옮길 때마다 레일 주소를 기본(#/<id>)으로 되돌린다. 지도처럼 플랜을 보는 화면은 setRailHref로 그 플랜 주소를 건다
  function setRail(id) {
    app.querySelectorAll("[data-rail]").forEach(b => {
      const on = b.dataset.rail === id;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
      b.setAttribute("href", "#/" + b.dataset.rail);
    });
  }
  /* 플랜 안에서만 보이는 레일 칸(일정 · 관리자 · 고객정보 · 고객 · 홍보 · 긴급 — app.js 가 planRail 로 넘긴다).
     planId 가 없으면 모두 숨긴다. ids: 이 역할이 볼 수 있는 칸, cur: 지금 칸(강조) */
  function setPlanRail(planId, ids, cur) {
    let any = false;
    app.querySelectorAll("[data-prail]").forEach(b => {
      const show = !!planId && ids.includes(b.dataset.prail);
      b.hidden = !show; any = any || show;
      b.classList.toggle("on", show && b.dataset.prail === cur);
      b.setAttribute("aria-pressed", String(show && b.dataset.prail === cur));
      if (show) b.setAttribute("href", `#/plans/${planId}/${b.dataset.prail}`);
    });
    const sep = app.querySelector(".rail-sep"); if (sep) sep.hidden = !any;
  }
  function setRailHref(id, href) { const b = app.querySelector(`[data-rail="${id}"]`); if (b) b.setAttribute("href", href); }
  function setTitle(t) { app.querySelector(".header .title").textContent = t || ""; document.title = (t ? t + " — " : "") + "야호트래블 플랜"; }
  function setPanel(title, html) {
    if (!app.querySelector(".panel")) return;
    app.querySelector(".panel-title").textContent = title || "";
    app.querySelector(".panel-body").innerHTML = html || "";
  }
  function view() { return document.getElementById("view"); }
  /* 화면을 바꿀 때마다(app.js route) 그릴 상자를 새로 만든다.
     앞 화면이 상자에 걸어 둔 것(누름 · 손댐 알아보기 · 표시)이 다음 화면에 남지 않고,
     앞 화면이 늦게 끝낸 작업은 자기 상자가 문서에서 떨어진 것(el.isConnected === false)을 보고 「이미 떠난 화면」임을 안다.
     새 화면이 그려질 때까지 빈 화면이 깜박이지 않게 앞 화면의 그림만(동작 없이) 옮겨 둔다 */
  function freshView() {
    const old = view(), el = document.createElement("div");
    el.id = "view"; el.className = "content-inner";
    old.childNodes.forEach(n => el.appendChild(n.cloneNode(true)));
    old.replaceWith(el);
    return el;
  }

  /** 머리줄 탭. tabs: [{id,label}], cur: 고른 탭, onTab(id) — 플랜 화면은 탭 대신 레일 칸(setPlanRail)을 쓴다 */
  function setTabs(tabs, cur, onTab) {
    tabHandler = onTab;
    const bar = app.querySelector(".tabs");
    bar.innerHTML = (tabs || []).map(t => `<button class="tab ${t.id === cur ? "on" : ""} ${t.cls || ""}" data-tab="${t.id}" role="tab">${t.label}</button>`).join("");
    bar.querySelectorAll(".tab").forEach(b => b.onclick = () => tabHandler && tabHandler(b.dataset.tab));
    const on = bar.querySelector(".tab.on");
    // scrollIntoView 는 overflow:hidden 인 바깥 뼈대까지 밀어 버리므로 탭 줄만 직접 민다
    if (on) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
  }

  // 전체 칸은 기억한 열림(기본 열림), 반쪽 칸은 halfPanel, 모바일은 서랍 안이라 늘 열림
  const fullPanel = () => { try { return localStorage.getItem(PANEL_KEY) !== "closed"; } catch (e) { return true; } };
  function syncPanel() {
    const a = axis(), open = a === "mobile" ? true : a === "half" ? halfPanel : fullPanel();
    if (open) app.dataset.panel = "open"; else app.removeAttribute("data-panel");
  }
  function togglePanel() {
    if (axis() === "half") halfPanel = !halfPanel;
    else { try { localStorage.setItem(PANEL_KEY, fullPanel() ? "closed" : "open"); } catch (e) { /* 무시 */ } }
    syncPanel();
  }
  function openPanel(title, html) {
    setPanel(title, html);
    if (axis() === "mobile") app.dataset.drawer = "open";
    else if (axis() === "half") { halfPanel = true; syncPanel(); }
    else { try { localStorage.setItem(PANEL_KEY, "open"); } catch (e) { /* 무시 */ } syncPanel(); }
  }
  /* 레일 아래 정보 서랍 (Common GUI rail-bottom · info-rail-default-qna: 정보 클릭 시 서랍 열기 + 기본 QnA 페이지 표시) */
  function openInfoDrawer() {
    openPanel("정보", `<div class="info-nav">
      <a class="nav-item" href="#/info/about">${icon("info", "ic-14")} 사이트 소개</a>
      <a class="nav-item" href="#/info/oss">${icon("file-text", "ic-14")} 사용된 오픈소스</a>
      <a class="nav-item" href="#/info/qna">${icon("search", "ic-14")} 도움말 · QnA</a>
    </div>`);
    if (!/^#\/info(\/|$)/.test(location.hash)) location.hash = "#/info/qna";
  }
  const INFO_QNA = [
    ["일정 수정은 어디서 하나요?", "플랜에 들어간 뒤 왼쪽(또는 오른쪽) 레일의 「관리자」 칸에서 일정 · 숙소 · 비용 · 참가자를 수정할 수 있습니다."],
    ["오프라인에서도 일정과 지도를 볼 수 있나요?", "플랜 화면 헤더(모바일은 설정 서랍 맨 위)의 「미리 받기」 버튼을 누르면 일정 · 지도 · 첨부 파일이 기기에 저장되어 통신 없이도 열립니다."],
    ["레일(사이드바) 위치를 오른쪽으로 옮길 수 있나요?", "전체 설정(#/settings)의 기본세팅 › 레일 위치에서 왼쪽 · 오른쪽을 고를 수 있습니다."],
    ["지도를 클릭했을 때 열리는 기본 지도 앱을 바꾸고 싶어요.", "전체 설정 › 지도세팅 › 기본 지도 앱에서 네이버 지도 · 카카오맵 · 구글 지도 중 고를 수 있습니다."],
    ["설정이나 테마는 다른 기기에도 동기화되나요?", "아니요. 테마 · 글자 크기 · 레일 위치 · 지도 앱 등 화면 설정은 이 브라우저(기기)에만 저장됩니다."],
    ["최신 버전이 반영되지 않은 것 같아요.", "사이드바 패널 맨 아래의 버전 · 빌드번호를 누르면 서버의 최신 버전을 바로 확인합니다."]
  ];
  function infoPage(el, sub) {
    const cur = sub || "qna";
    const nav = `<div class="info-nav">
      <a class="nav-item ${cur === "about" ? "on" : ""}" href="#/info/about">${icon("info", "ic-14")} 사이트 소개</a>
      <a class="nav-item ${cur === "oss" ? "on" : ""}" href="#/info/oss">${icon("file-text", "ic-14")} 사용된 오픈소스</a>
      <a class="nav-item ${cur === "qna" ? "on" : ""}" href="#/info/qna">${icon("search", "ic-14")} 도움말 · QnA</a>
    </div>`;
    setPanel("정보", nav);
    if (cur === "oss") {
      setTitle("사용된 오픈소스");
      el.innerHTML = `<div class="info-page">
        <p class="muted">야호트래블 행사 관리 웹앱이 사용하는 공개 라이브러리 · 지도 자료 · 아이콘 · 글꼴입니다.</p>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>이름</th><th>용도</th><th>라이선스 / 출처</th></tr></thead><tbody>
          <tr><td><b>SH Standard (Common GUI · Plans 계열)</b></td><td>화면 틀 · 토큰 · 테마 아이콘 표준</td><td>iseohyun.com</td></tr>
          <tr><td><b>Lucide Icons</b></td><td>선형 UI 아이콘</td><td>ISC License</td></tr>
          <tr><td><b>Supabase JS</b></td><td>인증(Google OAuth) · 데이터베이스</td><td>MIT License</td></tr>
          <tr><td><b>Leaflet</b></td><td>위성 · 거리 지도 표시</td><td>BSD-2-Clause</td></tr>
          <tr><td><b>OpenStreetMap / GSI Japan / Natural Earth</b></td><td>행정구역 · 도로 · 배경 지도 자료</td><td>ODbL / CC BY 4.0 / Public Domain</td></tr>
          <tr><td><b>IBM Plex Sans KR</b></td><td>기본 본문 글꼴</td><td>SIL Open Font License 1.1</td></tr>
        </tbody></table></div></div>`;
      return;
    }
    if (cur === "qna") {
      setTitle("도움말 · QnA");
      el.innerHTML = `<div class="info-page">
        <div class="qna-search">${icon("search", "ic-14")}<input type="search" class="inp" id="qna-q" placeholder="질문이나 키워드로 검색…" aria-label="QnA 검색"></div>
        <div id="qna-list"></div>
      </div>`;
      const box = el.querySelector("#qna-list"), inp = el.querySelector("#qna-q");
      const draw = () => {
        const kw = (inp.value || "").trim().toLowerCase();
        const rows = INFO_QNA.filter(([q, a]) => !kw || q.toLowerCase().includes(kw) || a.toLowerCase().includes(kw));
        box.innerHTML = rows.length ? rows.map(([q, a]) => `<details class="qna-item" open>
          <summary><span class="qna-badge q">Q</span><span>${esc(q)}</span></summary>
          <div class="qna-ans"><span class="qna-badge a">A</span><div>${esc(a)}</div></div>
        </details>`).join("") : `<p class="muted">검색 결과가 없습니다.</p>`;
      };
      inp.oninput = draw;
      draw();
      return;
    }
    setTitle("사이트 소개");
    el.innerHTML = `<div class="info-page">
      <p><b>야호트래블 행사 관리 웹앱 (admin.yahotravel.co.kr)</b>은 여행 일정 · 인솔자(TC) 현장 진행 · 원가/정산 · 고객 안내를 한 곳에서 관리하는 웹 애플리케이션입니다.</p>
      <ul class="info-list">
        <li><b>버전</b>: ${esc(window.AppVersion)} · 빌드 ${esc(window.SiteVersion)} <button type="button" class="btn sm" id="info-chk">최신 버전 확인</button></li>
        <li><b>표준</b>: SH Standard (WebApp Common GUI · Plans 계열)</li>
        <li><b>문의</b>: 야호트래블 (${esc((window.APP_CONFIG && window.APP_CONFIG.tel) || "")})</li>
      </ul></div>`;
    const btn = el.querySelector("#info-chk"); if (btn) btn.onclick = () => checkUpdate(true);
  }
  /* 설정 페이지 모드: 헤더의 설정 아이콘(i-gear)을 숨기고 되돌아가기 아이콘(i-undo, 깜빡임)만 표시 */
  function setSettingsMode(on, backHref) {
    if (!app) return;
    const gear = app.querySelector('[data-act="settings"]');
    const back = app.querySelector('[data-act="settings-back"]');
    if (gear) gear.hidden = !!on;
    if (back) { back.hidden = !on; if (backHref) back.setAttribute("href", backHref); }
    if (on) closeSettings();
  }

  /* 설정 화면 구성
   *  · 헤더 설정 창(톱니): 테마 + (화면이 넣어 준 것: 일정 탭의 재생 막대) + 맨 아래 「상세 설정 ›」
   *  · 설정 페이지(#/settings, 레일 톱니): 모든 설정
   *  · 고객 공유 화면(bare)은 설정 페이지가 없으니 헤더 창에 모든 설정 */
  let headerExtra = null;   // 헤더 설정 창 맨 위에 넣을 요소 (setHeaderExtra)
  function setHeaderExtra(node) { headerExtra = node || null; }
  /* 설정 창 1행 = 추가 기능 아이콘: 페이지 공유 · 미리 받기(플랜 화면만 — setPrefetch) · 페이지 고정(다시 열 때 이 화면, 앱에 하나만) */
  const HOME_KEY = "yaho_admin_home_v1";
  const pinnedHome = () => { try { return localStorage.getItem(HOME_KEY) || ""; } catch (e) { return ""; } };
  const isPinnedHere = () => { const h = pinnedHome(); return !!h && h === location.hash; };
  // 로그아웃할 때: 고정한 페이지를 지운다 — 같은 기기로 다음 사람이 들어왔을 때 앞사람의 플랜 주소로 열리지 않게
  function clearHome() { try { localStorage.removeItem(HOME_KEY); } catch (e) { /* 무시 */ } refreshActs(); }
  let prefetch = null, dlBusy = null;   // prefetch: { run(onProgress) → Promise<{ failed }>, status() → { at, bytes, files, failed } | null }
  function setPrefetch(o) { prefetch = o || null; refreshActs(); }
  function dlTitle() {
    if (dlBusy) return `미리 받는 중… ${dlBusy[0]} / ${dlBusy[1]}`;
    const st = prefetch && prefetch.status();
    if (st && st.failed) return `일부만 받음 — ${st.failed}개를 못 받았습니다 (누르면 다시 받기)`;
    return st ? "미리 받음 (누르면 다시 받기)" : "미리 받기 — 일정 · 지도 · 파일을 기기에 받아 두면 통신 없이 열립니다";
  }
  // 아이콘만: 공유 · 미리 받기(플랜 화면만, 다 받았으면 녹색 · 일부만 받았으면 주황) · 페이지 고정. PC는 헤더에, 휴대폰은 설정 창 1행에 (css가 고른다)
  function actsInner() {
    const pinned = isPinnedHere(), bare = !opts.settingsPage, st = prefetch && prefetch.status();
    const b = (k, ic, title, cls) => `<button type="button" class="icon-btn pa ${cls || ""}" data-pa="${k}" title="${esc(title)}" aria-label="${esc(title)}">${icon(ic)}</button>`;
    return b("share", "share", "이 페이지 주소 공유")
      + (!bare && prefetch ? b("dl", "download", dlTitle(), dlBusy ? "busy" : st ? (st.failed ? "part" : "done") : "") : "")
      + (!bare ? b("pin", "pin", pinned ? "고정됨 — 누르면 풀기 (다시 열면 기본 화면)" : "페이지 고정 — 다시 열 때 이 화면으로 시작 (하나만)", pinned ? "on" : "") : "");
  }
  const actsHtml = () => `<div class="pop-acts">${actsInner()}</div>`;
  // 헤더 · 설정 창의 아이콘을 지금 상태로 다시 그린다 (화면 이동 · 받기 진행 · 고정 바꿈)
  function refreshActs() {
    if (!app) return;
    const h = app.querySelector(".hdr-acts"); if (h) { h.innerHTML = actsInner(); wireActs(h); }
    const p = app.querySelector("#settings-pop .pop-acts"); if (p) { p.innerHTML = actsInner(); wireActs(p); }
  }
  function wireActs(box) {
    box.querySelectorAll("[data-pa]").forEach(b => b.onclick = async () => {
      const k = b.dataset.pa;
      if (k === "share") { closeSettings(); shareSheet(); }
      else if (k === "pin") {
        const on = isPinnedHere();
        try { if (on) localStorage.removeItem(HOME_KEY); else localStorage.setItem(HOME_KEY, location.hash); } catch (e) { /* 무시 */ }
        toast(on ? "고정을 풀었습니다 — 다시 열면 기본 화면" : "고정했습니다 — 다시 열면 이 화면으로 시작합니다 (앞의 고정은 풀림)");
        refreshActs();
      } else if (k === "dl" && prefetch && !dlBusy) {
        const pf = prefetch; dlBusy = [0, 0]; refreshActs(); toast("미리 받기를 시작했습니다");
        try {
          const r = await pf.run((d, t) => { dlBusy = [d, t]; app.querySelectorAll('[data-pa="dl"]').forEach(x => { x.title = dlTitle(); }); });
          dlBusy = null;
          // 못 받은 것이 있으면 「받았다」고 하지 않는다 — 통신 없이 열었을 때 지도 · 파일 일부가 비어 보인다
          if (r && r.failed) toast(`일부만 받았습니다 — ${r.failed}개를 받지 못했습니다. 통신이 좋은 곳에서 다시 눌러 주세요`, { ms: 6000 });
          else toast("미리 받았습니다 — 통신 없이도 열립니다");
        } catch (e) { dlBusy = null; toast("미리 받지 못했습니다: " + (e.message || e)); }
        refreshActs();
      }
    });
  }
  /* 설정 (Common GUI · Plans 계열 「설정」) — 둘로 나눈다
   *  · 현재 화면 설정 판(헤더 톱니): 1행 추가 기능 아이콘(휴대폰) → 「이 화면」 → 테마 12종(theme-icon.css) → 가장 아래 단독 행 「상세 설정으로 →」
   *    내용이 커져도 한 화면(100dvh - --header-h - 12px) 안에 들어오고 넘치면 내부 스크롤.
   *  · 전체 설정 페이지(#/settings, 레일 톱니): 번호 없는 접기/펼치기 섹션(border 없음) — 기본세팅 · 지도세팅 · 기타
   *  · 고객 공유 화면(bare)은 설정 페이지가 없으니 판에 모든 설정
   *  모든 값은 고르는 즉시 적용하고 이 기기에만 기억한다(util.js readSettings · saveSettings) */
  const FONT_OPTS = [["base", "기본"], ["system", "고딕"], ["serif", "명조"]];
  const ACCENT_OPTS = [["base", "자동(테마)", "var(--accent-theme, var(--fg))"], ["blue", "파랑", "#2456a6"], ["orange", "주황", "#c4621a"], ["purple", "보라", "#6b3fa0"], ["red", "빨강", "#b3261e"]];
  const themeNameOf = CG.themeNameOf;
  const themeHtml = CG.renderThemePicker;
  const customThemeHtml = CG.renderCustomThemeBox;
  function basicSettingsHtml(s, inPop) {
    const pct = Math.round((s.fontScale || 1) * 100);
    const fontVal = s.font === "default" ? "base" : s.font === "gothic" ? "system" : (s.font || "base");
    const railSide = s.railSide === "right" ? "right" : "left";
    return themeHtml(s) + (inPop ? "" : customThemeHtml(s))
      + `<div class="row"><span>글자 크기</span>
        <span class="fs-ctrl"><span class="seg"><button type="button" data-fs-step="-0.1" title="글자 더 작게">더 작게</button><button type="button" data-fs-reset="1" title="100%로 되돌리기">기본크기</button><button type="button" data-fs-step="0.1" title="글자 더 크게">더 크게</button></span><span class="fs-val">${pct}%</span></span></div>
      <div class="row"><span>글꼴</span>
        <span class="seg">${FONT_OPTS.map(([v, l]) => `<button type="button" data-font="${v}" class="${fontVal === v ? "on" : ""}">${l}</button>`).join("")}</span></div>`
      + (!inPop && opts && opts.settingsPage ? `<div class="row"><span>레일 위치</span>
        <span class="seg">${[["left", "왼쪽"], ["right", "오른쪽"]].map(([v, l]) => `<button type="button" data-railside="${v}" class="${railSide === v ? "on" : ""}">${l}</button>`).join("")}</span></div>` : "")
      + `<div class="row"><span>강조색</span>
        <div class="accents">${ACCENT_OPTS.map(([v, l, c]) => `<button type="button" data-accent="${v}" class="acc ${(s.accent || "base") === v ? "on" : ""}" title="${l}" aria-label="${l}" aria-pressed="${(s.accent || "base") === v}"><span style="background:${c}"></span></button>`).join("")}</div></div>`;
  }
  const PREFETCH_NOTE = { wifi: "Wi-Fi에 연결됐을 때만 다가오는 플랜의 지도 · 자료를 미리 받습니다.", always: "모바일 데이터에서도 지도 · 자료를 미리 받습니다.", never: "자동으로 미리 받지 않고, 필요할 때만 수동으로 받습니다." };
  function mapSettingsHtml(s) {
    const curApp = s.mapApp || "naver", pf = s.mapPrefetch || "wifi";
    const mfs = Math.round((s.mapFontScale || 1) * 100);
    const roads = s.mapRoads != null ? s.mapRoads : 1;
    const jpReady = !!window.JAPAN_PREFS;
    return CG.renderSeaPicker(s) + `
      <div class="row"><span>도로 표시</span>
        <span class="cg-map-pop-seg">${[0, 1, 2].map(v => `<button type="button" class="cg-map-pop-circle" data-mroad="${v}" aria-pressed="${roads === v}" title="${v === 0 ? "도로 숨김" : v === 1 ? "고속 · 국도" : "모든 도로"}">${v}</button>`).join("")}</span></div>
      <div class="row"><span>화면 배치</span>
        <span class="seg">${[["auto", "자동"], ["vertical", "세로보기"], ["split", "2단 보기"]].map(([v, l]) => `<button type="button" data-mlayout="${v}" class="${(s.mapLayout || "auto") === v ? "on" : ""}">${l}</button>`).join("")}</span></div>
      <div class="row"><span>세로보기 순서</span>
        <span class="seg">${[["map-first", "지도 우선"], ["plan-first", "일정 우선"]].map(([v, l]) => `<button type="button" data-mvorder="${v}" class="${(s.mapVerticalOrder || "map-first") === v ? "on" : ""}">${l}</button>`).join("")}</span></div>
      <div class="row"><span>2단 보기 지도 위치</span>
        <span class="seg">${[["left", "왼쪽"], ["right", "오른쪽"]].map(([v, l]) => `<button type="button" data-msplit="${v}" class="${(s.mapSplitSide || "left") === v ? "on" : ""}">${l}</button>`).join("")}</span></div>
      <div class="row"><span>지도 타이틀바</span>
        <label class="chk-row"><input type="checkbox" data-mtitlebar ${s.mapShowTitlebar !== false ? "checked" : ""}> 표시</label></div>
      <div class="row"><span>지도 글자 크기</span>
        <span class="fs-ctrl"><span class="seg"><button type="button" data-mfs-step="-0.1">더 작게</button><button type="button" data-mfs-reset="1">기본크기</button><button type="button" data-mfs-step="0.1">더 크게</button></span><span class="fs-val">${mfs}%</span></span></div>
      <div class="row"><span>지도 미리 받기</span>
        <div class="pf-col"><span class="seg">${[["wifi", "Wi-Fi에서만"], ["always", "항상"], ["never", "미리 받지 않음"]].map(([v, l]) => `<button type="button" data-mprefetch="${v}" class="${pf === v ? "on" : ""}">${l}</button>`).join("")}</span>
        <div class="muted" style="font-size:12px;margin-top:4px">${PREFETCH_NOTE[pf] || PREFETCH_NOTE.wifi}</div></div></div>
      <div class="set-sec">저장한 지도 자료</div>
      <table class="map-data-tbl"><thead><tr><th>나라</th><th>행정지도</th><th>도로정보</th></tr></thead><tbody>
        <tr><td>일본</td>
          <td><span>${jpReady ? "340KB (N03)" : "필요 시 받음"}</span> <button type="button" class="icon-btn sm-ic" data-mdata="refresh-jp" title="행정지도 새로고침" aria-label="일본 행정지도 새로고침">${icon("refresh-cw", "ic-14")}</button></td>
          <td><span>1°×1° 타일 (OSM)</span> <button type="button" class="icon-btn sm-ic" data-mdata="clear-cache" title="저장된 지도 캐시 지우기" aria-label="저장된 지도 캐시 지우기">${icon("trash", "ic-14")}</button></td></tr>
      </tbody></table>
      <div class="set-sec">기본 지도 앱 <small class="muted">위치를 누르면 이 앱으로 엽니다</small></div>
      <div class="apps-grid">${Shell.MAP_APPS.map(([v, l, ch, col]) => `<button type="button" data-mapapp="${v}" class="app-mark-btn ${curApp === v ? "on" : ""}" aria-pressed="${curApp === v}">
        <span class="app-mark" style="background:${col}">${ch}</span><span class="app-mark-l">${l}</span></button>`).join("")}</div>`;
  }
  function scheduleYearSettingsHtml(s) {
    return `<div class="row"><span>잔디 표시 (1년 보기)</span>
      <span class="chk-group">
        <label class="chk-row"><input type="checkbox" data-yg="ygShowDow" ${s.ygShowDow !== false ? "checked" : ""}> 요일표시</label>
        <label class="chk-row"><input type="checkbox" data-yg="ygShowMonthUnit" ${s.ygShowMonthUnit !== false ? "checked" : ""}> 월 표시</label>
        <label class="chk-row"><input type="checkbox" data-yg="ygShowHolidays" ${s.ygShowHolidays !== false ? "checked" : ""}> 휴일표시</label>
      </span></div>`;
  }
  function appHtml(s) {
    return `${opts.settingsExtra ? opts.settingsExtra() : ""}
      <div class="row"><span>일정 재생 · 일정마다</span>
        <span class="seg">${[2, 3, 5, 8].map(v => `<button type="button" data-dwell="${v}" class="${(s.dwell || 3) == v ? "on" : ""}">${v}초</button>`).join("")}</span></div>
      <div class="row"><span>고정 안 하면 지금으로</span>
        <span class="seg">${[5, 10, 20, 30].map(v => `<button type="button" data-snap="${v}" class="${(s.snapBack || 10) == v ? "on" : ""}">${v}초</button>`).join("")}</span></div>
      <div class="row"><span>상호 표기</span>
        <span class="seg">${[["ja", "일본어"], ["ko", "한국어"]].map(([v, l]) => `<button type="button" data-pl="${v}" class="${(s.placeLang || "ja") === v ? "on" : ""}">${l}</button>`).join("")}</span></div>`;
  }
  const allSettingsHtml = s => basicSettingsHtml(s, true) + mapSettingsHtml(s) + `<div class="set-sec">기타</div>` + appHtml(s);
  // 버튼을 누르면 저장 · 적용하고 rerender()로 다시 그린다 (상호 표기 · 지도 앱은 화면을 다시 연다 — 링크가 바뀐다)
  function wireSettings(box, rerender, inPop) {
    const s = readSettings();
    const set = (k, v, apply) => { s[k] = v; saveSettings(s); if (apply) applySettings(s); rerender(); };
    const reopen = () => window.dispatchEvent(new HashChangeEvent("hashchange"));
    box.querySelectorAll("[data-theme]").forEach(b => b.onclick = () => {
      const th = b.dataset.theme;
      set("theme", th, true);
      if (th === "custom" && inPop) toast("테마: 사용자 · 세 색은 전체 설정에서 고칩니다");
      else toast("테마: " + themeNameOf(th));
    });
    box.querySelectorAll("[data-ct]").forEach(inp => inp.oninput = () => {
      const ct = Object.assign({}, DEFAULT_CUSTOM_THEME, s.customTheme || {});
      ct[inp.dataset.ct] = inp.value;
      s.customTheme = ct; saveSettings(s); applySettings(s);
    });
    box.querySelectorAll("[data-ct]").forEach(inp => inp.onchange = () => rerender());
    const fixBtn = box.querySelector("[data-ct-fix]");
    if (fixBtn) fixBtn.onclick = () => {
      const ct = Object.assign({}, DEFAULT_CUSTOM_THEME, s.customTheme || {});
      const dark = isDarkHex(ct.bg);
      ct.fg = dark ? "#f2f5f3" : "#141615";
      if (contrastRatio(ct.bg, ct.accent) < 3) ct.accent = dark ? "#ffd400" : "#0d7a6b";
      s.customTheme = ct; saveSettings(s); applySettings(s); rerender(); toast("대비를 기준에 맞췄습니다");
    };
    box.querySelectorAll("[data-fs-step]").forEach(b => b.onclick = () => {
      const next = Math.max(0.7, Math.min(1.6, Math.round(((s.fontScale || 1) + parseFloat(b.dataset.fsStep)) * 10) / 10));
      set("fontScale", next, true);
    });
    box.querySelectorAll("[data-fs-reset]").forEach(b => b.onclick = () => set("fontScale", 1, true));
    box.querySelectorAll("[data-font]").forEach(b => b.onclick = () => set("font", b.dataset.font, true));
    box.querySelectorAll("[data-railside]").forEach(b => b.onclick = () => {
      set("railSide", b.dataset.railside, true);
      toast("레일 위치: " + (b.dataset.railside === "right" ? "오른쪽" : "왼쪽"));
    });
    box.querySelectorAll("[data-accent]").forEach(b => b.onclick = () => set("accent", b.dataset.accent, true));
    box.querySelectorAll("[data-mapsea]").forEach(b => b.onclick = () => set("mapSea", b.dataset.mapsea, true));
    box.querySelectorAll("[data-csea]").forEach(inp => inp.oninput = () => {
      const cs = Object.assign({}, DEFAULT_CUSTOM_SEA, s.customSea || {});
      cs[inp.dataset.csea] = inp.value; s.customSea = cs; saveSettings(s); applySettings(s);
    });
    box.querySelectorAll("[data-mroad]").forEach(b => b.onclick = () => set("mapRoads", +b.dataset.mroad));
    box.querySelectorAll("[data-mprefetch]").forEach(b => b.onclick = () => set("mapPrefetch", b.dataset.mprefetch));
    box.querySelectorAll("[data-mdata]").forEach(b => b.onclick = async () => {
      if (b.dataset.mdata === "refresh-jp") {
        toast("일본 행정지도를 불러오는 중…");
        if (window.TripMap && TripMap.ready) await TripMap.ready();
        rerender(); toast("일본 행정지도 준비 완료");
      } else if (b.dataset.mdata === "clear-cache") {
        if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); }
        toast("저장된 지도 캐시를 비웠습니다");
      }
    });
    box.querySelectorAll("[data-mlayout]").forEach(b => b.onclick = () => set("mapLayout", b.dataset.mlayout));
    box.querySelectorAll("[data-mvorder]").forEach(b => b.onclick = () => set("mapVerticalOrder", b.dataset.mvorder));
    box.querySelectorAll("[data-msplit]").forEach(b => b.onclick = () => set("mapSplitSide", b.dataset.msplit));
    const mtb = box.querySelector("[data-mtitlebar]");
    if (mtb) mtb.onchange = () => set("mapShowTitlebar", mtb.checked);
    box.querySelectorAll("[data-mfs-step]").forEach(b => b.onclick = () => {
      const next = Math.max(0.7, Math.min(1.6, Math.round(((s.mapFontScale || 1) + parseFloat(b.dataset.mfsStep)) * 10) / 10));
      set("mapFontScale", next);
    });
    box.querySelectorAll("[data-mfs-reset]").forEach(b => b.onclick = () => set("mapFontScale", 1));
    box.querySelectorAll("[data-yg]").forEach(inp => inp.onchange = () => set(inp.dataset.yg, inp.checked));
    box.querySelectorAll("[data-mapapp]").forEach(b => b.onclick = () => { set("mapApp", b.dataset.mapapp); if (!location.hash.startsWith("#/settings")) reopen(); });
    box.querySelectorAll("[data-dwell]").forEach(b => b.onclick = () => set("dwell", +b.dataset.dwell));
    box.querySelectorAll("[data-snap]").forEach(b => b.onclick = () => set("snapBack", +b.dataset.snap));
    box.querySelectorAll("[data-pl]").forEach(b => b.onclick = () => { s.placeLang = b.dataset.pl; saveSettings(s); closeSettings(); rerender(); reopen(); });
    const resetAll = box.querySelector("[data-reset-all]");
    if (resetAll) resetAll.onclick = () => {
      const def = { theme: "system", fontScale: 1, railSide: "right", mapSea: "sky", mapShowTitlebar: true, mapLayout: "auto", mapVerticalOrder: "map-first", mapSplitSide: "left", mapFontScale: 1, mapRoads: 1, mapPrefetch: "wifi", ygShowDow: true, ygShowMonthUnit: true, ygShowHolidays: true };
      saveSettings(def); applySettings(def); rerender(); toast("설정을 기본값으로 되돌렸습니다");
    };
    if (opts.onSettings) opts.onSettings(box);
  }
  function renderPop() {
    const pop = document.getElementById("settings-pop"), s = readSettings(), full = !opts.settingsPage;
    pop.innerHTML = `<div class="pop-scroll">${actsHtml()}`
      + (full ? allSettingsHtml(s) + `<div class="muted" style="font-size:12px;margin-top:8px">${window.AppVersion} · ${window.SiteVersion}</div>`
        : `<div class="set-sec">이 화면</div><div class="pop-here">${headerExtra ? "" : `<p class="muted" style="font-size:13px;margin:2px 0 4px">이 화면에만 해당하는 설정은 없습니다</p>`}</div>`
          + themeHtml(s))
      + `</div>`
      + (full ? "" : `<a class="pop-more" href="#/settings">상세 설정으로 →</a>`);
    if (headerExtra && !full) { headerExtra.classList.add("pop-extra"); pop.querySelector(".pop-here").appendChild(headerExtra); }
    else if (headerExtra) { headerExtra.classList.add("pop-extra"); pop.querySelector(".pop-acts").after(headerExtra); }
    wireSettings(pop, renderPop, true); wireActs(pop);
    const more = pop.querySelector(".pop-more"); if (more) more.onclick = () => closeSettings();
  }
  function closeSettings() { const pop = document.getElementById("settings-pop"); if (pop) pop.classList.remove("open"); app && app.classList.remove("pop-open"); }
  function toggleSettings() {
    const pop = document.getElementById("settings-pop");
    if (pop.classList.contains("open")) return closeSettings();
    renderPop(); pop.classList.add("open"); app.classList.add("pop-open");
  }
  // 전체 설정 페이지 (Common GUI settings-sections · no-dup-page-title · settings-back-undo-icon)
  // 중복 <h1> 타이틀을 두지 않고(헤더에 제목 표시), 번호 없는 접기/펼치기 섹션(border 없음)으로 구성한다
  function settingsPage(el, backHref) {
    setSettingsMode(true, backHref || "#/plans");
    setPanel("설정", `<div class="info-nav">
      <a class="nav-item" href="#/settings" data-jump="set-basic">기본세팅</a>
      <a class="nav-item" href="#/settings" data-jump="set-map">지도세팅</a>
      <a class="nav-item" href="#/settings" data-jump="set-sched">일정 · 잔디 세팅</a>
      <a class="nav-item" href="#/settings" data-jump="set-etc">기타</a>
    </div>`);
    const pbody = app.querySelector(".panel-body");
    if (pbody) pbody.querySelectorAll("[data-jump]").forEach(a => a.onclick = e => {
      e.preventDefault();
      const target = document.getElementById(a.dataset.jump);
      if (target) { target.open = true; target.scrollIntoView({ behavior: "smooth", block: "start" }); }
    });
    const draw = () => {
      const s = readSettings();
      el.innerHTML = `<div class="set-page">
        <p class="sub" style="margin-bottom:14px">이 기기(브라우저)에만 저장됩니다 · 고르는 즉시 적용</p>
        <details class="set-group" id="set-basic" open>
          <summary>기본세팅</summary>
          <div class="set-group-body">${basicSettingsHtml(s, false)}</div>
        </details>
        <details class="set-group" id="set-map" open>
          <summary>지도세팅</summary>
          <div class="set-group-body">${mapSettingsHtml(s)}</div>
        </details>
        <details class="set-group" id="set-sched" open>
          <summary>일정 · 잔디 세팅</summary>
          <div class="set-group-body">${scheduleYearSettingsHtml(s)}</div>
        </details>
        <details class="set-group" id="set-etc" open>
          <summary>기타</summary>
          <div class="set-group-body">${appHtml(s)}
            <div class="row"><span>되돌리기</span><button type="button" class="btn sm" data-reset-all>설정 기본값으로</button></div>
          </div>
        </details>
        <p class="muted" style="font-size:12px;margin-top:20px">${window.AppVersion} · ${window.SiteVersion}</p>
      </div>`;
      wireSettings(el.querySelector(".set-page"), draw, false);
    };
    draw();
  }
  /* 헤더 「지도 고정」 (일정 탭, 지도 위 · 일정 아래로 쌓이는 좁은 화면에서만 버튼이 보인다 — css)
   *  · 끔(기본): 지도와 일정이 한 페이지로 이어져, 화면을 밀면 지도가 위로 올라가고 일정은 상자 안 스크롤 없이 전부 펼친다
   *  · 켬: 지도를 화면 위에 두고 일정만 아래 상자 안에서 넘긴다 (재생하며 지도를 계속 볼 때) */
  function setMapFix(on) { const b = app && app.querySelector('[data-act="mapfix"]'); if (b) b.hidden = !on; applyMapFix(); }
  function applyMapFix() {
    if (!app) return;
    const b = app.querySelector('[data-act="mapfix"]'), fixed = !!readSettings().mapFixed && b && !b.hidden;
    app.classList.toggle("map-fixed", fixed);
    if (b) { b.classList.toggle("on", fixed); b.title = fixed ? "지도 고정 풀기" : "지도 고정"; b.setAttribute("aria-label", b.title); }
    window.dispatchEvent(new Event("resize"));
  }

  /* 아래 서랍 (Plans 계열 「서랍」 › 아래 서랍) — document.body 에 붙는다(portal). 하나만 열린다.
   *  처음 높이(peek) = 주요 칸(main) 아래 20px까지. 손잡이 · 머리를 위로 반 넘게 끌면 자세히(전체), 자세히에서 내리면 peek,
   *  peek 에서 90px 넘게 더 내리면 닫힌다. 바깥(--scrim)을 누르거나 Esc 로도 닫는다. 끄는 동안 글은 선택되지 않는다.
   *  o: { title, main: 주요 칸 html, more: 자세히 html, wire(box), onClose } → { el, close } */
  let curSheet = null;
  function sheet(o) {
    if (curSheet) curSheet.close(true);
    const scrim = document.createElement("div"), sh = document.createElement("div");
    scrim.className = "sheet-scrim"; sh.className = "sheet"; sh.setAttribute("role", "dialog"); sh.setAttribute("aria-label", o.title || "자세히");
    sh.innerHTML = `<div class="sheet-grip" aria-hidden="true"><span></span></div>
      <div class="sheet-head"><b class="sheet-title">${esc(o.title || "")}</b>
        <button class="icon-btn" data-sheet="close" title="닫기" aria-label="닫기">${icon("x")}</button></div>
      <div class="sheet-body"><div class="sheet-main">${o.main || ""}</div>${o.more ? `<div class="sheet-more">${o.more}</div>` : ""}</div>`;
    document.body.append(scrim, sh);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let full = 0, peek = 0, y = 0, state = "peek", closed = false;
    const place = (v, anim) => { y = Math.max(0, Math.min(full, v)); sh.style.transition = anim && !reduce ? "transform .25s ease" : "none"; sh.style.transform = `translateY(${y}px)`; };
    function measure() {
      full = sh.offsetHeight;
      const m = sh.querySelector(".sheet-main");
      const p = m.offsetTop + m.offsetHeight + 20 + sh.querySelector(".sheet-body").offsetTop;
      peek = Math.min(full, p);
      return full - peek;   // peek 일 때 내려가 있는 거리
    }
    function close(now) {
      if (closed) return; closed = true; curSheet = null;
      document.removeEventListener("keydown", onKey);
      const done = () => { scrim.remove(); sh.remove(); if (o.onClose) o.onClose(); };
      if (now || reduce) return done();
      scrim.classList.remove("show"); place(full + 40, true); setTimeout(done, 250);
    }
    const onKey = e => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    scrim.onclick = () => close();
    sh.querySelector('[data-sheet="close"]').onclick = () => close();
    // 끌기: 손잡이 · 머리에서 시작
    let drag = null;
    const down = e => { if (e.target.closest("button, a")) return; drag = { y0: e.clientY, from: y }; sh.classList.add("dragging"); sh.setPointerCapture(e.pointerId); };
    const move = e => { if (drag) place(drag.from + (e.clientY - drag.y0)); };
    const up = e => {
      if (!drag) return;
      const dy = e.clientY - drag.y0, peekY = full - peek; drag = null; sh.classList.remove("dragging");
      if (state === "peek") {
        if (dy > 90) return close();
        if (dy < -peekY / 2) { state = "full"; place(0, true); } else place(peekY, true);
      } else {
        if (dy > peekY + 90) return close();
        if (dy > 40) { state = "peek"; place(peekY, true); } else place(0, true);
      }
    };
    [".sheet-grip", ".sheet-head"].forEach(s => sh.querySelector(s).addEventListener("pointerdown", down));
    sh.addEventListener("pointermove", move); sh.addEventListener("pointerup", up); sh.addEventListener("pointercancel", up);
    if (o.wire) o.wire(sh);
    // 아래에서 올라오며 peek 자리에 선다
    place(sh.offsetHeight + 40); const peekY = measure();
    requestAnimationFrame(() => { scrim.classList.add("show"); place(peekY, true); });
    curSheet = { el: sh, close };
    return curSheet;
  }
  const closeSheet = () => { if (curSheet) curSheet.close(); };

  /* 공유 서랍 (Plans 계열 「서랍」 › 공유 서랍) — 헤더 · 설정 판의 공유 아이콘
   *  1 지금 주소 · (고객 공유 화면 주소) · 2 주소 복사 · 3 다른 앱으로 공유(되는 브라우저만) · 4 공유 범위 안내
   *  화면이 setShareInfo({ note, extra: [{ label, url }] }) 로 안내 · 덧붙일 주소를 넘긴다(화면을 옮기면 app.js 가 비운다) */
  let shareInfo = null;
  function setShareInfo(o) { shareInfo = o || null; }
  function shareSheet() {
    const url = location.href, info = shareInfo || {};
    const line = (label, u, k) => `<div class="share-url"><span class="muted">${esc(label)}</span><span class="u" title="${esc(u)}">${esc(u)}</span>
        <button class="btn sm" data-copy="${k}">${icon("copy", "ic-14")} 주소 복사</button></div>`;
    const urls = [url, ...(info.extra || []).map(x => x.url)];
    sheet({
      title: "이 페이지 공유",
      main: line("이 화면", url, 0) + (info.extra || []).map((x, i) => line(x.label, x.url, i + 1)).join("")
        + (navigator.share ? `<button class="btn" data-share>${icon("share", "ic-14")} 다른 앱으로 공유</button>` : "")
        + `<p class="muted share-note">${esc(info.note || "로그인한 사람 중 이 화면을 볼 수 있는 사람만 열 수 있습니다")}</p>`,
      wire: box => {
        box.querySelectorAll("[data-copy]").forEach(b => b.onclick = () => copyText(urls[+b.dataset.copy], "복사했습니다"));
        const sb = box.querySelector("[data-share]"); if (sb) sb.onclick = () => navigator.share({ title: document.title, url }).catch(() => {});
      }
    });
  }

  function copyText(text, okMsg) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
      .then(() => toast(okMsg || "복사했습니다"))
      .catch(() => modal(`<h3>복사하기</h3><p class="muted" style="font-size:13px">자동 복사가 막혀 있습니다. 아래 글자를 길게 눌러 복사하세요.</p><textarea class="inp" rows="3" style="width:100%" readonly>${esc(text)}</textarea><div style="margin-top:10px"><button class="btn" onclick="Shell.closeModal()">닫기</button></div>`));
  }

  function modal(html, wide) {
    const m = document.getElementById("modal");
    m.querySelector(".modal").innerHTML = html;
    m.querySelector(".modal").classList.toggle("wide", !!wide);
    m.classList.add("open");
    return m.querySelector(".modal");
  }
  function closeModal() { document.getElementById("modal")?.classList.remove("open"); }

  function toast(msg, opts) {
    opts = opts || {};
    clearTimeout(toastTimer);
    if (opts.corner) {
      const t = document.querySelector(".toast");
      t.textContent = msg; t.classList.add("corner", "show");
      toastTimer = setTimeout(() => t.classList.remove("show"), opts.ms || 2600);
      return;
    }
    if (CG.showToast(app, msg, opts)) return;
    const t = document.querySelector(".toast");
    t.textContent = msg; t.classList.remove("corner"); t.classList.add("show");
    toastTimer = setTimeout(() => t.classList.remove("show"), opts.ms || 1600);
  }

  return { mount, closeSettings, sheet, closeSheet, setShareInfo, setRail, setRailHref, setPlanRail, setHeaderExtra, setMapFix, setSettingsMode, settingsPage, infoPage, openPanel, setPrefetch, pinnedHome, clearHome, setTitle, setPanel, view, freshView, setTabs, refreshRailFoot, toast, modal, closeModal, copyText, ck };
})());
