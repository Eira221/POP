# DESIGN-BACKEND.md — POP LOCAL 后端方案

> 前端两套 App（商家工作台 / 达人端）、一套领域模型。本文件定义服务端：数据模型、状态机、接口契约、AI 层、实时、迁移路径。
> 接口都是"后端去适配现有类型"，不是"前端来适配后端"。前端只改了数据层（`lib/demo/store.tsx` 内部、登录注册）和两处 AI 入口，`useDemo()` 的形状不变。
> 状态：**v0.3，已实现 demo 版后端，达人数据换成《博主美食关键词库》的真实博主**（见 §6.2a、§16 实现对照）。对应前端 2026-12-05 版本（DESIGN.md v0.3 / DESIGN-CREATOR.md v0.1）。
> v0.2 相对 v0.1 的改动都标了「v0.2」，原因写在旁边；Changelog 里有汇总。

## 0. 一个必须先讲清的事实

前端有两套数据层，只有一套是活的：

| 文件 | 状态 | 结论 |
|---|---|---|
| `lib/demo/store.tsx` + `lib/mock/merchant.ts` | **活的**，页面全部走 `useDemo()` | 领域模型的唯一真相源，后端照它建 |
| `lib/api.ts`（9 个函数） | **死的**，`grep` 零引用 | 不要按它设计后端，最多留一层兼容 |

`lib/api.ts` 是 SPEC 时代留下的：`parseBrief / matchCreators / generatePackages / getCampaigns / getCampaign / getCampaignMetrics / getCreators / getCreatorInvites / submitDeliverableLink`。现在没有任何页面 import 它。按它建后端会造出一套没人用的接口，同时漏掉真正在跑的 `activities / collabs / applications` 三个实体。

所以本方案的接口契约，逐个对应 `store.tsx` 里的 action，而不是 api.ts 里的函数名。

## 1. 结论先行

1. **一个命令入口**：`POST /v1/collabs/:id/commands`，12 个命令 = 现在 reducer 的 12 个 action。不写 12 个 RPC。
2. **状态机在服务端**，前端只负责展示；非法转移返回 `409 + 最新快照`，前端直接用它刷新抽屉，不用猜。
3. **金额内部存 sen（整数），出口转 RM 数值**，因为前端 `formatRM` 收的是 750 这种数。
4. **排名是 SQL 公式，AI 只做语言层的事**。`rankCreators` 的分数和理由必须逐字复刻，否则商家看到的"因为…"和后端算的对不上。
5. **名额用计数器原子扣减**（`WHERE slots_taken < slots`），配 `unique(activityId, creatorId)`，天然防超卖和重复单。
6. **实时用 SSE**，不用 WebSocket（Cloud Run 不支持长连接升级，SSE 一行就能跑）；写路径用 outbox 保证不丢。
7. **三阶段迁移**：只读目录 → 命令接口 → 迁数据。第 1 阶段前端零改动就能用。
8. 主题之外的一切（支付、提现、平台官方 API 抓数）明确不做，见 §14。
9. **v0.2：消息/私信纳入后端**。前端已经有商家↔达人私信（`/app/messages`、`/creator/messages`），后端补了 `Message` / `ThreadRead` 两张表、3 个接口和实时推送（§3.4、§5.2、§8）。v0.1 §14 那条「不做消息」作废。
10. **v0.2：demo 期后端跑在 Next.js 里**（`app/api/v1/*` Route Handlers + 一个 JSON 文件当库），`npm run dev` 一条命令起前后端，Windows 上不用装 Postgres/Redis。领域代码（状态机、权限视图、服务层）和存储隔开，换 NestJS + PostgreSQL 时只换 `server/db.ts`，见 §2.0。
11. **v0.2：AI 两处落地**：① AI 匹配达人，流式返回进度，页面显示「已匹配 N 位」进度条；② 千问把商家的自由文本提取成表单字段（营销计划第 3 步 + 发布任务 Agent）。没配 key 时全部走规则兜底，demo 照样能跑（§6）。

## 2. 运行架构

### 2.0 v0.2 当前实现（demo）

v0.1 的目标架构（下图）保留为上线形态。为了让 demo 在一台 Windows 笔记本上一条命令跑起来，这一版先这样落地：

```
浏览器（两个标签页：商家 / 达人）
  │  fetch /api/v1/*（Bearer token）        EventSource /api/v1/stream?token=
  ▼                                          ▲
Next.js 14（同一个进程）
  app/api/v1/**/route.ts   ← 只做 HTTP 翻译
  server/services.ts       ← 业务操作：校验 → mutate() → publish()
  lib/domain/machine.ts    ← 状态机（前后端共用同一份，前端拿来做乐观更新）
  server/views.ts          ← 谁能看什么（归属 + 字段级解锁），读接口和推送都过它
  server/events.ts         ← 进程内事件总线 → SSE
  server/ai/*              ← 千问网关 + 规则兜底
  server/db.ts             ← .data/pop-db.json（首次启动按 lib/mock 种子生成）
```

| v0.1 目标 | v0.2 demo 实现 | 为什么 / 怎么迁 |
|---|---|---|
| NestJS 独立服务 | Next.js Route Handlers，路径 `/api/v1/*` | 一条 `npm run dev`；服务层不依赖 Next，搬到 Nest 只换路由层 |
| PostgreSQL + Prisma | 一个 JSON 文件，进程内单写，写入用临时文件 + rename | Node 单线程下每个 `mutate()` 天然原子；唯一约束和名额扣减在 `services.ts` 里和 SQL 版写法一一对应（§3.3） |
| Redis pub/sub + outbox | 进程内事件总线，**写库成功后**才 publish | 单实例够用；多实例时换 Redis，接口不变 |
| JWT RS256 + httpOnly refresh cookie | HS256 Bearer token，存在每个标签页的 sessionStorage | demo 要在同一个浏览器两个标签页分别登录商家和达人，cookie 会被两个标签页共用 |
| Argon2id | scrypt（Node 自带） | 不用在 Windows 上编译原生模块 |
| 服务端生成 `co-1042` | 客户端可以提议 id（`co-xxxxxx`），服务端校验格式和唯一性，不合格就自己生成 | 乐观更新和服务端行用同一个 id，抽屉、小票单号不会跳 |

