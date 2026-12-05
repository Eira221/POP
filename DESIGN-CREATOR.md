# DESIGN-CREATOR.md — POP LOCAL 达人端

> DESIGN.md 的姊妹篇。token、字体、圆角、状态色、动效曲线、小票与印章全部继承 DESIGN.md，本文件不重新定义，只写达人端的信息架构、屏幕，以及它和商家端的接口。两处冲突以 DESIGN.md 为准。
> 状态：v0.2，已落地。对应商家端 DESIGN.md v0.4 / 2026-12-05 的代码。
> 与 v0.1 的差异：Eira 要求加私信，所以 §10「不做聊天 / 私信」作废；Tab 从四个变成五个：**合作 / 机会 / 消息 / 收益 / 我的**。私信见 §12。

## 1. 三条前提

1. **达人端是独立的手机网页，不是商家后台的窄屏版。** 375–430 是主战场；≥1024 时在 canvas 居中一列 480px，左右留白，**不画手机壳**。手机壳只属于商家端里的「达人视角预览」，真界面再套一层壳就变成两张皮。
2. **同一个账号，同一份数据。** `role === "creator"` 落地 `/creator`；商家端守卫现在把达人弹到 `/creator`，反过来的守卫也要成立。达人在手机上点一下，商家那边刷新就该看到——这是这次演示最值钱的一屏。
3. **一套视觉，两副视角。** 颜色不按角色分，按状态分；不加新颜色、不加新字体、不做深色。达人端要像同一个柜台的另一面，而不是另一个 App。

| 项 | 商家端 | 达人端 |
|---|---|---|
| 布局 | 桌面侧栏，手机底 Tab 3+1 | 只有手机：56px 顶栏 + 4 Tab |
| 内容宽 | 1200 | 480（≥1024 居中） |
| 主按钮 | 参巴红实心，每屏一个 | 同 |
| 结构色 | kopi（侧栏、按钮描边） | 同 |
| 小票 | 出票：从上往下打印 | 收单：从下往上抽出 |
| AI | 解析、匹配、三档方案 | 只有一处：报价建议 |
| 手机壳 | 用于预览 | 不使用 |

## 2. 谁该动（角色镜像）

合作单只有一条生命周期，两边看到的是同一张单，只是「下一步」的主语不同。下表直接对应 `lib/demo/store.tsx` 的 `ownerOf`。

| 阶段 | 商家端看到 | 达人端看到 | 按钮在谁那 |
|---|---|---|---|
| awaiting_reply 待回复 | 等达人回复 | 商家邀你合作 | **达人**：接受 / 拒绝 |
| quoted 已报价 | 确认报价 | 你报了 RM {quote}，等商家确认 | 商家 |
| negotiating 价格洽谈 | 接受还价 | 商家还价 RM {n} | **达人**：接受还价 |
| awaiting_visit 待到店 | 等达人到店 | 到店时间 {slot} | **达人**：已到店 |
| awaiting_draft 待交稿 | 等交稿 | {due} 前交第 {v} 版 | **达人**：交稿 |
| in_review 待审稿 | 审稿 | 已交 v{v}，等商家审 | 商家 |
| revising 待修改 | 你提了修改 | 商家要你改：{note} | **达人**：交新一版 |
| awaiting_publish 待发布 | 等发布 | 审过了，{due} 前发布 | **达人**：填链接 |
| awaiting_check 待验收 | 验收链接 | 已提交，等验收 | 商家 |
| done 已完成 | 已完成 | 已完成 | — |
| declined / cancelled | 结束 | 结束（带原因） | — |

三条硬规则：

- **一屏只有一个实心主按钮**，位置永远是「轮到你」那张卡下面。列表里的操作一律 `variant="outline"` + `size="sm"`，否则一屏会出现五个红按钮。
- **不是你的回合，就没有按钮。** 不显示灰色禁用按钮，改成一行状态文字 + 截止；末尾最多一个「提醒一下」文字按钮（对应现有 `remind` action）。
- **状态颜色跟状态走，不跟角色走。** `revising` 在两边都是 warning 底，`awaiting_publish` 在两边都是中性底。红的意义是「要在两个选项里做决定」，不是「轮到你干活」——达人端的待办感靠「轮到你」面板和主按钮，不靠把徽章涂红。

