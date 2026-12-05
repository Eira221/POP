# {{BRAND_NAME}} 前端搭建计划

> 用法：把这个文件放进项目根目录（命名为 `SPEC.md`），然后按顺序把下面三轮的「发给 AI 的提示词」分别发给 AI 编程工具（Claude Code / Cursor 等）。每轮结束先检查效果，满意后再进入下一轮。
> 开始前把全文的 `{{BRAND_NAME}}` 替换成你们的产品名。

---

## 第一部分：项目规格（三轮共用）

### 1. 产品背景
- 一个 AI 驱动的「本地商家 × 社媒达人」合作平台，AI 黑客松原型。不需要真实后端，所有数据走 mock，但代码结构要能直接接入真实 API。目标是让评委在前 10 秒就有记忆点，同时整个产品看起来像一个成熟、可信、好用的 SaaS。
- 市场：马来西亚本地商家（餐饮、咖啡、美业、零售、生活服务），城市：Kuala Lumpur、Penang、Johor Bahru。货币 MYR。
- 平台：小红书 (Xiaohongshu/RedNote)、TikTok、Instagram。
- 核心流程：商家用一句话描述需求 → AI 解析成结构化 brief → AI 匹配达人并给出理由 → 自动生成 3 档方案 → 项目追踪 → 效果看板 + AI 复盘。
- 角色：商家 (merchant)、达人 (creator)、访客。

### 2. 设计方向（最重要，严格遵守）

#### 2.1 风格关键词
简约、有呼吸感、杂志感、ins 风、温暖克制。气质接近 Instagram 本身、Airbnb、Linear 落地页、Notion 那种「安静但精致」，而不是传统营销站。

#### 2.2 明确禁止
- 不要模仿 Sojet 或任何现有网红营销平台：不用深海军蓝主题、视频背景 Hero、大数字统计条（"50M+ 曝光"之类）、品牌 logo 墙、自动轮播案例。
- 不要强营销感：不要满屏 CTA、闪烁徽章、倒计时、"限时""立即抢"之类的文案、夸张渐变大按钮、廉价 3D 插画、emoji 堆砌。
- 不要高饱和多色混搭，不要紫蓝科技渐变铺满整屏，不要玻璃拟态滥用。
- 文案语气平静、直接、像朋友在说话，例如 "Tell us what you're opening. We'll find the right creators." 中文对应「说说你的店，剩下的交给我们」。

#### 2.3 设计 Token（写进 tailwind.config 和 CSS 变量）
- 背景：#FAF8F5（暖象牙白）；表面卡片：#FFFFFF；次级表面：#F3F0EB
- 文字：主 #1C1917，次 #78716C，弱 #A8A29E；边框 #E7E5E4（1px，大部分卡片靠边框而不是阴影区分）
- 唯一强调色：陶土橘 #E2714F（主按钮、选中态、关键数字），hover 加深到 #C95E3E。
- AI 专属视觉：柔和的「光晕」渐变 #FFD8C7 → #E6DCFF → #D6ECE4，只用在 AI 相关元素的背景模糊光斑、描边和加载态上，作为全站唯一的「惊艳元素」，其他地方保持素净。
- 状态色（低饱和）：成功 #5B8C6E，警告 #C99A3E，错误 #C0564B。
- 字体：标题用 Instrument Serif（英文，大字号，可加斜体强调一个词）+ Noto Serif SC（中文标题）；正文和 UI 用 Inter / Geist + Noto Sans SC。标题字号对比要大（Hero 64–88px），正文 15–16px，行高宽松。
- 圆角：卡片 20px，按钮/输入框 12px，头像和 chip 全圆。
- 阴影：极轻，仅悬浮层使用，如 `0 8px 30px rgba(28,25,23,0.06)`。
- 间距：8px 栅格，区块之间上下留白 ≥ 120px（桌面端），内容最大宽度 1200px。
- 图片：以生活方式实拍感为主（咖啡、甜品、美甲、街景、穿搭），竖图 4:5 比例，像 IG 帖子。mock 图片用 `https://picsum.photos/seed/{关键词}/800/1000`，头像用 `https://i.pravatar.cc/150?img={n}`。