```
Next.js 14 (en/zh/ms)                 Cloud Run
┌────────────────────┐        ┌──────────────────────────────┐
│ 商家 /app          │──/v1──▶│ NestJS API（无状态，min=1）    │
│ 达人 /creator      │        │  ├ AuthModule  (JWT RS256)   │
│ /t/[id] 公开任务   │◀──SSE──│  ├ CatalogModule（达人/商圈）  │
└────────────────────┘        │  ├ ActivityModule（活动/任务）  │
                              │  ├ CollabModule（命令+状态机）  │
        ┌───────────┐         │  ├ ApplyModule（报名/名额）    │
        │ Redis     │◀───────▶│  ├ AiModule（千问 Gateway）    │
        │ 缓存/限流  │         │  ├ UploadModule（presign）     │
        │ BullMQ    │         │  └ StreamModule（SSE）         │
        └───────────┘         └───────────┬──────────────────┘
                                          │
        ┌───────────┐         ┌───────────▼──────────┐   ┌──────────┐
        │ Worker    │────────▶│ PostgreSQL 16        │   │ S3 / R2  │
        │ 指标/通知  │         │  + Prisma + PgBouncer│   │ 媒体     │
        └───────────┘         └──────────────────────┘   └──────────┘
```

选型理由（按"能少就少"）：

- **NestJS + Prisma**：你现有栈就是这套，类型从 schema 生成，和 `types/index.ts` 能做 CI diff。
- **PostgreSQL**：状态机需要行锁和唯一约束；`jsonb` 存 `brief`/`task` 整块，页面是按整块读写的，拆表只会多 30 个字段和 10 个 join。
- **Redis**：限流、SSE 广播、队列；不用 Kafka。
- **S3/R2**：只存媒体，前端只要一个能 GET 的 URL 和一次 presign PUT。
- **千问（DashScope，OpenAI 兼容）**：`qwen-max` 做解析与复盘，`qwen-plus` 做对话；一个 `AiGateway` 收口。
- **Cloud Run**：demo 期 `min-instances=1` 避免冷启动，别在评委面前等 8 秒。

## 3. 领域模型

### 3.1 关系

```
User ─┬─ Store ── Activity ─┬─ Collaboration ── CollabEvent
      │      (1:1)   (1:N)  │      (1:N)     └ DraftVersion
      └─ Creator ───────────┘      │          └ PostSnapshot
            (1:1)                  └─ LedgerEntry
                   └ PlatformAccount        Application (1:1 → Collaboration)
```

### 3.2 表（Prisma 骨架，只列关键字段）

```prisma
enum Role { merchant creator admin }

model User {
  id           String  @id @default(cuid())
  email        String  @unique
  passwordHash String            // Argon2id
  role         Role
  name         String
  locale       String  @default("en")   // en | zh | ms
  store        Store?
  creator      Creator?
  createdAt    DateTime @default(now())
}

model Store {
  id       String @id            // st-1042
  ownerId  String @unique
  name     Json                  // { "en": "...", "zh": "...", "ms": "..." }
  city     String                // kuala-lumpur | penang | johor-bahru
  areaId   String                // → Area.id
  address  String
  mapUrl   String?
  imageKey String?
  phone    String?
  activities Activity[]
}

model Area {
  id     String   @id      // bangsar
  name   String            // Bangsar
  zh     String?           // 孟沙
  city   String
  nearby String[]          // ["mid-valley","ttdi","klcc"]，空结果时推荐
}

model Creator {
  id              String  @id        // cr-1042
  userId          String? @unique
  handle          String  @unique    // mia.tandian
  name            String
  avatarKey       String
  bio             Json
  city            String
  categories      String[]
  platforms       String[]           // xiaohongshu|tiktok|instagram
  followers       Int
  engagementRate  Decimal @db.Decimal(5,4)
  audienceGender  String
  audienceAgeMin  Int
  audienceAgeMax  Int
  priceMinSen     Int
  priceMaxSen     Int
  homeAreaId      String
  reachAreaIds    String[]
  slots           String[]           // weekday_lunch|weekday_evening|weekend
  languages       String[]           // zh|en|ms
  metricsUpdatedAt DateTime?
  accounts        CreatorPlatform[]
}

model CreatorPlatform {
  id         String @id
  creatorId  String
  platform   String
  handle     String
  url        String?
  verifiedAt DateTime?
  @@unique([creatorId, platform])
}

model Activity {
  id          String   @id           // act-1042
  kind        String                 // campaign | task
  storeId     String
  title       Json
  status      String                 // active | draft | ended
  objective   String?
  coverKey    String?
  startDate   DateTime @db.Date
  endDate     DateTime @db.Date
  brief       Json?                  // CampaignBrief 整块
  task        Json?                  // TaskInfo 整块
  filters     Json?
  candidates  String[]
  targetCount Int?
  draftStep   Int?
  slotsTaken  Int      @default(0)   // 任务名额计数器
  version     Int      @default(1)   // 改条款时 +1，报名者按版本同意
  @@index([storeId, status, kind])
  @@index([status, kind])
}

model Collaboration {
  id            String   @id         // co-1042；前端显示 CO-1042
  activityId    String
  creatorId     String
  source        String               // invite | application
  stage         String               // 12 个状态
  due           DateTime @db.Date    // 当前步骤截止日，每次转移重算
  fee           Json                 // Reward：{type, amount, item, detail}
  visitSlot     String?
  quoteSen      Int?
  counterSen    Int?
  applicationId String?  @unique
  draftVersion  Int      @default(0)
  postUrl       String?
  revisionNote  String?
  cancelReason  String?
  rowVersion    Int      @default(0) // 乐观锁
  updatedAt     DateTime @updatedAt
  @@unique([activityId, creatorId])  // 一人一活动一单
  @@index([creatorId, stage, due])
  @@index([activityId, stage])
}

model CollabEvent {
  id        BigInt   @id @default(autoincrement())
  collabId  String
  at        DateTime @default(now())
  key       String                   // 复用 events.* 的键
  params    Json?
  actorRole String                   // merchant | creator | system
  actorId   String?
  @@index([collabId, at])
}

model Application {
  id           String   @id          // ap-1042
  activityId   String
  creatorId    String
  note         Json                  // Text：{zh,en,ms} | string
  slot         Json
  status       String                // pending | invited | accepted | rejected
  inviteTime   String?
  termsVersion Int
  collabId     String?  @unique
  createdAt    DateTime @default(now())
  @@unique([activityId, creatorId])
}

model DraftVersion {
  id       String   @id
  collabId String
  version  Int
  mediaKey String?
  linkUrl  String?
  note     String?
  createdAt DateTime @default(now())
  @@unique([collabId, version])
}

model PostSnapshot {                  // 验收 + 效果看板共用
  id         String   @id
  collabId   String
  platform   String
  url        String
  title      String?
  coverKey   String?
  reach      Int?
  likes      Int?
  comments   Int?
  shares     Int?
  saves      Int?
  source     String                  // og | csv | manual | platform_api
  capturedAt DateTime @default(now())
  @@index([collabId, capturedAt])
}

model PromoCode {                     // 专属优惠码 → trackedVisits
  id          String @id
  storeId     String
  collabId    String
  code        String @unique
  redemptions Int    @default(0)
}

model LedgerEntry {                   // 达人收益，只记现金与置换
  id         String @id
  creatorId  String
  collabId   String
  kind       String                 // cash | experience
  amountSen  Int    @default(0)
  status     String                 // pending | settled | void
  settledAt  DateTime?
  @@index([creatorId, status])
}

model Outbox {                        // 事务内写入，worker 消费
  id          BigInt   @id @default(autoincrement())
  topic       String                // collab.updated | notify.email | metrics.fetch
  payload     Json
  availableAt DateTime @default(now())
  attempts    Int      @default(0)
  processedAt DateTime?
}

model IdempotencyKey {
  key      String   @id            // header 里的 Idempotency-Key
  userId   String
  endpoint String
  response Json
  createdAt DateTime @default(now())
}
```