## 3. 信息架构

四个 Tab、三个子页、七个浮层。路由都在 `/[locale]` 下。

| 路由 | 名称 | 内容 | 对应商家端 |
|---|---|---|---|
| `/creator` | 合作 | 待你处理 / 进行中 / 已结束 | `/app` 订单管理 |
| `/creator/c/[id]` | 合作详情 | 合作单、进度、下一步、记录 | 订单抽屉 |
| `/creator/opportunities` | 机会 | 附近正在招募的任务 | `/app/tasks` |
| `/creator/opportunities/[id]` | 任务详情 | 与 `/t/[id]` 同一个组件 | `/app/tasks/[id]` |
| `/creator/earnings` | 收益 | 已到账、待结算、带来的到店 | 无 |
| `/creator/me` | 我的 | 商家看到你的样子、资料入口 | 达人抽屉 |
| `/creator/me/profile` | 编辑资料 | 账号、类目、范围、报价 | 无 |

Tab 顺序：**合作 / 机会 / 收益 / 我的**。合作排第一，因为达人打开这个 App 真正想看的是「有没有钱要我处理」，不是「有什么可以逛」。

**为什么「机会」里不放邀约**：商家端把两种来源（营销计划邀约、任务报名）汇进一张订单表；达人端保持同一个结构——被邀约和自己报名，最后都进「合作」这一张列表。所以邀约只出现在「合作」里等你处理，「机会」只放公开招募的任务（`kind === "task"`、`status === "active"`、`task.recruiting`、且商圈落在 `profile.reachAreas` 内）。

底部 Tab 带待办角标：`合作` 右上角一个实心圆点，最小 16px、10px 白字，显示待你处理件数，超过 9 显示 `9+`。

## 4. 招牌：合作单，和「收单」

### 4.1 合作单

达人端最有存在感的元素是一张纸——但不是新造的东西，是商家端小票的同一套零件（`receipt-shadow` + `receipt-paper` + `.leader` + 印章），换一个视角：**商家打印的是需求，达人收到的是凭据。**

结构从上到下：

1. 表头：左 `POP LOCAL · 合作单`，右 `No. CO-1`（用 `collab.id` 大写，和商家端抽屉一致），11px、大写、`tracking-[0.16em]`、`ink-faint`。
2. 商家行：`一角咖啡 Sudut Kopi · 孟沙`，纯文本一行，不加头像——小票上没有图片。
3. 虚线 `rule-dashed`。
4. 六行引导线，字段顺序和商家端抽屉里的条款表**完全一致**：报酬、到店时段、交付件、出稿截止、发布截止、更新于。
5. 虚线，底部右侧一枚 72px 印章。

印章只有一个颜色（sambal）、一个角度（-10°）：

| 状态 | 章上两行 |
|---|---|
| awaiting_reply | 不盖章（还没成单） |
| quoted / negotiating | `待定价` |
| awaiting_visit → awaiting_publish | `已确认`／`CONFIRMED` |
| awaiting_check | `已交片`／`SUBMITTED` |
| done | `已验收`／`ACCEPTED` |
| declined | `已拒绝`／`DECLINED` |
| cancelled | `已取消`／`CANCELLED` |

### 4.2 收单动效

商家端的签名是「出票」：小票从出票口向下打印。达人端用同一套参数反着来——**收单**：从底栏的位置向上抽出。

- 容器：`clipPath: inset(100% 0 0 0) → inset(0 0 0 0)`，同时 `y: 12 → 0`，420ms，`EASE`。
- 行：每行间隔 40ms 依次淡入（160ms），和首页出票同一套节奏。
- 印章：最后 0.96 → 1 缩放「盖」上，160ms，-10°。
- `prefers-reduced-motion`：整体淡入，印章直接出现，行不延迟。

**只在这三个时刻播**：接受邀约成功、报名成功、交稿成功。其余操作只用 toast，不要每次点击都演一遍。