#### 2.4 动效
- 使用 framer-motion，统一缓动 `[0.22, 1, 0.36, 1]`，时长 200–500ms。
- 滚动进入时内容轻微上浮淡入（y: 16 → 0），列表依次 stagger 出现。
- 卡片 hover：上移 2px + 边框颜色加深，不做放大和强阴影。
- 尊重 `prefers-reduced-motion`。

#### 2.5 记忆点：首页 Hero 的「AI 现场演示」
这是整个产品最重要的一屏，要做得精致：
1. 首屏中间是一句衬线大标题，例如 "Find creators who *get* your brand."（get 用斜体 + 强调色），下面一行小字说明。
2. 标题下方是一个大号输入框（类似 ChatGPT / Perplexity 的输入框，白底、细边框、柔和 AI 光晕在背后缓慢流动），placeholder 自动打字轮播 3 个示例需求。
3. 用户按回车或点击后，在同一屏原地播放约 3 秒的动画：
   - 输入的句子被「拆解」成一张 brief 卡片，字段逐个以 chip 形式飞入（地点 Bangsar · 类目 Dessert · 平台 Xiaohongshu · 预算 RM 3,000 · 人群 女性 20–30），chip 用 lucide 图标；
   - 接着 6–8 个达人头像从四周聚拢排成一排，每个头像下方显示匹配分；
   - 最后头像分流进三张方案卡片（Starter / Balanced / Spotlight）；
   - 底部出现「查看完整方案 →」按钮，带着这次的需求进入 `/app/brief/new`（登录接入后先经过登录/注册）。
4. 未输入时，Hero 右侧或下方展示 3–4 张错落排列的 IG 风格达人帖子卡片（竖图 + 头像 + 点赞数），缓慢漂浮，营造「社媒感」。

### 3. 交互规范（符合大多数用户习惯，不要自创交互）
- 顶部导航：左 logo，中间 3–4 个链接，右侧「登录」文字链接 + 一个主按钮「开始使用」。滚动后导航变为半透明白底 + 底部细线。移动端用汉堡菜单 + 全屏抽屉。
- 后台布局：桌面端左侧固定侧边栏（图标 + 文字，可折叠），顶部面包屑 + 页面标题 + 右侧主操作按钮；移动端改为底部 Tab 栏（4–5 项）。
- 按钮层级：每个页面只有一个主按钮（实心强调色），其余为描边或文字按钮。表单的主操作在右下，「取消/上一步」在左。
- 表单：标签在输入框上方，实时校验，错误提示在字段下方；多步表单顶部有步骤条，可返回上一步且不丢数据。
- 反馈：所有操作有 toast（右下角，sonner）；异步区域有 skeleton；空状态配一句引导文案 + 一个按钮；危险操作用确认弹窗。
- 可点击元素有明确 hover / focus-visible 样式，支持键盘操作，Enter 提交、Esc 关闭弹窗。
- 列表和表格支持搜索、筛选、排序，筛选条件以 chip 形式显示，可一键清除。

### 4. 技术要求
- Next.js 14 App Router，TypeScript strict，Tailwind，shadcn/ui（按上面的 token 重新定制主题，不要用默认的 slate 黑白风），lucide-react，Recharts，framer-motion，sonner，react-hook-form + zod。
- 国际化：next-intl，路由 `/en` 和 `/zh`，默认 en，文案全部放 `messages/en.json`、`messages/zh.json`，组件内不硬编码。导航右上角有语言切换。
- 数据层：所有数据访问集中在 `lib/api.ts`，返回 Promise，内部读 `lib/mock/*.ts` 并加 400–1200ms 随机延迟。预留 `NEXT_PUBLIC_API_BASE_URL`，存在时改为 fetch 真实接口。函数：
  `parseBrief(text)`, `matchCreators(brief)`, `generatePackages(briefId)`, `getCampaigns()`, `getCampaign(id)`, `getCampaignMetrics(id)`, `getCreators(filters)`, `getCreatorInvites()`, `submitDeliverableLink(id, url)`
