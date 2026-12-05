// End-to-end check of the backend against a running dev server: node scripts/api-smoke.mjs [baseUrl]
// Resets the demo data first, so do not run it against data you want to keep.
const BASE = (process.argv[2] || "http://localhost:3000") + "/api/v1";
let pass = 0, fail = 0;
const ok = (cond, name, extra) => { if (cond) { pass++; console.log("  ✓", name); } else { fail++; console.log("  ✗", name, extra ?? ""); } };

async function call(path, { token, method, body } = {}) {
  const res = await fetch(BASE + path, { method: method ?? (body ? "POST" : "GET"), headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}
const login = async (email) => (await call("/auth/login", { body: { email, password: "pop12345" } })).data.token;

console.log("auth");
const wrong = await call("/auth/login", { body: { email: "amy@sudutkopi.my", password: "nope123" } });
ok(wrong.status === 401 && wrong.data.code === "WRONG_PASSWORD", "wrong password → 401 WRONG_PASSWORD");
const amy = await login("amy@sudutkopi.my");
const mia = await login("mia@creator.pop.my");
ok(amy && mia, "both test accounts sign in");
ok((await call("/bootstrap", { token: "bad.token.x" })).status === 401, "bad token → 401");
await call("/demo/reset", { token: amy, body: {} });

console.log("views");
const mb = (await call("/bootstrap", { token: amy })).data;
const cb = (await call("/bootstrap", { token: mia })).data;
const pb = (await call("/bootstrap")).data;
ok(mb.activities.length === 7 && mb.collabs.length >= 12 && mb.applications.length === 4, `merchant sees the seed (${mb.activities.length} activities, ${mb.collabs.length} orders, ${mb.applications.length} applications)`);
const miaId = cb.collabs.find((c) => c.id === "co-1")?.creatorId;
ok(miaId && cb.collabs.filter((c) => c.creatorId !== "hidden").every((c) => c.creatorId === miaId), "creator sees only her own orders in full");
ok(cb.messages.every((m) => m.creatorId === miaId), "creator sees only her own thread");
ok(!cb.activities.some((a) => a.filters || a.candidates), "creator never sees the store's shortlist or filters");
ok(pb.activities.every((a) => a.kind === "task") && pb.messages.length === 0, "public view: tasks only, no messages");

console.log("state machine");
let r = await call("/collabs/co-1/commands", { token: mia, body: { action: { type: "approve" } } });
ok(r.status === 403 && r.data.code === "NOT_YOUR_TURN", "creator cannot approve her own draft");
r = await call("/collabs/co-1/commands", { token: amy, body: { action: { type: "request_changes", note: "" } } });
ok(r.status === 422 && r.data.code === "NOTE_REQUIRED", "request_changes needs a note");
r = await call("/collabs/co-1/commands", { token: amy, body: { action: { type: "approve" }, expectedStage: "in_review" } });
ok(r.status === 200 && r.data.collab.stage === "awaiting_publish", "merchant approves → awaiting_publish");
r = await call("/collabs/co-1/commands", { token: amy, body: { action: { type: "approve" }, expectedStage: "in_review" } });
ok(r.status === 409 && r.data.code === "STAGE_CONFLICT", "second approve → 409 STAGE_CONFLICT");
r = await call("/collabs/co-1/commands", { token: mia, body: { action: { type: "simulate_publish", url: "https://example.com/x" } } });
ok(r.status === 422 && r.data.code === "INVALID_URL", "post link must be a platform URL");
r = await call("/collabs/co-1/commands", { token: mia, body: { action: { type: "simulate_publish", url: "https://www.instagram.com/p/abc" } } });
ok(r.status === 422 && r.data.code === "LINK_PLATFORM_MISMATCH", "post link must match the platform");
r = await call("/collabs/co-1/commands", { token: mia, body: { action: { type: "simulate_publish", url: "https://www.tiktok.com/@mia.tandian/video/123" } } });
ok(r.status === 200 && r.data.collab.stage === "awaiting_check" && r.data.stamp === "submitted", "creator submits link → awaiting_check, stamp");
r = await call("/collabs/co-1/commands", { token: amy, body: { action: { type: "accept_link" } } });
ok(r.status === 200 && r.data.collab.stage === "done", "merchant accepts → done");
r = await call("/collabs/co-2/commands", { token: mia, body: { action: { type: "simulate_visit" } } });
ok(r.status === 404, "creator cannot touch another creator's order");
r = await call("/collabs/co-4/commands", { token: amy, body: { action: { type: "simulate_accept" } } });
ok(r.status === 200 && r.data.collab.stage === "quoted" && r.data.collab.history.at(-1).by === "system", "demo: merchant simulates creator step, recorded as system");

console.log("applications and spots");
const task = mb.activities.find((a) => a.id === "act-tasting");
const pending = mb.applications.filter((a) => a.status === "pending");
const left = task.task.slots - mb.collabs.filter((c) => c.activityId === "act-tasting" && c.source === "application" && !["declined", "cancelled"].includes(c.stage)).length;
const results = await Promise.all(pending.map((a) => call(`/applications/${a.id}/accept`, { token: amy, body: {} })));
const accepted = results.filter((x) => x.status === 200).length;
ok(accepted === Math.min(left, pending.length) && results.filter((x) => x.data.code === "TASK_FULL").length === pending.length - accepted, `parallel accepts: ${accepted} of ${pending.length} fit the ${left} spots left, the rest TASK_FULL`);
r = await call("/activities/act-tasting/applications", { token: mia, body: { note: "hi", slot: "Sat" } });
ok(r.status === 409, `creator apply to a full task → 409 (${r.data.code})`);
const newTask = { ...task, id: "act-smoke", title: "Smoke test task", status: "active", task: { ...task.task, slots: 2, recruiting: true, applyDeadline: "2026-12-20" } };
r = await call("/activities/act-smoke", { token: amy, method: "PUT", body: newTask });
ok(r.status === 200 && r.data.activity.storeId === task.storeId, "merchant publishes a task (store set by the server)");
r = await call("/activities/act-smoke", { token: mia, method: "PUT", body: newTask });
ok(r.status === 403, "a creator cannot publish tasks");
r = await call("/activities/act-smoke/applications", { token: mia, body: { note: "hi", slot: "Sat 2pm", id: "ap-test1" } });
ok(r.status === 200 && r.data.application.id === "ap-test1", "creator applies with a client id");
r = await call("/activities/act-smoke/applications", { token: mia, body: { note: "again", slot: "Sun" } });
ok(r.status === 409 && r.data.code === "ALREADY_APPLIED", "second application → ALREADY_APPLIED");

console.log("invites");
r = await call("/activities/act-oat/invites", { token: amy, body: { creatorIds: [miaId, "b077"], fee: { type: "fixed", amount: 500 } } });
ok(r.status === 200 && r.data.skipped >= 1, `re-inviting an existing creator creates nothing (created ${r.data.created}, skipped ${r.data.skipped})`);

console.log("messages and live updates");
const ctrl = new AbortController();
const got = [];
const es = fetch(BASE + "/stream?token=" + mia, { signal: ctrl.signal }).then(async (res) => {
  const reader = res.body.getReader(); const dec = new TextDecoder();
  for (;;) { const { value, done } = await reader.read(); if (done) break; got.push(dec.decode(value)); }
}).catch(() => {});
await new Promise((r) => setTimeout(r, 300));
r = await call("/messages", { token: amy, body: { creatorId: miaId, text: "smoke test hello" } });
ok(r.status === 200, "merchant sends a message");
await call("/messages", { token: amy, body: { creatorId: "b077", text: "for someone else" } });
await new Promise((r) => setTimeout(r, 300));
ctrl.abort();
const stream = got.join("");
ok(stream.includes("smoke test hello"), "creator's stream receives it live");
ok(!stream.includes("for someone else"), "creator's stream does not receive other creators' messages");
r = await call("/messages", { token: mia, body: { text: "reply from mia" } });
ok(r.status === 200 && r.data.message.from === "creator", "creator replies");
r = await call("/messages/read", { token: amy, body: { creatorId: miaId } });
ok(r.status === 200, "merchant marks the thread read");

console.log("AI (rules fallback when no key)");
r = await call("/ai/brief-parse", { token: amy, body: { text: "体验：燕麦拿铁 + 可颂\n必拍：拉花特写\n交付：1 条 TikTok 视频\n到店地址：Bangsar\n到店时段：工作日 11:30–14:00\n出稿截止：12 月 20 日\n发布截止：2026-12-24" } });
ok(r.status === 200 && r.data.filled.length === 7, `brief-parse fills ${r.data.filled?.length}/7 (${r.data.source})`);
r = await call("/ai/task-draft", { token: amy, body: { message: "找 3 位达人周末来试吃，送双人套餐 1 份，周末 11:00–16:00，1 条 TikTok，12 月 8 日前报名", draft: {}, missing: [], locale: "zh" } });
ok(r.status === 200 && r.data.patch.slots === "3", `task-draft reads slots=${r.data.patch?.slots} (${r.data.source})`);
const m = await fetch(BASE + "/ai/match", { method: "POST", headers: { authorization: `Bearer ${amy}`, "content-type": "application/json" }, body: JSON.stringify({ filters: { areas: ["kl", "klang-valley"], platforms: [], formats: [], languages: [], slots: [], keywords: ["咖啡", "咖啡烘焙店", "甜品冰品"] }, goal: "周末早午餐", pace: "full" }) });
const lines = (await m.text()).trim().split("\n").map((l) => JSON.parse(l));
const done = lines.at(-1);
const kwEv = lines.find((l) => l.type === "keywords");
ok(lines[0].total === 195, `match scans the whole library plus the test account (${lines[0].total})`);
ok(kwEv && kwEv.keywords.length === 3 && kwEv.suggested.every((k) => !kwEv.keywords.includes(k)), `keywords event: ${kwEv?.keywords.join("/")} + suggested ${kwEv?.suggested.join("/")}`);
ok(done.items.length > 10 && done.items.every((i) => /^b\d{3}$|^mia$/.test(i.creatorId)), `matches are library bloggers (${done.items.length})`);
ok(lines[0].type === "start" && lines.filter((l) => l.type === "progress").length > 3 && done.type === "done", `match streams start → ${lines.length - 2} progress → done`);
ok(done.items.length === lines.filter((l) => l.type === "progress").at(-1).matched, `match count ${done.items.length} agrees with the progress count`);
ok((await call("/ai/match", { token: mia, body: { filters: {} } })).status === 403, "creators cannot run the store's match");

console.log("library data");
const b1 = (await call("/creators/b001", { token: amy })).data;
const b1c = b1.creator ?? b1;
ok(b1c && b1c.followers === undefined && (b1.profile?.keywords ?? b1c.keywords) !== undefined, "a library blogger has keywords and no invented follower count");
const boot = (await call("/bootstrap", { token: amy })).data;
ok(boot.collabs.find((c) => c.id === "co-2").creatorId === "b077", "seeded orders sit under real bloggers");

console.log("quote once (优化2)");
const camp = { ...mb.activities.find((a) => a.id === "act-oat"), id: "act-smoke-c", title: "Smoke campaign", personas: [], candidates: [] };
r = await call("/activities", { token: amy, body: camp });
ok(r.status === 200, "merchant saves a campaign with no personas");
r = await call("/activities/act-smoke-c/invites", { token: amy, body: { creatorIds: [miaId], fee: { type: "creator_quote", min: 500, amount: 800 } } });
const qid = (await call("/bootstrap", { token: mia })).data.collabs.find((c) => c.activityId === "act-smoke-c")?.id;
ok(r.status === 200 && qid, "invite with creator quotes reaches the creator");
r = await call(`/collabs/${qid}/commands`, { token: mia, body: { action: { type: "creator_quote", amount: 900 } } });
ok(r.status === 422 && r.data.code === "QUOTE_OUT_OF_RANGE", `quote above the store's max → 422 (${r.data.code})`);
r = await call(`/collabs/${qid}/commands`, { token: mia, body: { action: { type: "creator_quote", amount: 400 } } });
ok(r.status === 422 && r.data.code === "QUOTE_OUT_OF_RANGE", `quote below the store's min → 422 (${r.data.code})`);
r = await call(`/collabs/${qid}/commands`, { token: mia, body: { action: { type: "creator_quote", amount: 650 } } });
ok(r.status === 200 && r.data.collab.stage === "quoted" && r.data.collab.quote === 650, "creator quotes once → quoted");
r = await call(`/collabs/${qid}/commands`, { token: mia, body: { action: { type: "creator_quote", amount: 500 } } });
ok(r.status === 409, `second quote → 409 (${r.data.code})`);
r = await call(`/collabs/${qid}/commands`, { token: amy, body: { action: { type: "counter_quote", amount: 550 } } });
r = await call(`/collabs/${qid}/commands`, { token: mia, body: { action: { type: "creator_quote", amount: 520 } } });
ok(r.status === 409, `no new quote while negotiating either (${r.data.code})`);

console.log("brief → personas (优化2)");
const insights = [
  { id: "i1", group: "selling_point", text: { zh: "招牌燕麦拿铁，新品上市", en: "Signature oat latte, newly launched" } },
  { id: "i2", group: "selling_point", text: { zh: "新品首周优惠价", en: "Launch-week price" }, unconfirmed: true },
  { id: "i5", group: "audience", text: { zh: "孟沙商圈上班族", en: "Office workers around Bangsar" } },
  { id: "i6", group: "audience", text: { zh: "周末来逛的年轻情侣", en: "Young couples visiting on weekends" } },
  { id: "i7", group: "angle", text: { zh: "午休 30 分钟探店", en: "A 30-minute lunch-break visit" } },
];
r = await call("/ai/personas", { token: amy, body: { insights, storeCategory: { zh: "咖啡烘焙店", en: "Café & bakery" }, objective: "new_product", activityId: "act-smoke-c" } });
const ps = r.data.personas ?? [];
ok(r.status === 200 && ps.length >= 2 && ps.length <= 3, `2–3 personas (${ps.length}, ${r.data.source})`);
ok(ps.every((p) => p.evidence && ["i1", "i5", "i6", "i7"].includes(p.evidence.insightId)), "every persona cites a confirmed insight");
ok(r.data.written === true, "written back to an activity with no personas");
r = await call("/ai/personas", { token: amy, body: { insights, objective: "new_product", activityId: "act-smoke-c" } });
ok(r.status === 200 && r.data.written === false, "not overwritten without the merchant's confirmation");
r = await call("/ai/personas", { token: amy, body: { activityId: "act-smoke-c", personas: ps.slice(0, 2), overwrite: true } });
const saved = (await call("/bootstrap", { token: amy })).data.activities.find((a) => a.id === "act-smoke-c");
ok(r.data.written === true && saved.personas.length === 2, "confirmed replacement is saved");
ok((await call("/ai/personas", { token: amy, body: { insights: [insights[1]] } })).status === 422, "no confirmed insight → 422");
ok((await call("/ai/personas", { token: mia, body: { insights } })).status === 403, "creators cannot generate personas");

console.log("brief auto-fill without labels (优化2)");
r = await call("/ai/brief-parse", { token: amy, body: { text: "12, Jalan Telawi 3, Bangsar Baru, 59100 Kuala Lumpur\n工作日 11:30–14:00\n2026–12–22\n不要提“最便宜”，不要和其他品牌比较" } });
ok(r.status === 200 && ["address", "visitSlots", "draftDue"].every((k) => r.data.filled.includes(k)) && r.data.patch.avoid, `unlabelled lines fill address/visit/draft + avoid (${r.data.filled?.join(",")})`);
r = await call("/ai/brief-parse", { token: amy, body: { text: "Three creators to film our oat latte, RM 300-500 each, TikTok video." } });
ok(r.status === 200 && r.data.patch.reward?.min === 300 && r.data.patch.reward?.amount === 500, `a cash range fills min/max (优化3) (${JSON.stringify(r.data.patch.reward)})`);

console.log("reset");
await call("/demo/reset", { token: amy, body: {} });
const after = (await call("/bootstrap", { token: amy })).data;
ok(after.collabs.find((c) => c.id === "co-1").stage === "in_review", "reset restores the seed");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