## 5. 屏幕

### 5.1 合作首页 `/creator`

```
┌──────────────────────────────┐
│ POP LOCAL              中文 ▾ │ 56px 粘顶，白底 1px 下边
├──────────────────────────────┤
│ 下午好，Mia                   │ 13px muted
│ 今天有 2 件等你处理            │ 28px display
│                              │
│ 等你处理                      │ 13px semibold
│ ┌──────────────────────────┐ │
│ │▣ 一角咖啡        [待修改] │ │
│ │  燕麦拿铁新品推广          │ │
│ │  RM 750 · 明天 18:00      │ │
│ │                [交新一版] │ │
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │
│ │▣ 一角咖啡        [待回复] │ │
│ │  圣诞限定甜点             │ │
│ │  双人套餐 · 还有 2 天      │ │
│ │                  [接受]   │ │
│ └──────────────────────────┘ │
│ 进行中                        │
│ ┌──────────────────────────┐ │
│ │▣ 一角咖啡        [待审稿] │ │
│ │  燕麦拿铁新品推广          │ │
│ │  RM 750 · 等商家审 v2     │ │
│ └──────────────────────────┘ │
│ 已结束   全部合作 →           │
├──────────────────────────────┤
│  合作②   机会   收益   我的   │
└──────────────────────────────┘
```

- 顶部：完整 Logo 左、语言按钮右（`Languages` 图标 + 当前语言，不要三个字并排）。不放头像——头像在「我的」。
- 标题：上面一行 13px 问候（早上好 / 下午好 / 晚上好），下面 h1 只放数字和事实：`今天有 N 件等你处理`；`N === 0` 时换成 `今天没有待办` + 一句 `去看看机会有没有合适的店`。
- 三段：等你处理（全部展开，最多 3 张，第 4 张起折叠成「还有 N 件」一行）→ 进行中 → 已结束（最多 2 条 + `全部合作 →`）。
- 排序：等你处理按 `due` 升序；进行中按 `updatedAt` 降序；已结束按 `due` 降序。

**合作卡（新组件 `CollabCard`）**：surface 底、1px line、16px 圆角、12px 内边距，左侧 56×56 活动封面（`coverImage`、`rounded-[10px]`）。四行：

1. 店名 15px semibold（truncate）+ 右侧 `StageBadge`；
2. 活动标题 13px muted（truncate）；
3. 报酬：`useRewardLabel(fee, { long: true })`，13px semibold sambal；
4. 右下角只有一个东西——轮到你：`outline` 小按钮（动词，两到四个字）；等对方：一行 12px muted 的状态 + `DueText`。

第 3 行和第 4 行并排时报酬在左、状态在右，中间自然留空；手机不换行，超长 truncate。

空态：虚线小票线稿（沿用商家端 empty 的做法）+ `还没有合作` + 一句 `商家邀你，或者你自己去报名，都会出现在这里` + `看看机会` 主按钮。

### 5.2 合作详情 `/creator/c/[id]`

```
← 合作单 No. CO-1              [待修改]
┌──────────────────────────────┐
│ ▣ 一角咖啡 · 孟沙             │ 44px 封面 + 两行文字
├──────────────────────────────┤
│ ● 待回复                      │
│ │ 待到店                      │ 竖向 7 节点
│ │ 待交稿                      │
│ ● 待修改   ← 当前             │
│ │ 待审稿                      │
│ │ 待发布                      │
│ │ 待验收                      │
├──────────────────────────────┤
│ 轮到你            还有 1 天    │
│ 商家要你改：开头 3 秒请先出现    │
│ 燕麦拿铁                      │
│ [        交新一版        ]    │ 唯一实心主按钮
├──────────────────────────────┤
│      ［合作单小票］            │
├──────────────────────────────┤
│ 记录（第二人称）               │
└──────────────────────────────┘
```

