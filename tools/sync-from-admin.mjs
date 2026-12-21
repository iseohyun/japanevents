#!/usr/bin/env node
/**
 * @file tools/sync-from-admin.mjs
 * @description admin.yahotravel.co.kr(저장소 yahotravel-admin)의 「행사」 화면을 이 사이트로 그대로 복사한다.
 *   원본은 admin 한 곳이다. 아래 COPY 목록의 파일은 이 저장소에서 손으로 고치지 않는다 — admin에서 고치고 커밋한 뒤 이 도구를 돌린다.
 *   admin의 커밋된 판(HEAD)만 가져온다 — admin에서 고치는 중인(커밋 안 한) 내용은 섞이지 않는다.
 *   이 사이트만의 파일은 index.html · js/app.js · css/site.css · icons/ · CNAME 뿐이다.
 *
 *   node tools/sync-from-admin.mjs            admin HEAD → 복사, index.html 의 ?v= 판 번호 갱신, admin-source.json 기록
 *   node tools/sync-from-admin.mjs --check    복사본이 admin-source.json 에 적힌 판과 같고 ?v= 가 맞는지 검사 (CI도 이 검사)
 *                                             admin 저장소가 옆에 있으면 그 커밋의 파일과 한 바이트씩 비교, 없으면(CI) 적어 둔 해시로 비교
 *   --admin <경로>                            admin 저장소 위치 (기본 ../yahotravel-admin)
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const CHECK = args.includes("--check");
const ai = args.indexOf("--admin");
const ADMIN = resolve(ROOT, ai >= 0 ? args[ai + 1] : "../yahotravel-admin");

// admin 에서 그대로 가져오는 파일 (경로가 두 저장소에서 같다)
const COPY = [
  "css/tokens.css", "css/shell.css", "css/app-tokens.css", "css/app.css",
  "css/icon-roles.json", "css/plans-icon-roles.json",
  "js/util.js", "js/shell.js", "js/map.js",
  "js/views/overview.js", "js/views/mapview.js", "js/views/calendar.js", "js/views/events.js",
  "data/events-jp.js", "data/japan.js", "data/holidays-jp.js", "data/holidays-kr.js",
];
// 이 사이트만의 파일 — 판 번호(?v=) 계산에 넣는다
const OWN = ["js/app.js", "css/site.css"];
const SRC_FILE = join(ROOT, "admin-source.json");
const sha = b => createHash("sha256").update(b).digest("hex");

const git = (...a) => execFileSync("git", ["-C", ADMIN, ...a], { maxBuffer: 64 << 20 });
const hasAdmin = existsSync(join(ADMIN, ".git"));

// 판 번호: 복사본 + 이 사이트 파일 내용으로 정한다 — 어느 쪽이 바뀌어도 새 번호, 안 바뀌면 그대로
function version() {
  const h = createHash("sha256");
  for (const f of [...COPY, ...OWN]) h.update(f).update(readFileSync(join(ROOT, f)));
  return h.digest("hex").slice(0, 10);
}
function stampIndex(v, write) {
  const p = join(ROOT, "index.html");
  const src = readFileSync(p, "utf8");
  const out = src.replace(/\?v=[0-9a-f]{10}"/g, `?v=${v}"`).replace(/<meta name="build" content="[^"]*">/, `<meta name="build" content="${v}">`);
  if (write && out !== src) writeFileSync(p, out);
  return out === src;
}

if (!CHECK) {
  if (!hasAdmin) { console.error(`admin 저장소를 찾지 못했습니다: ${ADMIN}`); process.exit(1); }
  const commit = git("rev-parse", "HEAD").toString().trim();
  const dirty = git("status", "--porcelain", "--", ...COPY).toString().trim();
  const files = {};
  for (const f of COPY) {
    const buf = git("show", `${commit}:${f}`);
    mkdirSync(dirname(join(ROOT, f)), { recursive: true });
    writeFileSync(join(ROOT, f), buf);
    files[f] = sha(buf);
  }
  const siteVersion = (readFileSync(join(ROOT, "js/shell.js"), "utf8").match(/window\.SiteVersion = "([^"]+)"/) || [])[1] || "";
  writeFileSync(SRC_FILE, JSON.stringify({ repo: "yahotravel/yahotravel-admin", commit, siteVersion, files }, null, 2) + "\n");
  const v = version();
  stampIndex(v, true);
  console.log(`admin ${commit.slice(0, 7)} (${siteVersion}) 에서 ${COPY.length}개 파일을 복사했습니다. 판 번호 ${v}`);
  if (dirty) console.log(`참고: admin 에 커밋하지 않은 변경이 있어 가져오지 않았습니다:\n${dirty}`);
} else {
  let bad = 0;
  const rec = JSON.parse(readFileSync(SRC_FILE, "utf8"));
  for (const f of COPY) {
    const mine = readFileSync(join(ROOT, f));
    const want = hasAdmin ? sha(git("show", `${rec.commit}:${f}`)) : rec.files[f];
    if (sha(mine) !== want) { console.error(`✗ ${f} 가 admin ${rec.commit.slice(0, 7)} 의 파일과 다릅니다 — 이 저장소에서 고치지 말고 admin 에서 고친 뒤 sync 를 돌리세요`); bad++; }
  }
  if (!stampIndex(version(), false)) { console.error("✗ index.html 의 ?v= 판 번호가 맞지 않습니다 — node tools/sync-from-admin.mjs 를 돌리세요"); bad++; }
  if (bad) process.exit(1);
  console.log(`✓ 복사본 ${COPY.length}개가 admin ${rec.commit.slice(0, 7)} (${rec.siteVersion}) 과 같고 판 번호도 맞습니다`);
}