### 3.2a v0.2 新增：消息

```prisma
model Message {                 // 一条私信。线程 = (storeId, creatorId)
  id        String   @id        // m-xxxxxx
  storeId   String
  creatorId String
  from      String              // merchant | creator
  text      String              // ≤ 2000 字
  at        DateTime @default(now())
  @@index([storeId, creatorId, at])
}

model ThreadRead {              // 每一边读到哪儿，算未读数
  storeId   String
  creatorId String
  side      String              // merchant | creator
  at        DateTime            // 读到的最后一条消息时间
  @@id([storeId, creatorId, side])
}

model AiRun {                   // §6.1 第 5 步：每次调模型记一行（成功或降级）
  id        BigInt   @id @default(autoincrement())
  kind      String              // brief-parse | task-draft | match
  source    String              // ai | rules
  ms        Int
  model     String?
  error     String?
  inputHash String
  at        DateTime @default(now())
}
```

消息规则：
- 商家可以给任何达人发第一条（达人资料里的「私信」按钮）。
- 达人只能给**有关系**的店发：有订单、报过名、或者店先发过消息。否则 `403 NO_RELATION`，防止达人群发骚扰。
- 发送 = 已读到当前；打开线程调 `/messages/read`。
- 前端 `Message` 现在没有 `storeId`（demo 只有一家店，线程按 creatorId 取）；服务端照样存 `storeId`，多店时前端加一个字段就行。

另外 `Activity` 补了 `storeId`（前端类型本来就有），`Collaboration` 补了 `rowVersion`，`CollabEvent` 补了 `by`（merchant / creator / system，system = demo 里商家点「模拟达人操作」）。

### 3.3 三个不能省的约束

1. `unique(activityId, creatorId)`：现在 `sendInvites` 在内存里用 Set 去重，DB 必须用约束兜底，否则重复点会造出两张单。
2. `slotsTaken` 计数器：`remainingSlots` 现在是"数申请单"，并发下会超卖。改成 `UPDATE activities SET slots_taken = slots_taken + 1 WHERE id = $1 AND (task->>'slots')::int > slots_taken`，影响 0 行就是满了。
3. `version` + `rowVersion`：两者不同。`activity.version` 是条款版本（改了截止时间，报名者要重新同意）；`collab.rowVersion` 是并发令牌。

## 4. 状态机

12 个状态、14 个命令，一个都不多。这张表就是服务端唯一的准入白名单，代码里不要再写第二份 if。

| 命令 | 谁 | 从 | 到 | 校验 | 副作用 |
|---|---|---|---|---|---|
| `quote` | creator | awaiting_reply | quoted | `fee.type === creator_quote`，`quoteSen > 0` | 记 `quoted` 事件，due = 邀请到期日 + 2 |
| `accept_invite` | creator | awaiting_reply | awaiting_visit | `fee.type !== creator_quote` | 记 `accepted`，due = 到店窗口结束 |
| `decline_invite` | creator | awaiting_reply | declined | — | 释放名额，due 置空 |
| `confirm_quote` | merchant | quoted | awaiting_visit | `quoteSen` 存在 | `fee = {fixed, quoteSen}`，记 `quote_confirmed` |
| `counter_quote` | merchant | quoted | negotiating | `counterSen > 0` | 记 `counter_sent` |
| `accept_counter` | creator | negotiating | awaiting_visit | `counterSen` 存在 | `fee = {fixed, counterSen}`，记 `counter_accepted` |
| `mark_visited` | creator | awaiting_visit | awaiting_draft | 到店日期已到 | 记 `visited`，due = 出稿截止 |
| `submit_draft` | creator | awaiting_draft / revising | in_review | 有媒体或链接，`version = draftVersion + 1` | 建 DraftVersion，due = 今天 + 1（审稿 SLA） |
| `approve_draft` | merchant | in_review | awaiting_publish | — | 记 `approved`，due = 发布截止 |
| `request_changes` | merchant | in_review | revising | `note` 非空 | 记 `changes_requested`，due = 今天 + 2 |
| `submit_post_link` | creator | awaiting_publish | awaiting_check | 域名白名单 + 平台匹配 | 存 `postUrl`，抓 PostSnapshot，due = 今天 + 1 |
| `accept_link` | merchant | awaiting_check | done | — | 记 `link_accepted`，写 `LedgerEntry(settled，或 pending 到结算日)` |
| `reject_link` | merchant | awaiting_check | awaiting_publish | `note` 非空 | 记 `link_rejected`，due = 今天 + 1 |
| `remind` | 任一方（v0.2：达人端也有「催一下」） | 非终态 | 不变 | — | 记 `reminded`，推送给对方 |
| `cancel` | 任一方 | 非终态 | cancelled | `reason` 非空 | 释放名额，`LedgerEntry.void` |

v0.2 落地说明：
- 这张表在代码里就是 `lib/domain/machine.ts` 的 `RULES`，前后端共用。前端用它做乐观更新，服务端用它做准入，不会出现两份 if。
- 命令名沿用前端 `CollabAction` 的 type（`simulate_accept` 等），`RULES[type].command` 是本表的命令名，见 §10 的映射表。
- **demo 模式**（`POP_DEMO_MODE` 默认开）下，商家可以发「达人的命令」——订单抽屉里那排「模拟达人操作」按钮靠它，事件记成 `by: "system"`。生产模式关掉，返回 `403 NOT_YOUR_TURN`。
- `due` 已按下面第三条实现（`dueFor()`）：有业务日期用业务日期，审稿/验收 1 天，回复 3 天。

三条实现规则：

- **前置状态用 `WHERE stage = :expected` 落在 UPDATE 里**，不要先查后写：

```sql
UPDATE collaborations
SET stage = $2, due = $3, fee = COALESCE($4, fee), rowVersion = rowVersion + 1
WHERE id = $1 AND stage = $5 AND rowVersion = $6
RETURNING *;
```

影响 0 行 → 查一次现状：状态已变返回 `409 STAGE_CONFLICT` + 最新快照；`rowVersion` 不符返回 `409 CONCURRENT_UPDATE`。