- 商家条：44px 封面（`rounded-[10px]`）+ 店名 15px semibold / `商圈 · 城市` 12px muted，右侧 `StageBadge`。
- 进度：把商家端的横向 7 格改成**竖向**——手机上横排 7 格每格只剩 40px，字会断。同一份 `LIFECYCLE`，同样的三态规则：完成 = kopi 实心 + 对勾，当前 = sambal 描边 + 内点，未到 = line 描边；文字分别 ink-muted / semibold ink / faint。
- 下一步面板：标题在轮到你时是 `轮到你`（ink semibold），等对方时是 `等商家`（ink-muted），右边永远是 `DueText`。下面一行说明走 `cr.next.*`，最后是主按钮，或者什么都没有。
- 合作单小票：见 §4.1。
- 记录：沿用商家端的左侧竖线 + 圆点时间线，最新在上，日期右对齐 mono 12px。文案走 `cr.events.*`（第二人称）——**不能复用 `events.*`**，现有那套是商家视角（`Creator accepted`、`You cancelled`）。
- 底部 sticky：`declined` / `cancelled` 之外不常驻按钮，主操作只放在「轮到你」面板里，避免一屏两个红按钮。

### 5.3 机会 `/creator/opportunities`

- 顶部：标题 `孟沙附近正在招募`（取 `profile.reachAreas[0]`），下面一排 pill 筛选 chip（复用 `ToggleChip`，选中 kopi 实心白字）：`全部 / 有现金 / 周末 / 近 7 天截止`。不做搜索框——这里一共不到 10 条。
- 列表：复用 `TaskPreview` 的卡片视觉（16/10 封面 + 底部 kopi 渐暗遮罩压商圈）：封面、`孟沙 · 一角咖啡`、标题 19px display、报酬 chip（sambal-soft 底）、交付件 13px、底行 mono 11px `时段 · 剩 N 位 · 报名截止 12/08`。
- 只剩 1 位或截止在 24 小时内：对应值用 `warning-text` + `Clock` 图标（颜色之外还有图标和文字）。
- 满员或 `recruiting === false`：卡片 `opacity-60`，底行写 `已结束`，不可点。
- 排序：报名截止升序，其次商圈与达人家商圈的距离（`homeArea` 优先）。
- 空态：`孟沙这周没有公开招募` + `看看谷中城`（跳到 `area.nearby[0]` 的筛选）+ `换个商圈` 文字按钮。

### 5.4 任务详情与报名 `/creator/opportunities/[id]`

**故意和 `/t/[id]` 用同一个组件**（`TaskPreview` + `frame={false}`）。区别只有两处：已登录达人底栏是真实主按钮 `报名`；未登录是 `登录后报名`，跳 `/login?next=...`，回来落在同一个任务。一份界面两处用，任务详情不会长出第二套样式。

报名浮层（底部 Sheet，高度自适应，不铺满）：

1. 标题 `报名这个任务` + 一行 `{店名} · {商圈}`；
2. 商家给的可到店时段：原样一行（`task.visitTimes`），只读；
3. `你打算来的时间`：输入框 + 三个快捷 chip（`这周六`、`这周日`、`下周六`），点 chip 直接填入；
4. `跟商家说一句`：`Textarea` 两行，placeholder 用现成示例的语气——`我常拍周末早午餐，粉丝多是附近大学生。`；
5. 条款复述：小票三行（报酬、交付件、报名截止）+ 一句 `报名免费。商家确认后，合作会自动出现在「合作」里。`；
6. 底部实心主按钮 `提交报名`。

提交成功：收单动效 + 小票盖 `已报名`／`WAITING` + toast；小票下面一行 `商家确认后会通知你`。按钮变 `已报名`（outline，不可点）。

### 5.5 收益 `/creator/earnings`

```
收益
RM 750              已到账 RM 0
待结算 · 1 笔
换来的体验 0 份（不计现金）

［全部｜本月］
─────────────────────────────
一角咖啡 · CO-1               RM 750
2026-12-05            待结算
─────────────────────────────
你带来的到店 37 次 · 专属优惠码核销
```