- 类型放 `types/index.ts`：
  - Creator（id, name, handle, avatar, coverImages[], platforms[], city, categories[], followers, engagementRate, priceRange, bio）
  - Brief、ParsedBrief
  - CreatorMatch（creator, score 0–100, reasons[]）
  - Package（tier: starter | balanced | spotlight, creators[], totalPrice, estReach, audienceMix, aiRationale）
  - Campaign
  - Deliverable（status: briefed | confirmed | in_review | scheduled | published | completed, postUrl?）
  - Metrics
- mock：至少 40 个达人（中英马来名字混合，三个城市，各平台都有），3 个进行中项目，6 个历史案例。

### 5. 页面清单

#### 公开页
1. `/` 首页：
   1. Hero（见 2.5）
   2. 「How it works」：用 Bento 网格（大小不一的 4–5 个卡片）展示四步，每个卡片内放一个真实界面的缩略组件（不是插画），例如迷你匹配卡、迷你方案对比、迷你进度条、迷你折线图。
   3. 「Creators」：横向排列的 IG 风格达人卡片，可手动左右滑动（不自动轮播），卡片 = 封面竖图 + 头像 + 名字 + 城市 + 平台图标。
   4. 「Made for」：4 个场景（新店开业 / 日常推广 / 节日活动 / 新品上市），用大图 + 一行字的简洁卡片。
   5. 一个真实案例的故事型展示：一家店的前后对比 + 3 个关键数字，只放一个，不要堆砌。
   6. FAQ：shadcn Accordion，5–6 条。
   7. 结尾：一句衬线大字 + 再次出现的 AI 输入框（与 Hero 呼应）。
   8. Footer：简洁，三列链接 + 语言切换。
2. `/creators`：达人库。左侧筛选栏（城市、平台、类目、粉丝区间、价格），右侧瀑布流卡片；点击卡片打开右侧抽屉显示详情（3×3 作品格子，像 IG 主页）。
3. `/case-studies`：案例网格 + 详情页。
4. `/join-creator`：达人入驻页，同样简洁的风格，带入驻表单入口。
5. `/login`、`/signup`：左右分栏，左侧表单、右侧一张大图或拼贴；注册先选身份（商家 / 达人），选完 mock 登录并跳转。

#### 商家后台 `/app`
6. `/app` 概览：问候语 + 「新建需求」主按钮 + 进行中项目卡片 + 最近动态。
7. `/app/brief/new`：顶部是与首页一致的 AI 输入框；解析后在下方展示可编辑的 brief 卡片（每个字段是 chip，可点击修改，带「AI 识别」小标记）；提供「手动填写」切换为多步表单。底部主按钮「匹配达人」。
8. `/app/brief/[id]/match`：
   - 左侧（或上方）达人匹配列表：卡片含头像、匹配分（细环形进度）、2–3 条 AI 理由（以「因为…」开头的简短句子）、粉丝数、互动率、报价，可勾选或移除，移除后其他卡片平滑补位。
   - 右侧（或下方）三档方案卡片：Starter / Balanced / Spotlight，对比总价、达人数、预估触达、受众构成小环图、AI 推荐理由；Balanced 带「推荐」小标签和 AI 光晕描边。主按钮「选择此方案」。
9. `/app/campaigns`：项目列表（表格视图 / 卡片视图切换），状态 badge、进度条、达人头像堆叠。
10. `/app/campaigns/[id]`：顶部横向阶段步骤条；下方每个达人一行：头像、交付状态、内容预览缩略图、发布链接、「通过 / 要求修改」操作。
11. `/app/campaigns/[id]/results`：KPI 卡片（总触达、互动、收藏、评论、完成率）+ 按天折线图 + 按达人柱状图 + 平台分布；顶部一张带 AI 光晕的「AI 复盘」卡片，用 3 条要点总结效果和下次建议。图表配色只用强调色和中性灰阶。