- **角色校验独立于状态**：`ownerOf(stage)` 是展示逻辑，不能当权限用。谁能发哪个命令写死在命令定义里（上表第 2 列），`actorRole` 不匹配直接 `403 NOT_YOUR_TURN`，不要提示"现在不该你操作"这种含糊话。
- **`due` 不是固定字段**。现在 `addDays(TODAY, n)` 是拍脑袋的假期限，真实规则是"有业务日期就用业务日期"：待到店 = 到店窗口结束；待交稿 = `brief.draftDue` / `task.draftDue`；待发布 = `publishDue`；审稿和验收是 SLA（1 天）；邀请回复是 3 天。`due` 每次转移重算并落库，前端 `DueText` 才能说"还有 1 天 / 逾期 2 天"。

## 5. 接口契约

### 5.1 规范

- 前缀 `/v1`，同域反代（`app.poplocal.my/v1/*`），前端只需设 `NEXT_PUBLIC_API_BASE_URL`。
- 认证：`Authorization: Bearer <accessToken>`。access 15 分钟（RS256），refresh 7 天，存 `httpOnly; Secure; SameSite=Lax`。
- 命名：camelCase，和 `types/index.ts` 逐字一致（`collabId`、`fee`、`due`、`visitSlot`…）。
- 日期：业务日期 `YYYY-MM-DD`（`date` 列，按 `Asia/Kuala_Lumpur` 算"今天"）；时间戳 ISO 8601 UTC。
- 金额：出口是 RM 数值（`750`），内部 sen 整数；`Quote` 类字段给 `quoteSen` 和 `quote` 两个值，前端用后者。
- 多语言：`Text` 原样返回 `{zh,en,ms}`（缺 ms 回落 en），前端 `useText()` 已兼容两种形态；`Accept-Language` 只影响错误文案和 AI 输出语言。
- 分页：`?cursor=&limit=`（默认 20），返回 `{ items, nextCursor }`。
- 幂等：所有 POST 命令接受 `Idempotency-Key`，24 小时内同 key 返回首次结果（手机端双击/弱网重试必备）。
- 错误：HTTP 状态 + `{ code, message, details? }`。

| code | HTTP | 场景 | 前端处理 |
|---|---|---|---|
| `STAGE_CONFLICT` | 409 | 状态已变（对方先动了） | 用返回的最新快照刷新 |
| `CONCURRENT_UPDATE` | 409 | rowVersion 不符 | 同上 |
| `NOT_YOUR_TURN` | 403 | 角色错 | toast + 刷新 |
| `TASK_FULL` | 409 | 名额已满 | 卡片置灰 |
| `ALREADY_APPLIED` | 409 | 重复报名 | 按钮变"已报名" |
| `DEADLINE_PASSED` | 422 | 过了报名/发布截止 | 行内错误 |
| `QUOTE_REQUIRED` | 422 | 报价型却直接接受 | 打开报价浮层 |
| `INVALID_URL` / `LINK_PLATFORM_MISMATCH` | 422 | 链接不是该平台 | 字段下方错误 |
| `FIELD_LOCKED` | 403 | 未成单就想读 `contact` | 返回 null 而不是报错 |
| `AI_TIMEOUT` | 504 | 模型超时且规则兜底失败 | 显示"用规则解析" |

### 5.2 接口清单

**认证**

```
POST /v1/auth/signup     { role, email, password, name, storeName? | handle? }
POST /v1/auth/login      { email, password } → { accessToken, user }
POST /v1/auth/refresh    → { accessToken }
POST /v1/auth/logout
GET  /v1/me              → { id, role, name, locale, store? | creator? }
```

**目录（商家挑选达人用）**

```
GET /v1/areas                                  → Area[]
GET /v1/creators?area=bangsar&group=food&sort=recommended&cursor=
    → { items: RankedCreator[], nextCursor }     // 直接对应 rankCreators 的返回
GET /v1/creators/:id                           → { creator, profile }
```

**活动（营销计划 / 任务广场）**

```
POST   /v1/activities                    { kind, storeId } → Activity(draft)
PATCH  /v1/activities/:id                { brief?, task?, filters?, draftStep? } → Activity
POST   /v1/activities/:id/publish        { recruiting } → Activity
GET    /v1/activities?view=orders|campaigns|tasks&status=&q=&cursor=
GET    /v1/activities/:id
```

**邀约与订单**

```
POST /v1/activities/:id/invites   { creatorIds[], fee, visitSlot? }
     → { created: 6, skipped: 2, collabs: [...] }      // 幂等：同人同活动不新建
POST /v1/activities/:id/candidates { creatorId } → { candidates: [...] }
GET  /v1/orders?stage=&q=&activityId=&platform=&updatedWithin=&cursor=
     → { items: OrderRow[], nextCursor }               // OrderRow = collab + creator + activity 摘要
GET  /v1/collabs/:id                               → CollabDetail
POST /v1/collabs/:id/commands { type, payload?, expectedStage?, expectedRowVersion? }
```

命令请求/响应示例：

```json
POST /v1/collabs/co-1042/commands
{ "type": "submit_draft", "payload": { "mediaKey": "drafts/st-1/co-1042/v3.mp4" },
  "expectedStage": "revising", "expectedRowVersion": 4 }

200
{ "collab": { "id": "co-1042", "stage": "in_review", "draftVersion": 3, "due": "2026-12-06", ... },
  "events": [ { "key": "draft_submitted", "params": { "version": 3 }, "at": "..." } ],
  "stamp": "submitted" }
```

`stamp` 就是达人端收单动效要盖的那枚章，后端直接给，前端不用再按 stage 推一遍。

**报名（达人端）**

```
GET  /v1/tasks?area=bangsar&hasCash=1&weekend=1&deadlineWithin=7&cursor=
POST /v1/tasks/:id/applications { note, slot, termsVersion } → Application
POST /v1/applications/:id/accept                （商家接受，占名额）
POST /v1/applications/:id/invite { time }        （商家改约，"继续邀约"）
POST /v1/applications/:id/reject
```

**达人端聚合**

```
GET /v1/creator/home        → { counts:{todo,waiting}, todo:[OrderRow], active:[OrderRow], past:[OrderRow] }
GET /v1/creator/earnings    → { pendingSen, settledSen, experienceCount, unpricedCount, entries:[...], trackedVisits }
PATCH /v1/creator/me        { platforms?, categories?, reachAreaIds?, slots?, priceMinSen?, priceMaxSen? }
GET /v1/creator/opportunities?cursor=      // 服务端按 reachAreas 过滤，前端不用自己筛
```

`/creator/home` 是刻意做的聚合接口：达人端首屏要"今天有 N 件"，自己拼三次请求会有三种排序口径。

**媒体**

```
POST /v1/uploads/presign { purpose:"draft"|"avatar"|"cover"|"task_ref", mime, size }
     → { key, putUrl, expiresIn, getUrl }
```