- 顶部两个数：左 `待结算` 是 28px display + mono tabular，右 `已到账` 15px。金额为主，语气要平，不要做成两个一样大的业绩数字。
- `Segmented`：`全部 / 本月`，只有两个值，不放下拉。
- 明细行：店名 + 合作单号（mono 11px），下行日期；右侧金额 mono tabular，下一行状态（`已到账` success / `待结算` muted / `已取消` faint）。行间 1px 分隔，没有竖线。
- 计算规则（写进代码注释，也在页面底部留一行说明）：已到账 = `stage === "done"` 且 `fee.type === "fixed"` 的金额；待结算 = 未结束且 `fixed` 的金额；`experience` 只数份数、不折钱，标一句 `置换，不计现金`；未确认的报价单独一行 `1 笔待定价`，不猜金额。
- 底部：`你带来的到店 {trackedVisits} 次`，数字 success 色 tabular，后接 `来源：专属优惠码核销`（和商家端达人抽屉同一句）。
- 空态：`完成第一单后，这里会出现结算记录`。

### 5.6 我的 `/creator/me`

- 个人卡：头像 56 圆、名字 19px、`@handle` 13px mono、平台 mono 小方块（RED / IG / TT）、`孟沙 · 吉隆坡`。
- 三个数：粉丝 / 互动率 / 平台履约（`12/13`）。一排三个，数字 19px mono tabular，标签 12px muted，用 `divide-x` 分开，不套卡片。
- **「商家看到你的样子」**：一张只读的达人卡（和商家端列表卡同款：4:5 封面 + 底部压 handle），下面一行 `商家在挑选达人时，看到的就是这张卡`，右侧 `编辑资料` 二级按钮。这是达人端最该有的信任感来源。
- 资料完整度：三行 checklist（平台账号 / 到店范围与时段 / 报价区间），完成 mint 对勾，缺项写 `还没填` + 箭头。不画进度环。
- 设置行：语言（三语）／演示数据（`清空并重来`，会同时清商家端，必须二次确认）／退出登录（文字按钮，点击弹确认）。

### 5.7 编辑资料 `/creator/me/profile`

只有两段，一屏写完：

1. **账号与内容**：三个平台 handle 输入（已连接的显示 mint `已连接`，没连的显示 `去连接` 文字按钮）；类目 chip 多选。
2. **到店与报价**：可到店范围（`ToggleChip` 多选，先列 `reachAreas`，下面一行 `也常去：` 给 `area.nearby` 的建议）、可到店时段（三个 chip：工作日午间 / 工作日傍晚 / 周末）、报价区间（两个 RM 输入，中间短横，`inputMode="numeric"`、mono、tabular）+ 一行 `同类合作参考 RM 500–800`。

底部 sticky：`保存` 实心主按钮。改动未保存时顶部一行 `有未保存的改动`（13px warning-text），不弹离开确认——这是 demo，别拦人。

### 5.8 七个浮层

统一用底部 Sheet：从下滑入、`rounded-t-card`、`max-h-[85svh]`、内部滚动、遮罩 `ink/30` 不加模糊。

| 浮层 | 触发 | 内容 | 主按钮 | 次按钮 |
|---|---|---|---|---|
| 接受邀约 | awaiting_reply 的「接受」 | 合作单预览（报酬 / 时段 / 交付 / 两个截止）+ `接受后商家会看到你确认的到店时间` | 接受合作 | 暂不（进拒绝浮层） |
| 报价 | fee 为 creator_quote 时点「接受」 | RM 输入（mono tabular）+ AI 建议（见下）+ `商家预算上限 RM {amount}` | 发送报价 | 返回 |
| 拒绝 | 接受浮层里的「暂不」 | 原因单选 chip：时间不合 / 报价不合适 / 内容方向不符 / 太远 / 其他 + 选填一句 | 确认拒绝（弹窗内才用 danger） | 返回 |
| 到店 | awaiting_visit | `{slot}` + `拍之前先确认一下，商家会收到` + 选填一句 | 已到店 | 取消 |
| 交稿 | awaiting_draft / revising | 两个 tab：上传视频·图片 / 粘贴链接；版本号 `v{v}`；商家要求（`mustShoot` 原文一块，不自造多条） | 提交第 {v} 版 | 取消 |
| 发布 | awaiting_publish | 平台锁定（`task.platform`）+ 链接输入 + `应为 tiktok.com 链接` 校验；有 `publishWindow` 时加一行 `建议 {window} 发布` | 提交链接 | 取消 |
| 报名 | 任务详情底栏 | 见 §5.4 | 提交报名 | 取消 |