#### 达人后台 `/creator`
12. `/creator/dashboard`：合作邀请（接受 / 拒绝）、进行中任务、提交发布链接、收入概览。
13. `/creator/profile`：编辑资料、平台账号、类目、报价，右侧实时预览自己在商家端显示的卡片样式。

### 6. 目录结构
```
app/[locale]/(marketing)/…
app/[locale]/(auth)/…
app/[locale]/app/…
app/[locale]/creator/…
components/ui/          # shadcn 定制
components/marketing/
components/app/
components/ai/          # AIInput、AIGlow、BriefChips、MatchCard、PackageCard、AIInsightCard 等，可复用
lib/api.ts
lib/mock/
types/
messages/
```

### 7. 通用交付标准（每一轮都要满足）
- `npm install && npm run dev` 一次跑通，无报错，无 TypeScript 错误。
- 在 375px、768px、1440px 三个宽度下都不破版。
- 先列出本轮要新增/修改的文件清单，再逐个文件输出完整代码，不要省略内容，不要写 "// ...rest of code"。
- 本轮完成后停下，列出：已完成内容、偏离规格的地方及原因、需要我确认的问题。不要擅自开始下一轮。

---

## 第二部分：三轮任务

### 第一轮：地基 + 设计系统 + 首页 Hero

**目标**：把项目骨架和视觉风格定下来，做出首页的记忆点。这一轮用来判断风格是否对味，不对就改 SPEC 第 2 节再重做。

**范围**
- 初始化 Next.js 14 项目，安装全部依赖，配置 shadcn/ui。
- 设计 token：tailwind.config、globals.css 的 CSS 变量、shadcn 主题定制、字体加载（Instrument Serif、Noto Serif SC、Inter、Noto Sans SC）。
- next-intl 配置，`/en`、`/zh` 路由和语言切换。
- `types/index.ts` 全部类型、`lib/mock/` 全部 mock 数据、`lib/api.ts` 全部函数（后两轮直接复用）。
- 全局组件：顶部导航（含滚动变化和移动端抽屉）、Footer。
- `components/ai/` 基础组件：AIGlow（光晕背景）、AIInput（带打字轮播 placeholder 的大输入框）、BriefChips。
- 首页只做 **Hero（SPEC 2.5 全部内容，包括 3 秒 AI 演示动画和漂浮的 IG 帖子卡片）**。其余首页区块留空占位。
- 「查看完整方案 →」暂时直接跳到 `/app/brief/new?q=...`（页面可先放占位）。

**发给 AI 的提示词**
```
请先完整阅读项目根目录的 SPEC.md。现在执行「第一轮：地基 + 设计系统 + 首页 Hero」。
严格按 SPEC 第 2 节的设计方向和 token 实现，Hero 的 AI 演示动画（SPEC 2.5）是本轮重点，要精致流畅。
本轮只做第一轮范围内的内容，其他页面不要动。
完成后按 SPEC 第 7 节的要求停下汇报。
```

**验收清单**
- [ ] 首页首屏一眼看上去是「安静、温暖、精致」，没有营销站的感觉
- [ ] 输入一句需求 → chip 拆解 → 头像聚拢 → 分入三张方案卡，动画流畅不卡
- [ ] 中英切换正常，文案没有硬编码
- [ ] 手机宽度下 Hero 不破版，输入框可用
- [ ] `lib/api.ts` 调用能返回 mock 数据

---

### 第二轮：AI 核心三页 + 后台布局

**目标**：做出评委演示时最关键的 AI 流程页面，完成度和精致度优先。