**v0.2 实际路径与新增接口**

demo 跑在 Next.js 里，所以前缀是 `/api/v1`（不是 `/v1`）。下面是已经实现、前端在用的完整清单：

```
POST /api/v1/auth/login            { email, password } → { token, session }
POST /api/v1/auth/signup           { role, email, password, name, storeName? } → { token, session }
GET  /api/v1/me
GET  /api/v1/bootstrap             → { activities, collabs, applications, messages, reads, profileEdits, today, ai }
                                     首屏一次拿齐「这个身份能看到的全部」，形状 = 前端 store 的 State。无 token = 公开视图（/t/[id]）
GET  /api/v1/stream                SSE，事件 ready / changes / reset / ping
GET  /api/v1/areas
GET  /api/v1/creators?area=&group=&sort=&cursor=&limit=
GET  /api/v1/creators/:id
GET  /api/v1/activities?kind=&status=
POST /api/v1/activities            整块 Activity（新建）
GET  /api/v1/activities/:id        → { activity, collabs, applications }
PUT  /api/v1/activities/:id        整块 Activity（新建或保存；对应 upsertActivity）。已发布任务改了条款 → task.version + 1
POST /api/v1/activities/:id/recruiting   { recruiting }
POST /api/v1/activities/:id/candidates   { creatorId }
POST /api/v1/activities/:id/invites      { creatorIds, fee, visitSlot?, ids? } → { created, skipped, collabs }
POST /api/v1/activities/:id/applications { note, slot, id? }（达人报名）| { simulate: true }（demo：模拟一位达人报名）
POST /api/v1/applications/:id/accept | invite { time } | reject
GET  /api/v1/orders?stage=&activityId=&q=
GET  /api/v1/collabs/:id
POST /api/v1/collabs/:id/commands  { action: CollabAction, expectedStage? } → { collab, stamp, events }
GET  /api/v1/messages?creatorId=   → { items, reads }
POST /api/v1/messages              商家 { creatorId, text, id? } / 达人 { storeId?, text, id? }
POST /api/v1/messages/read         商家 { creatorId } / 达人 { storeId? }
PATCH /api/v1/creator/me           CreatorProfileEdits
POST /api/v1/ai/brief-parse        { text } → { patch, filled, title, source, aiFields, confidence }
POST /api/v1/ai/task-draft         { message, draft, missing, locale } → { patch, source, ask? }
POST /api/v1/ai/match              { filters, personas, keywords, objective, goal, storeName, locale, pace } → NDJSON 流（§6.2）
POST /api/v1/demo/reset            恢复种子数据（仅 demo 模式）
GET  /api/v1/health
```

所有写接口都接受 `Idempotency-Key`，同 key 24 小时内直接回放第一次的响应。请求头 `x-client-id` 标记是哪个标签页发的，推送里带回 `origin`。

**实时**

```
GET /api/v1/stream?token=…      (SSE；EventSource 不能带 header，所以 token 走 query)
event: changes
data: { "collabs": [ {…整行…} ], "messages": [ … ], "origin": "k3x9a2" }
```

v0.2 和 v0.1 的差别：
- 推的是**整行**（已经按订阅者身份过滤、脱敏），不是 `{collabId, stage}` 摘要。前端直接 upsert，不用再拉一次详情。
- 不分 `scope` 参数：订阅者的身份就是 scope（商家 = 他的店，达人 = 他自己），服务端每条变更都过一遍 `viewOf()` 再决定发不发、发什么。
- 断线重连不做 `Last-Event-ID` 补发，而是在每次 `ready` 时重新拉一次 `/bootstrap`。demo 数据量小，这样最简单也最不会漏；数据量上来再换游标补发。

**AI**

```
POST /v1/ai/brief-parse   { text? | fileKey? } → { patch, filled[], title, confidence }
POST /v1/ai/task-draft    { message, draft }  → { patch, missing[] }
GET  /v1/ai/quote-advice?collabId=            → { lowSen, highSen, basis }
POST /v1/ai/review        { activityId }      → { insights: [{zh,en,ms}], generatedAt }
```

**兼容层（可选，最低优先级）**

`lib/api.ts` 那 9 个函数如果哪天真被页面引用，再按 §5.2 的原始函数名加一层 `/legacy/*` 映射。现在不加。

## 6. AI 层

定位一句话：**AI 只负责"把话变成字段"和"把数字变成一句话"，不负责排序。** 排序必须可解释，模型一进来就会漂。

### 6.1 混合解析（brief / task）

现有正则（`lib/demo/brief-parse.ts`、`task-agent.ts`）不要扔，移植到服务端当 **hint 生成器**，然后：

1. 正则先跑一遍，得到 `hinted` 字段和 `confidence=1.0`；
2. 把原文 + hinted 一起给 `qwen-max`，prompt 只要求"补空字段、纠错、按 schema 输出"；
3. 归一化（日期、平台、金额、条数），Zod 校验 + 1 次修复重试；
4. 返回 `patch`（只含变化字段）、`filled[]`（给前端打勾）、`confidence`；
5. 落 `AiRun` 表（输入 hash、prompt 版本、耗时、token、采纳率），提示词改动可回滚。

这样做的收益很直接：demo 的样例文本 100% 命中，非样例文本靠模型兜住，页面那句"AI 已解析"不会翻车。

### 6.1a v0.2 落地

- 两个入口：营销计划第 3 步「自动填表」（`/ai/brief-parse`）、发布任务「和 Agent 聊一聊」（`/ai/task-draft`）。语音输入的文字也走第一个。
- 模型：千问，DashScope OpenAI 兼容接口，`response_format: json_object`，默认 `qwen-plus`（够快；要更准可以改 `QWEN_MODEL=qwen-max`）。默认国际站 `https://dashscope-intl.aliyuncs.com/compatible-mode/v1`（马来西亚），国内账号改 `DASHSCOPE_BASE_URL`。
- 合并优先级不一样，原因不同：
  - **brief**：规则读的是「体验内容：…」这种带标签的行，读到就是对的，所以**规则优先**，模型补规则没读到的字段（自由文本、口语、语音转写）。
  - **task**：规则是关键词猜（「试吃」→ 标题），常猜不全，所以**模型优先**，规则只补模型漏的。模型还会返回一句 `ask`（缺什么就问什么），Agent 气泡里接在模板回复后面。
- 归一化：日期接受 `2026-12-20`、`12月20日`、`20 Dec`，没年份取今天之后最近的一个；平台、格式、数量、金额都先清洗再过 Zod。校验不过等同于模型失败。
- 失败（没 key / 8 秒超时 / 非 JSON / 校验不过）→ 只返回规则结果，`source: "rules"`。页面在填好的表单上方标「千问整理」或「规则整理」，不假装。
- 每次调用写一行 `AiRun`（来源、耗时、错误、输入 hash），方便算采纳率、排查降级。