**报价浮层里唯一的 AI**：一行带 `AI 建议` 印章的小票行——`建议 RM {low}–{high} · 参考：近 10 条中位播放 {medianPlays}，本商圈同类合作 {n} 次`。数字全部来自 `profile.quote` 与 `profile.recentWorks`，不编造；达人可无视它直接填。这是达人端全站唯一一处 AI，印章和商家端是同一枚。

## 6. 组件

新建（`components/creator/`）：

| 文件 | 作用 |
|---|---|
| `creator-shell.tsx` | 守卫（未登录 → 登录；merchant → 提示换账号）、56px 顶栏、4 Tab、`DemoStoreProvider` |
| `collab-card.tsx` | 合作卡（§5.1），三种模式：todo / active / past |
| `stage-progress.tsx` | 竖向 7 节点进度，复用 `LIFECYCLE` |
| `next-step.tsx` | 「轮到你 / 等商家」面板 + 各阶段的按钮与浮层开关 |
| `receipt.tsx` | `Receipt`（表头 / 引导线行 / 虚线 / 印章位 / 锯齿），达人端三处共用。商家端现有三处内联小票**本次不动**，下一轮再收敛 |
| `stamp.tsx` | 72px 圆形印章，-10°，两行文案（照抄首页 `Ticket` 的写法） |
| `sheets.tsx` | 七个浮层放一个文件，共用底部对齐样式 |
| `lib/demo/creator.ts` | 只读派生：待办分组、收益汇总、机会列表、报价建议。不写 store |

复用（不要重写）：`StageBadge`、`DueText`、`useRewardLabel`、`TaskPreview`、`ToggleChip`、`Segmented`、`Sheet`、`Button`、`Textarea`、`Label`、`FieldHint`、`formatRM`、`formatDate`、`useText`、`areaName`、`LIFECYCLE`、`ownerOf`、`useDemo`。

一个必须先解决的细节：`components/ui/sheet.tsx` 现在是右侧抽屉（从右滑入）。达人端要的是**底部抽屉**（从下滑入、`rounded-t-card`、`max-h-[85svh]`），在同一个文件里加一个 `bottom` 变体，不要复制一份新的 Sheet。

## 7. 文案

### 7.1 语气

比商家端更短，更像同行发消息：不写「尊贵的达人」，不用感叹号，不说「快来抢」，数字放前面。同一个意思只说一遍，不要「温馨提示」。

### 7.2 新增命名空间

现有 `creator` 命名空间已经是**商家端达人资料抽屉**的文案（近 10 条中位播放、报价、履约…），不要往里塞达人端的东西。达人端新建 `cr`：

```
cr.tabs.{collabs,opportunities,earnings,me}
cr.home.{greeting,title,titleNone,noneHint,todo,active,past,all,more}
cr.next.{mine,theirs,awaiting_reply,awaiting_visit,awaiting_draft,revising,awaiting_publish,awaiting_check,done,remind}
cr.events.{…}        // 第二人称，键名与 events.* 一一对应
cr.action.{accept,decline,quote,checkin,draft,publish,apply}
cr.card.{due,left,full,closed}
cr.apply.{…} cr.quote.{…} cr.draft.{…} cr.publish.{…}
cr.earnings.{…} cr.me.{…} cr.profile.{…}
cr.stamp.{confirmed,priced,submitted,accepted,declined,cancelled,applied}
```

### 7.3 核心文案（三语）