**范围**
- 商家后台布局：桌面端侧边栏 + 面包屑 + 页面标题区；移动端底部 Tab 栏。
- `/app/brief/new`：读取 URL 中的 `q` 参数自动填入并解析；AI 输入框 + 可编辑 brief chip 卡片 + 「手动填写」多步表单切换。
- `/app/brief/[id]/match`：达人匹配列表 + 三档方案卡片（SPEC 第 5 节第 8 条全部要求）。
- `/app/campaigns/[id]/results`：KPI、三类图表、AI 复盘卡片。
- `components/ai/`：MatchCard、PackageCard、AIInsightCard，以及统一的 AI 加载态（光晕 + 逐字输出的「思考中」文字）。
- 「选择此方案」后创建 mock 项目并跳转到该项目的 results 页（项目详情页下一轮再做）。

**发给 AI 的提示词**
```
请重新阅读 SPEC.md，沿用第一轮已经建立的设计 token、组件和数据层，不要重新定义样式。
现在执行「第二轮：AI 核心三页 + 后台布局」。
重点是 /app/brief/[id]/match 页面：匹配卡片和三档方案卡片要做到可以直接上台演示的精致度，
所有 AI 相关元素统一使用 AIGlow 视觉，其余部分保持素净。
本轮只做第二轮范围内的内容，完成后按 SPEC 第 7 节的要求停下汇报。
```

**验收清单**
- [ ] 从首页 Hero 点「查看完整方案」能带着需求进入 `/app/brief/new` 并自动解析
- [ ] brief 的每个 chip 都能点击修改
- [ ] 匹配卡片可勾选/移除，移除后平滑补位；方案卡片对比清晰，Balanced 突出
- [ ] 效果看板图表配色克制，AI 复盘卡片一眼可见
- [ ] 后台在手机上切换为底部 Tab 栏

---

### 第三轮：补全其余页面 + 串联完整演示路径

**目标**：用前两轮的组件把剩余页面补齐，跑通完整演示路径，做最后的打磨。

**范围**
- 首页其余区块：How it works（Bento）、Creators 横滑、Made for、案例故事、FAQ、结尾 CTA（SPEC 第 5 节第 1 条 ②–⑧）。
- 公开页：`/creators`（筛选 + 瀑布流 + 详情抽屉）、`/case-studies`、`/join-creator`。
- `/login`、`/signup`：左右分栏，身份选择，mock 登录（localStorage 存登录态和角色）。登录后根据角色跳转 `/app` 或 `/creator/dashboard`。
- 商家后台：`/app` 概览、`/app/campaigns` 列表（表格/卡片切换）、`/app/campaigns/[id]` 项目详情。
- 达人后台：`/creator/dashboard`、`/creator/profile`（含实时卡片预览）。
- 路由守卫：未登录访问 `/app`、`/creator` 时跳转登录，登录后回到原页面；首页 Hero 的「查看完整方案」改为先登录再进入 brief 页。
- 全站检查：空状态、skeleton、toast、404 页面、三种宽度的响应式、键盘可达性、`prefers-reduced-motion`。

**发给 AI 的提示词**
```
请重新阅读 SPEC.md，沿用前两轮已有的 token、布局和组件，优先复用而不是新建相似组件。
现在执行「第三轮：补全其余页面 + 串联完整演示路径」。
完成后请自己走一遍完整演示路径：
首页输入需求 → AI 动画 → 注册 → 需求解析 → 匹配结果 → 选方案 → 项目追踪 → 效果看板，
修复路上遇到的所有断链和样式不一致，然后按 SPEC 第 7 节的要求停下汇报。
```

**验收清单**
- [ ] 完整演示路径从头到尾没有断链
- [ ] 首页往下滑不像营销站：没有数字统计条、logo 墙、自动轮播
- [ ] 达人库筛选可用，详情抽屉像 IG 主页
- [ ] 商家和达人两种身份登录后进入各自后台
- [ ] 全站风格统一，没有出现默认 shadcn 黑白风格的漏网页面
- [ ] 三种屏幕宽度都检查过