### 6.2 排序与套餐（不用模型）

> **v0.2 改动：AI 匹配达人。** v0.1 说「排序不用模型」。现在要「AI 匹配」，做法是**规则打底 + 模型复核，模型只能微调**，这样排序依然可解释：
>
> 1. **扫描**：逐个检查达人池（现在 60 位）是否满足第 2 步的筛选条件，按 `rankCreators` 公式打分。每扫 4 位推一次进度 `{scanned, total, matched, found[]}`。首次进入第 2 步会把扫描节奏放慢到约 1.4 秒，让进度条看得见；之后改筛选条件就不放慢。
> 2. **复核**（有 key 时）：把前 12 位的事实（常驻商圈、内容类型、中位播放、互动率、履约、报价、最近 3 条作品标题）和店铺的画像、关键词、目标一起给千问，返回每人 `fit 0–100` + 一句中文理由。最终分 = 规则分 + clamp((fit − 60) / 4, −10, +10)，所以模型最多把一个人挪动 10 分，不会把不满足条件的人塞进来。
> 3. **结果**：`done` 事件带最终顺序、`aiFit`、`aiReason`。页面列表里每位达人下面多一行「AI · 理由」。
>
> 前端：第 2 步中间栏顶部是进度条（只用 transform 动画，160ms ease-out，减少动态效果时不动），文字是「AI 正在匹配达人 · 已匹配 N 位 · 32/60」，复核阶段变成「千问正在对照画像复核前 12 位」，完成后收成一行「AI 匹配完成 · 千问已复核 · 已匹配 11 位 · 1.7s」。扫描过程中达人一个个出现在列表里。
>
> 没 key 或复核失败：跳过第 2 步，结果就是规则排序，进度行写「匹配完成 · 规则排序」。

### 6.2a v0.3：按《博主美食关键词库》匹配（当前实现）

**数据。** 达人全部换成关键词库里的 194 位真实博主（TikTok 80、Instagram 40、YouTube 40、小红书 34），由 `scripts/import-bloggers.py` 读 xlsx 生成 `lib/data/bloggers.json`（id `b001`–`b194`）。词库里有：平台、主页链接、读了几张封面、8 类关键词（菜品与菜系 / 味道与口感 / 份量与价格 / 店面类型 / 店的环境 / 用餐场合 / 店的气质 / 地区）、每个关键词的证据原文、备注和三个质量标记（无样本 / 非美食为主 / 样本较少）。**没有粉丝、报价、播放、互动、语言、到店时段**，这些字段在类型里改成可选，页面一律显示「暂无数据」，不编数字。测试达人 Mia（`mia.tandian`，id `mia`）保留原来的演示数据，标「测试账号」。

**地区。** 词库的「地区」是城市级，映射成 region：吉隆坡 `kl`、雪隆巴生谷 `klang-valley`、槟城、柔佛新山、马六甲、北马东海岸、沙巴、砂拉越、跨州旅拍 `travel`，中国城市 / 香港 / 新马以外海外都算 `overseas`。48 位没有地区标签。商圈（孟沙、谷中城…）各自挂到一个 region 上，`reaches()` 让「能到孟沙」和「常拍吉隆坡」互相认得。

**打分**（`lib/domain/keywords.ts`）：

1. 活动用一组词库里的词描述，默认 = 店铺词（一角咖啡：咖啡、咖啡烘焙店、甜品冰品、烘焙面包、文青文艺）+ 从第 1 步文字里规则抽出的词；商家可在第 2 步删改。
2. 每个词的权重 = IDF × 类别权重。IDF = ln((194+1)/(出现次数+1)) + 1，越少见的词越值钱；类别权重：菜品 ×3、店面类型 ×2、其余 ×1、地区 ×0（地区只做硬筛）。
3. 博主分 = 命中词权重之和 / 全部词权重之和 × 100；「样本较少」×0.9；地区未标注 ×0.85；常拍地区等于第一个目标地区 +5。
4. 硬筛只用词库知道的事实：地区（未标注的不排除）、平台、内容形式（按平台推）。语言、时段、预算、中位播放、履约这些筛选在页面上去掉了，后端遇到未知值也不排除。无样本、非美食为主的博主不进匹配。至少命中 1 个非地区词才算匹配。
5. 理由 = 命中的词，每个词都能点开看词库里的证据原文。

**千问的位置。** ① 关键词建议：读第 1 步的目标、关键词和画像，只能从 107 个词里挑最多 4 个，页面上显示成虚线「千问建议」，商家点了才加入，不会自己改变结果；没 key 时用同义词表规则兜底。② 复核：给前 12 位的命中词、全部关键词和证据原文（不再给播放、报价，因为没有），返回 fit 和一句理由，仍然最多 ±10 分。

**演示数据。** 订单、报名、私信都挂到真实博主名下（原来的虚构账号按内容相近一一替换，例如 yuki.sips → nrasyknzk、celine.brunch → rajafijajuga），金额显式写在种子里（默认 RM 600），稿件图片用咖啡馆图库（词库没有作品图）。DB schema 升到 3，旧的 `.data/pop-db.json` 会自动重建。

- **排序**（v0.2 旧公式，已被 §6.2a 取代）：把 `rankCreators` 的公式搬进 SQL（`score = homeArea===area?30:15 + visits*6 + rate*20 + engagement*200 + log10(medianPlays)*4`），理由仍返回 `{key, params}`，前端 `reasons.*` 逐字复用。
- **套餐**：复刻 `generatePackagesSync` 的规则（top8 → 按粉丝取 spotlight 3 → 余下取 balanced 3 → 按中位价取 starter 2），`estReach` 公式照抄并标注"估算"。
- **不做 embedding 推荐**。`pgvector` 只在 v2 做"相似达人"时再加，现在没有第二个消费场景。

### 6.3 报价建议

输入：该达人的 `recentWorks` 10 条（中位播放）、同商圈同内容组已完成合作的成交价分位数、该活动的预算上限。输出区间 + 一句依据（达人端报价浮层里那张带印章的小票）。

由服务端算，模型只把依据润色成一句话；模型不可用时直接返回数字 + 模板句。

### 6.4 AI 复盘

输入：活动的 `PostSnapshot` 汇总（触达/互动/收藏/评论/完成率）+ brief 目标。
输出：3 条 insight（中英马三语各一份），落在 `activity.aiReview`，缓存 24 小时。

限制：单商家每天 20 次 AI 调用、单次 8 秒超时、超时降级到模板文案（页面标"规则生成"）。

## 7. 媒体与作品