| key | 中文 | English | Bahasa Melayu |
|---|---|---|---|
| tabs.collabs | 合作 | Collabs | Kerjasama |
| tabs.opportunities | 机会 | Opportunities | Peluang |
| tabs.earnings | 收益 | Earnings | Pendapatan |
| tabs.me | 我的 | Me | Saya |
| home.title | 今天有 {n} 件等你处理 | {n} things need you today | {n} tugasan menunggu anda |
| home.titleNone | 今天没有待办 | Nothing waiting today | Tiada tugasan hari ini |
| next.mine | 轮到你 | Your turn | Giliran anda |
| next.theirs | 等商家 | Waiting on the shop | Menunggu pihak kedai |
| next.awaiting_visit | {slot} 到店，拍完再交稿 | Visit on {slot}, then send the draft | Datang {slot}, hantar draf selepas itu |
| next.revising | 商家要你改：{note} | They asked for a change: {note} | Mereka minta ubah: {note} |
| next.awaiting_check | 等商家验收，通过后计入收益 | Waiting for them to check the link | Menunggu semakan pautan |
| action.accept | 接受合作 | Accept | Terima |
| action.decline | 拒绝 | Decline | Tolak |
| action.quote | 发送报价 | Send quote | Hantar sebut harga |
| action.checkin | 已到店 | I'm here | Saya sudah sampai |
| action.draft | 交稿 | Submit draft | Hantar draf |
| action.publish | 提交链接 | Send post link | Hantar pautan |
| action.apply | 报名 | Apply | Mohon |
| stamp.confirmed | 已确认 | Confirmed | Sah |
| stamp.accepted | 已验收 | Accepted | Diterima |

其余阶段文案照 `orders.next.*`、`stage.*` 的意思换主语，键名一一对应，方便以后一起改。

## 8. 数据与演示

### 8.1 数据

共用 `tandian-merchant-demo-v2`，达人端**不新增 localStorage**。不需要新接口，只加两个 action：

- `creator_quote { amount }`：现在达人报价由商家的 `simulate_accept` 代填（`profile.quote.min + 100`），达人端要能自己填。
- `creator_apply { activityId, note, slot }`：现在报名只有随机 `simulateApplication`。

其余动作直接映射现有：接受 → `simulate_accept`，拒绝 → `simulate_decline`，接受还价 → `simulate_accept_counter`，到店 → `simulate_visit`，交稿 → `simulate_draft`，发布 → `simulate_publish`。

这也意味着商家端抽屉里那排「模拟接受 / 模拟交稿」按钮将来可以删掉——设计上先共存，演示时两台设备各演各的。

### 8.2 演示账号

`@mia.tandian`（Mia Teh）：TikTok + 小红书，6.7 万粉，孟沙 / 谷中城，咖啡馆与甜品，报价区间 RM 700–1100。选她的原因是商家端第一单就是她（`co-1`，RM 750，已交到 v2）。

### 8.3 两台设备脚本

1. 商家端打开 `co-1` → `要求修改`，写「开头 3 秒请先出现燕麦拿铁」。
2. 达人端刷新：首页顶部出现 `待修改`（warning 徽章），点进去看到商家的原话。
3. 点 `交新一版` → 上传或粘贴 → 收单动效盖上 `已交片`，版本号变 v3。
4. 商家端变成 `待审稿` → `通过`。
5. 达人端出现 `待发布` → 填 TikTok 链接 → 商家端 `待验收` → `接受链接`。
6. 达人端「收益」：`待结算 RM 750` 移到 `已到账`。

第 1 步之前如果想让首页更满，让商家在营销计划里给 Mia 发一条新邀约，她那边立刻多一张「待回复」。

## 9. 响应式、无障碍、边界

- 断点：`<430` 单列；`430–767` 单列、左右留白 24；`768–1023` 列宽 480 居中；`≥1024` 列宽 480 居中 + `border-x`。永远不出现两列。
- 底栏：56px + `pb-[env(safe-area-inset-bottom)]`；内容区 `pb-24` 给底栏留位；浮层的主按钮不能被底栏盖住。
- 触控：可点元素 ≥ 44px（Tab 56、主按钮 48、列表里的 outline 按钮 36 配外边距补到 44）。
- 键盘：Tab 顺序 = 顶栏 → 内容 → 底栏；浮层焦点锁定、Esc 关闭、关闭后焦点回触发元素。
- 焦点：沿用全站 `:focus-visible`（2px sambal ring + 2px 间隙），不另写一套。
- toast：`top-center`，距顶 64px，避开粘顶栏；不能压住浮层底部的主按钮。
- 三语长度：马来语最长。按钮 15px、`whitespace-nowrap`、左右 16px 内边距而不是固定宽度；Tab 标签 11–12px，`Kerjasama` 在 375 下必须放得下（放不下缩到 10px，不要改成 `Kolab`）。
- 状态：每个阶段都有文字，颜色只是辅助；`declined` / `cancelled` 也写出原因（来自 `cancelReason`）。

