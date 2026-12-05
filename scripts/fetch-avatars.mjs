// Fetch each library blogger's profile photo into public/avatars/<id>.<ext> and record it
// in lib/data/bloggers.json (field "avatar"). Internal demo use only.
//
//   node scripts/fetch-avatars.mjs                 # bloggers that have no avatar yet
//   node scripts/fetch-avatars.mjs --force         # everyone again
//   node scripts/fetch-avatars.mjs --only=b001,b017
//
// YouTube: og:image from the channel page (plain HTTP). Instagram / TikTok / 小红书: headless
// Chrome (playwright-core + the local Chrome install), reading the avatar <img> on the page.
// Each blogger gets one retry; a failure keeps the initials avatar. Writes a report to
// .data/avatars-report.md.

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const LIB = path.join(ROOT, "lib/data/bloggers.json");
const OUT_DIR = path.join(ROOT, "public/avatars");
const REPORT = path.join(ROOT, ".data/avatars-report.md");
const CHROME = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")).map(([k, v]) => [k, v ?? true]));
const only = args.only ? new Set(String(args.only).split(",")) : null;
const DELAY = Number(args.delay ?? 3000);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jitter = () => sleep(DELAY + Math.random() * DELAY);

// Platform placeholder pictures: a hit on these means the blogger has no photo of their own.
const DEFAULT_PICS = [/musically-maliva-obj\/1594805258216454/, /44884218_345707102882519_2446069589734326272_n/, /fe-platform\//, /default_avatar|avatar\/default/i];

const lib = JSON.parse(fs.readFileSync(LIB, "utf8"));
fs.mkdirSync(OUT_DIR, { recursive: true });

let browser, ctx;
async function context() {
  if (!ctx) {
    browser = await chromium.launch({ executablePath: CHROME, headless: true });
    ctx = await browser.newContext({ locale: "en-US", viewport: { width: 1280, height: 900 } });
  }
  return ctx;
}

async function youtubeUrl(url) {
  const res = await fetch(url, { headers: { "user-agent": UA, "accept-language": "en" }, signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  const m = html.match(/<meta property="og:image" content="([^"]+)"/);
  if (!m) throw new Error("no og:image");
  return m[1];
}

async function browserUrl(b) {
  const page = await (await context()).newPage();
  try {
    const res = await page.goto(b.url, { waitUntil: "domcontentloaded", timeout: 30000 });
    if (res && res.status() >= 400) throw new Error(`HTTP ${res.status()}`);
    await page.waitForTimeout(4500);
    const found = await page.evaluate((platform) => {
      const imgs = [...document.images];
      const pick = (f) => imgs.find(f)?.src;
      if (platform === "tiktok") {
        const m = document.documentElement.innerHTML.match(/"avatarLarger":"([^"]+)"/);
        return pick((i) => /ImgAvatar/.test(i.className)) || (m && JSON.parse(`"${m[1]}"`));
      }
      if (platform === "instagram") {
        const og = document.querySelector('meta[property="og:image"]')?.content;
        return pick((i) => /profile picture/i.test(i.alt)) || (og && /-19\//.test(og) ? og : null);
      }
      if (platform === "xiaohongshu") {
        return pick((i) => /user-image/.test(i.className) && /sns-avatar/.test(i.src)) || pick((i) => /sns-avatar/.test(i.src));
      }
      return null;
    }, b.platform);
    if (!found) throw new Error(/login|log in|登录/i.test(await page.title()) ? "login wall" : "avatar not on page");
    return found;
  } finally {
    await page.close();
  }
}

async function download(src, id, referer) {
  const url = src.startsWith("//") ? `https:${src}` : src;
  if (DEFAULT_PICS.some((r) => r.test(url))) throw new Error("platform default picture");
  const res = await (await context()).request.get(url, { headers: { referer }, timeout: 25000 });
  if (!res.ok()) throw new Error(`image HTTP ${res.status()}`);
  const type = res.headers()["content-type"] || "";
  if (!type.startsWith("image/")) throw new Error(`not an image (${type})`);
  const body = await res.body();
  if (body.length < 1500) throw new Error("image too small");
  const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
  for (const old of fs.readdirSync(OUT_DIR)) if (old.startsWith(`${id}.`)) fs.unlinkSync(path.join(OUT_DIR, old));
  fs.writeFileSync(path.join(OUT_DIR, `${id}.${ext}`), body);
  return `/avatars/${id}.${ext}`;
}

async function fetchOne(b) {
  const src = b.platform === "youtube" ? await youtubeUrl(b.url) : await browserUrl(b);
  return download(src, b.id, b.url);
}

const todo = lib.bloggers.filter((b) => (only ? only.has(b.id) : args.force || !b.avatar));
console.log(`${todo.length} bloggers to fetch`);
const results = [];
for (const [i, b] of todo.entries()) {
  let error;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      b.avatar = await fetchOne(b);
      error = null;
      break;
    } catch (e) {
      error = e.message.split("\n")[0].slice(0, 120);
      if (attempt === 1) await sleep(8000);
    }
  }
  results.push({ b, error });
  console.log(`[${i + 1}/${todo.length}] ${b.id} ${b.platform} ${b.handle} ${error ? "FAIL " + error : "ok " + b.avatar}`);
  // Write after every blogger so an interrupted run keeps what it got.
  fs.writeFileSync(LIB, JSON.stringify(lib, null, 1));
  if (i < todo.length - 1) await jitter();
}
await browser?.close();

const all = lib.bloggers;
const byPlatform = {};
for (const b of all) {
  const s = (byPlatform[b.platform] ??= { ok: 0, total: 0 });
  s.total++;
  if (b.avatar) s.ok++;
}
const failed = results.filter((r) => r.error);
const lines = [
  `# 博主头像抓取结果`,
  ``,
  `运行于 ${new Date().toISOString()}，本次处理 ${results.length} 位，成功 ${results.length - failed.length}，失败 ${failed.length}。`,
  ``,
  `库内合计：${all.filter((b) => b.avatar).length} / ${all.length} 位有头像。`,
  ``,
  `| 平台 | 有头像 | 总数 |`,
  `|---|---|---|`,
  ...Object.entries(byPlatform).map(([p, s]) => `| ${p} | ${s.ok} | ${s.total} |`),
  ``,
  `## 失败（保留首字母头像）`,
  ``,
  failed.length ? `| 编号 | 平台 | 博主 | 原因 | 主页 |\n|---|---|---|---|---|` : `无。`,
  ...failed.map(({ b, error }) => `| ${b.id} | ${b.platform} | ${b.name} | ${error} | ${b.url} |`),
  ``,
  `## 成功`,
  ``,
  `| 编号 | 平台 | 博主 | 文件 |\n|---|---|---|---|`,
  ...results.filter((r) => !r.error).map(({ b }) => `| ${b.id} | ${b.platform} | ${b.name} | ${b.avatar} |`),
  ``,
];
fs.writeFileSync(REPORT, lines.join("\n"));
console.log(`report: ${REPORT}`);