- 上传走 presign PUT，key 带租户：`drafts/{storeId}/{collabId}/v{n}.{ext}`；限制 视频 ≤ 200MB、图片 ≤ 10MB，服务端二次校验 mime/魔数。
- 草稿预览要 `9:14` 竖版缩略（商家端抽屉里就是 `aspect-[9/14]`）：worker 出图，或者 R2 + Cloudflare Images 一变多。
- `submit_post_link` 校验三步：域名白名单（`tiktok.com` / `xiaohongshu.com` / `instagram.com`）→ 与 `activity.task.platform` 比对 → 抓 OG（标题、封面、作者），存 `PostSnapshot`。抓不到 OG 不拦，标 `source=manual`，商家验收时自己点开看。
- **指标不要假装能全自动**。TikTok/小红书/IG 的公开数据抓取不稳定，v1 的路径是：OG 能拿到就存，拿不到走 `CSV 导入 / 手动录入`，`source` 字段如实记录。效果看板的数字必须能回答"这个数从哪来"。

## 8. 实时与通知

- 命令成功 → 同事务写 `Outbox(topic='collab.updated')` → worker 投到 Redis pub/sub → SSE 推送。**不要**在请求里直接广播，事务回滚会推出幽灵事件。
- v0.2 demo：没有 outbox 和 worker。`mutate()` 写盘成功后才 `publish()`，`mutate()` 抛错（校验失败）时库和推送都不动，效果等价于「提交后再发」。私信也走同一条通道（`changes.messages` / `changes.reads`）。邮件、到期提醒还没做。
- 订阅作用域：商家订 `store:{id}`（他所有活动的单）、达人订 `creator:{id}`（他自己所有单）。同一个人多设备同时在线都收。
- 通知（`Outbox` → worker）：

| 触发 | 收件人 | 渠道 | 去重 |
|---|---|---|---|
| 轮到你（任一阶段进 creator-owned） | 达人 | 站内 + 邮件 | 同 collab 同 stage 24h 一条 |
| 轮到你（进 merchant-owned） | 商家 | 站内 + 邮件 | 同上 |
| `due` 前 24 小时 | 该动的人 | 站内 | 同 collab 同 due 一条 |
| 新报名 | 商家 | 站内 | 同 application 一条 |

WhatsApp 通道留接口不实现（马来西亚场景确实好用，但要过审，别在 demo 阶段碰）。

## 9. 权限与安全

- 密码 Argon2id；JWT RS256，密钥在 Secret Manager；refresh 旋转 + 家族失效检测。
- 所有权：商家只能读自己 `storeId` 下的 activity / collab；达人只能读 `creatorId === self` 的 collab；`/t/[id]` 与 `/v1/tasks/:id` 是公开读，但**脱敏**。
- **字段级解锁**（真实产品一定会踩的坑）：`brief.contact`、`brief.privateFiles` 在 `stage ∈ {awaiting_visit … done}` 之后才对该达人返回，之前返回 `null`。否则任何达人都能报名拿到店长手机号。
- PDPA 2010：注册时记同意版本；提供 `GET /v1/me/export`（JSON 打包）与 `POST /v1/me/delete`（软删 + 30 天后硬删）；日志里手机号打码、邮箱只留域名。
- 限流：Redis 令牌桶，普通接口 60 req/min/user，AI 10 req/min/user，登录 5 req/min/IP。
- 审计：所有命令写 `CollabEvent.actorRole/actorId`，管理员操作另写 `AuditLog`。

## 10. 和前端对接：三阶段，页面零改动

| 阶段 | 做什么 | 前端要不要改 | 产出 |
|---|---|---|---|
| **0 只读**（1–2 天） | 导出种子（把 `lib/mock/*.ts` 跑成 `seed.json`）→ 灌库；实现 `/areas`、`/creators`、`/creators/:id`、`/orders` GET | 不改 | 门店、达人、订单表能从真库读 |
| **1 命令**（3–5 天） | 状态机 + `/collabs/:id/commands` + `/applications` + `/uploads/presign` | 只改 `store.tsx` 内部：把 reducer 换成 fetch，`useDemo()` 的签名不变 | 两台设备联动 |
| **2 数据与实时**（3–5 天） | 登录换真 JWT、SSE、AI 接千问、outbox 通知 | 只改 `session.ts` 与 `store.tsx` 的初始化 | 演示不再依赖 localStorage |
| **3 可选** | `lib/api.ts` 兼容层、指标 worker、CSV 导入 | 不改 | 效果看板有真数 |

**第 1 阶段的关键设计**：把 `useDemo()` 的对外形状（`activities / collabs / applications / updateCollab / sendInvites / …`）原样保留，内部实现换成 HTTP。页面、抽屉、预览框一行都不用动——这也是为什么本方案坚持"命令接口照着 reducer 写"，而不是照 REST 审美重排。

`CollabAction` → 命令的映射（写代码时照抄）：

| 现在 | 将来 | 备注 |
|---|---|---|
| `simulate_accept` | `quote` 或 `accept_invite` | 拆开：报价型必须带金额 |
| `simulate_decline` | `decline_invite` | |
| `confirm_quote` | `confirm_quote` | |
| `counter_quote` | `counter_quote` | |
| `simulate_accept_counter` | `accept_counter` | |
| `simulate_visit` | `mark_visited` | |
| `simulate_draft` | `submit_draft` | 带 mediaKey / link |
| `approve` | `approve_draft` | |
| `request_changes` | `request_changes` | |
| `simulate_publish` | `submit_post_link` | 带 URL 校验 |
| `accept_link` | `accept_link` | |
| `reject_link` | `reject_link` | |
| `remind` | `remind` | |
| `cancel` | `cancel` | 释放名额 |

## 11. 三个必须提前定的口径

1. **"今天"在哪算**：前端有 `TODAY = "2026-12-05"` 常量，服务端必须用真实日期。为了演示可复现，加 `X-Demo-Date` 请求头（仅 `DEMO_MODE=true` 生效），把整个请求的"今天"钉住；生产忽略这个头。
2. **单号即 id**：前端用 `collab.id.toUpperCase()` 当小票单号（`No. CO-1`）。所以 id 必须是 `co-1042` 这种人类可读格式，不能用 cuid，否则小票上会出现 `NO. CM3K9X2...`。
3. **`Text` 的三种形态**：`LocalizedText | string` 并存（商家手输的是 string，mock 的是对象）。服务端统一写 `{zh,en,ms}`，读时原样返回；老数据若是 string 也原样透传，不要让前端为两种形态写分支。

## 12. 非功能目标

| 项 | 目标 |
|---|---|
| 读接口 p95 | < 300ms（不含 AI） |
| 命令接口 p95 | < 500ms（含状态机与事件写入） |
| AI p95 | < 4s，8s 超时降级 |
| SSE 首包 | < 1s，心跳 25s |
| 可用性 | demo 期单实例，min-instances=1；不追求 SLA |
| 观测 | 结构化日志 + traceId；指标：命令成功率、`STAGE_CONFLICT` 率、AI 解析采纳率、队列堆积 |