## 10. 不做

- ~~不做聊天 / 私信。~~ v0.2 起作废（Eira 要求），两边都加了，见 §12。
- 不做通知中心。「合作」首屏就是通知。
- 不做提现、对账、发票。
- 不做作品库编辑，只在「我的」里展示商家看到的那张卡。
- 不做 AI 写文案。达人端只有一处 AI：报价建议，且必须带印章。
- 不做深色模式、不做 PWA 安装引导、不做分享裂变。

## 11. 交付清单

```
app/[locale]/creator/page.tsx                      合作首页
app/[locale]/creator/c/[id]/page.tsx               合作详情
app/[locale]/creator/opportunities/page.tsx        机会
app/[locale]/creator/opportunities/[id]/page.tsx   任务详情（复用 TaskPreview）
app/[locale]/creator/earnings/page.tsx             收益
app/[locale]/creator/me/page.tsx                   我的
app/[locale]/creator/me/profile/page.tsx           编辑资料
components/creator/*                               见 §6
components/ui/sheet.tsx                            加 bottom 变体（唯一改动的现有文件）
lib/demo/creator.ts                                只读派生
lib/demo/store.tsx                                 加两个 action
messages/{en,zh,ms}.json                           加 cr 命名空间
```

验收：

1. 375 / 430 / 1440 三档不破版，1440 下是居中的 480 列，没有手机壳。
2. 商家端改一次状态，达人端刷新就能看到；达人端操作完，商家端刷新也对。
3. 同一屏只有一个实心主按钮；不是你的回合没有按钮。
4. 三语切换后没有一条文案溢出或回落英文。
5. reduced-motion 下小票整体淡入、印章直接出现，没有 40ms 逐行。

## 12. 私信（v0.2 新增）

- 一条私信线 = 一个商家 × 一个达人，不按订单拆。线头上方横排这个达人与本店进行中的订单（活动名 + 状态色标签），点进对应合作单。
- 气泡：自己发的在右，kopi 墨色底白字；对方的在左，surface 底 + line 描边。同一人连续发只在最后一条显示时间（Asia/Kuala_Lumpur），跨天加日期分隔「今天 / 昨天 / 12月3日」。
- 输入框：Enter 发送，Shift+Enter 换行，中文输入法组字时不发送；发送按钮是 Logo 橙圆钮，空内容时灰掉。
- 未读：打开对话即标为已读。商家侧栏「消息」和达人端「消息」Tab 都显示未读数（橙色圆角数字）。
- 商家端：桌面左 340px 对话列表（可搜达人）+ 右侧对话；手机先列表后对话。入口是任何达人资料（挑选达人、报名申请、订单抽屉里的「查看达人资料」）上的「私信」按钮，链接 `/app/messages?c=<达人 id>`，没聊过也会新建一行。
- 达人端：消息列表（演示只有一家店）→ 全高对话页，顶栏返回 + 店名 + 商圈。

## Changelog

- 2026-12-05：v0.1 设计稿。定下「手机网页、同源数据、状态色跟状态走」三条前提；四 Tab 信息架构；合作单小票与收单动效；七个浮层；三语文案与两台设备的演示脚本。未改任何现有代码。
- 2026-12-05：v0.2 落地。按 Eira 要求加入私信：达人端第三个 Tab「消息」，商家端侧栏「消息」模块，每个达人资料卡上有「私信」按钮。合作单详情的「已到店」面板里填的一句话会作为私信发给商家。演示数据共用一份，两个标签页实时同步；登录态改为按标签页保存，同一个浏览器可以一边商家一边达人。