`STAGE_CONFLICT` 率是最值得盯的一个数：它高说明前端在旧状态上乱点，或者 due 算得不对让人重复操作。

## 13. 测试与验收

- **状态机单测**：14 个命令 × 3 个用例（合法 / 错角色 / 错状态）≈ 42 条，全部对着 §4 的表写，表改了测试才允许改。
- **并发**：两个请求同时接受最后一个名额 → 一个 200、一个 `409 TASK_FULL`；两个设备同时 `approve_draft` → 第二个 `409`。
- **契约漂移**：Prisma → Zod → TS 生成，和 `types/index.ts` 做 CI diff（不改前端也能第一时间发现字段对不上）。
- **种子一致性**：`TODAY=2026-12-05` 下 seed 必须生成和现在完全相同的 6 个活动、12 个合作、4 个报名，否则演示脚本会错位。
- **双端 e2e**：Playwright 两个 context（商家 1440 / 达人 390），跑 DESIGN-CREATOR.md §8.3 的六步，断言两台屏幕的阶段文案一致。

## 14. 不做

- 不做真实支付、提现、发票、结算周期（收益只记 `LedgerEntry`，`settled` 用假状态）。
- 不做平台官方 API 全量抓数（门槛高、易封），只做 OG + CSV 导入。
- 不做 embedding 推荐、模型微调。
- 不做多租户计费、团队子账号、权限矩阵（v1 只有 merchant / creator 两角色）。
- 不做文件 CDN 签名防盗链（demo 期公开读）。
- ~~不做消息/私信（前端也没有）。~~ v0.2：前端已有私信，后端已补（§3.2a）。仍然不做：群聊、图片/文件消息、消息撤回、已读回执给对方看。

## 15. 里程碑

| 里程碑 | 内容 | 估时 |
|---|---|---|
| M0 | 建库、Prisma schema、种子导出与灌库、`/areas` `/creators` `/orders` GET | 2 人日 |
| M1 | Auth + 活动 CRUD + 邀请 + 报名（含名额与唯一约束） | 4 人日 |
| M2 | 状态机 + 命令接口 + `CollabEvent` + SSE | 4 人日 |
| M3 | AI 三件（解析 / 报价建议 / 复盘）+ 上传 + 媒体 | 3 人日 |
| M4 | 通知 outbox + 观测 + e2e + 演示环境 | 3 人日 |

合计约 16 人日（单人）。要赶 demo 的话，M3 的复盘和 M4 的通知可以砍，M0–M2 是演示的骨架。

## 16. v0.2 实现对照

| 模块 | 状态 | 代码 |
|---|---|---|
| 登录 / 注册 / 测试账号 | ✅ amy@sudutkopi.my、mia@creator.pop.my（密码 pop12345）随种子生成，重置数据也保留 | `server/auth.ts`、`app/api/v1/auth/*` |
| 首屏数据 + 权限视图（归属、brief.contact 解锁、他人订单匿名计数） | ✅ | `server/views.ts`、`/bootstrap` |
| 状态机 14 条命令 + 角色校验 + `STAGE_CONFLICT` | ✅ | `lib/domain/machine.ts`、`/collabs/:id/commands` |
| 邀约（一人一活动一单） | ✅ | `services.sendInvites` |
| 报名、接受、改约、拒绝，名额原子扣减（并发测试：2 个名额 3 个并发接受 → 2 成功 1 个 `TASK_FULL`） | ✅ | `services.orderFromApplication` |
| 发布 / 保存活动、改条款升版本、暂停招募 | ✅ | `services.upsertActivity` |
| 私信 + 已读 + 实时 | ✅ | `services.sendMessage/markRead`、`/stream` |
| 达人资料修改 | ✅ | `/creator/me` |
| AI 填表（brief + task），规则兜底 | ✅ | `server/ai/extract.ts` |
| AI 匹配达人 + 进度条 | ✅ | `server/ai/match.ts`、`components/merchant/match-progress.tsx` |
| 幂等键 | ✅ | `server/http.ts` |
| 端到端测试 36 条（`npm run test:api`，需先 `npm run dev`；会重置演示数据） | ✅ | `scripts/api-smoke.mjs` |
| 上传 presign、媒体 | ⏳ 未做（草稿图仍取达人作品图） | |
| `LedgerEntry` 收益流水、结算 | ⏳ 未做（收益页按订单现算） | |
| 报价建议接口、AI 复盘 | ⏳ 未做（前端仍是本地算） | |
| 通知（邮件、到期提醒）、outbox worker | ⏳ 未做 | |
| 限流、refresh token、PDPA 导出/删除 | ⏳ 未做 | |
| PostgreSQL / Redis / Cloud Run | ⏳ 未做，换 `server/db.ts` 和 `server/events.ts` | |

环境变量见 `.env.example`。`DASHSCOPE_API_KEY` 不填就是规则模式。

## Changelog

- 2026-12-05：v0.3.1。按 Eira 要求：合作信息里「粉丝」改为 Average Views（平均播放量）、「到店时段」改为 Average Engagement Rate（平均互动率），数据来自 dataset_influncer/ 里 TikTok、Instagram、YouTube 三份达人搜索导出表，`scripts/import-metrics.py` 按平台 + 用户名对到博主库（160 位对上，小红书 34 位没有表，仍显示「暂无数据」；6 位表里互动率为空）。词库博主的报价改为按 id 固定的随机演示值（RM 200–1,450 起），这是唯一的编造数字，代码里有注释。
- 2026-12-05：v0.3。达人换成《博主美食关键词库》的 194 位真实博主，匹配改为关键词 IDF 加权打分（§6.2a）；粉丝、报价、播放等字段改为可选，缺数据显示「暂无数据」；加 YouTube 平台和 region 地区；千问改为只从词库挑词做建议 + 按证据原文复核；演示订单、报名、私信挂到真实博主名下，测试账号保留；DB schema 3。
- 2026-12-05：v0.2。实现 demo 版后端（Next.js Route Handlers + JSON 文件库），前端 `store.tsx` 改为 bootstrap + SSE + 乐观更新，登录注册走真接口；补消息模型与接口（v0.1 §14 那条作废）；状态机抽到 `lib/domain/machine.ts` 前后端共用，`remind` 改为双方可用，demo 模式允许商家模拟达人操作；AI 匹配改为「规则打底 + 千问复核 ±10 分」并流式返回进度；AI 填表接千问，brief 规则优先、task 模型优先，失败降级到规则并在页面标明来源；新增 §2.0、§3.2a、§6.1a、§16。
- 2026-12-05：v0.1。确认 `lib/api.ts` 为死代码、以 `lib/demo/store.tsx` 为唯一真相源；定下命令式状态机、sen 计价、SQL 排名 + AI 语言层、SSE + outbox、三阶段零改动迁移。未修改任何前端代码。