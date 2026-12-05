# DESIGN.md - POP LOCAL

> 设计的唯一依据。SPEC.md 第 2 节的视觉设定（奶油底色、Instrument Serif、Inter、AI 渐变光晕、20px 圆角）作废，以本文件为准。SPEC 第 3 节的交互习惯继续有效。
> 状态：v0.4，已落地。信息架构按《商家端 Demo 布局稿 v0.5》和《PRD v0.4》（仓库 docs/）。

## Context (from discovery)

- 产品：POP LOCAL（以前叫「探店搭档」，更改1 起统一用 POP LOCAL）。连接马来西亚本地餐饮商家和美食达人（小红书 / Instagram / TikTok）。黑客松原型，数据全部 mock。
- Artifact type：组合型。公开首页是 landing page（给评委的第一屏），登录后是 SaaS 应用。按区域分别设计，共用一套 tokens。
- 应用信息架构（布局稿 v0.5）：侧边栏只有三项：订单管理（`/app`，含全部订单 / 营销计划 / 我的任务三个视图）、营销计划（`/app/campaigns`，四步创建）、任务广场（`/app/tasks`，发布任务和任务详情）。订单是两种来源（营销计划的邀约、任务的报名）共用的一张表，状态共 12 种。达人公开报名页在 `/t/[id]`。
- 演示门店：一角咖啡 Sudut Kopi（孟沙 Bangsar）。商圈中文名：孟沙、谷中城、双峰塔、敦依斯迈花园、八打灵再也等。
- Positioning：本地、生活化、可信。不是科技公司，也不是网红营销公司，更像一家做得很利落的老字号茶室。
- 受众和他们要的东西：
  - 黑客松评委：3 分钟内看懂流程，记住一个画面。
  - 本地餐饮店主：非设计背景，手机为主，要看得出「可信」和「有效果」。
  - 本地美食达人：审美挑剔，一眼能分辨模板站。
- Primary action：首页是「说出需求，看到点单小票」；应用里是「发出邀约」和「处理待我处理的合作」。
- Adjectives：有烟火气、本地、让人有食欲、可信、利落。
- Visual word translations：
  - 有烟火气：茶室点单的纸质感，小票的锯齿边、虚线引导线、红色印章。不用玻璃、光晕、渐变。
  - 本地：配色取自 kopi、参巴、班兰；中英双语并排，像老店招牌。
  - 让人有食欲：真实食物照片占画面主体，照片统一暖调；强调色用辣椒红。
  - 可信：深 kopi 棕做结构色，数字用等宽字体对齐，状态永远有文字说明。
  - 利落：圆角只有 6px 和全圆两档；卡片只用 1px 边框，不叠阴影；动效短。
- Aesthetic essence（3 个词）：茶室、点单、现做。
- Single-minded proposition：像在 kopitiam 点单一样找达人。说一句需求，出一张小票。
- References：
  - 借用：马来西亚 kopitiam 的手写点单纸（chit）和热敏小票；老店木招牌和搪瓷招牌上的粗衬线中文；hawker 档口的套餐价目板（A/B/C 套餐）。
  - 避开：Sojet 等网红营销平台的深蓝科技风；Linear / Notion 式的「安静精致」模板（就是这次要换掉的方向）。
- Mode：仅浅色。深色模式不在本次范围。
- Density：首页留白充足；应用里中等密度，进度表偏紧凑。
- Constraints：Next.js 14 + Tailwind 3.4 + 手写 shadcn 组件；中英双语（中文字体是关键）；375 / 768 / 1440 三档不破版；WCAG 2.2 AA。

## Aesthetic

- Direction：Kopitiam 点单台（自定方向，借用一个真实存在的印刷系统：茶室点单纸 + 热敏小票 + 档口价目板）。
- 考虑过的三个方向：
  1. **Kopitiam 点单台**（选用）：小票、印章、价目板。直接对应 Eira 定下的「点单」signature，评委一眼能记住，店主熟悉。
  2. 搪瓷招牌：白底蓝字搪瓷牌、粗黑体、铆钉圆点。很本地，但蓝色和「食欲」冲突，且容易变成纯装饰。
  3. 湿巴刹价签：手写荧光价签、粗马克笔。烟火气最重，但「可信」和「利落」会被牺牲。
- Defining trait：所有「AI 产出」和「需要确认的结果」都以一张纸的形式出现（小票、点单纸、价目板）；其余界面是干净的柜台面，只做承托。
- Signature move：**点单小票**。
  - 需求解析结果是一张热敏小票：上下锯齿边、单号（#A-0127）、等宽字体的条目、虚线引导线（`地点 ······ Bangsar`）、末尾一枚斜盖的红色「AI 已解析」印章。
  - 三档方案叫「套餐 A / B / C」，用档口价目板的形式：大号字母圆章 + 右对齐价格。
  - 达人卡片以真实食物照片为主体（4:5），头像和账号压在照片底部。
  - 印章取代原来的 AI 光晕，成为全站唯一的「AI 标记」。

## Typography

- v0.3 起全站只用一套无衬线（Eira 反馈旧版「像十年前」，粗衬线是主要原因）。
- Display + Body（英文 / 马来文）：**Plus Jakarta Sans** | Google Fonts | OFL。圆润的几何无衬线，和 Pop 字标的圆头字形同一类。标题 800，正文 400 / 500，按钮和标签 600–700。
- 中文：**Noto Sans SC** 400 / 500 / 700 / 900，标题用 900。
- 数字：同一字体加 `tabular-nums`（表格、价格、单号）。去掉 IBM Plex Mono、Fraunces、Figtree、Noto Serif SC。
- Scale：应用内比例 1.2，基准 16px。display clamp(40px, 6vw, 68px)；h1 33px（手机 28px）；h2 23px；h3 19px；body 16px（表格 15px）；small 13px。
- Tracking：英文标题 -0.025em；中文 0。少用大写小标签和 eyebrow：更改1 要求去掉不重要的小字。
- 登录 / 注册页标题例外：按 Eira 要求恢复旧版的轻字重（500）。
- 禁止：Inter、斜体大标题、渐变字。

## Color

- Strategy：颜色直接取自 Eira 提供的 Logo：Pop 橙 #FD4D1B 和微笑薄荷绿 #19C792。橙是唯一强调色（主按钮、选中、关键数字、套餐价目板），薄荷绿是第二品牌色，只做「推荐 / 成功 / 已完成」和 LOCAL 标签。结构色是暖调近黑墨色（选中 chip、复选框、步骤完成），不再有大面积 kopi 棕块。
- 底色是很浅的暖白：它来自 Logo 的暖橙环境，不是反射性的奶油色；纸张（卡片、小票）为纯白，靠亮度分层。
- Distribution：60 暖白 + 白纸 / 30 墨色文字与结构 / 10 橙（+ 少量薄荷）。
- Palette（role -> OKLCH）：
  - bg oklch(0.986 0.007 80)；surface oklch(1 0 0)；surface-2 oklch(0.968 0.006 75)；border oklch(0.918 0.007 75)
  - fg oklch(0.24 0.015 50)；muted oklch(0.5 0.012 55)（5.8:1）；faint oklch(0.62 0.01 60)（只做占位和装饰，3.5:1）
  - kopi（墨色结构）oklch(0.27 0.02 45)；hover oklch(0.34 0.02 45)
  - pop（Logo 橙，只做大面积色块和插图）oklch(0.665 0.22 35)
  - accent（可承载白字的橙）oklch(0.59 0.2 35) ≈ #DA3D0F，白字 4.5:1；hover oklch(0.54 0.19 35)；soft oklch(0.955 0.03 40)
  - mint（Logo 薄荷）oklch(0.737 0.151 165)；mint-soft oklch(0.955 0.04 165)
  - success（薄荷文字色）oklch(0.52 0.11 165)，对 bg 5.0:1
  - warning oklch(0.8 0.14 80)；error oklch(0.5 0.18 25)，永远配图标和文字
- 规则：灰字不放彩色底；状态不只靠颜色；橙底上只放白字或薄荷标签（深色字）。

## Spacing, radius, shadow

- Spacing base：4px。组内 8–12，组间 24–32，区块之间 64（应用）/ 96–128（首页）。
- Radius：卡片 16px，按钮 / 输入框 10px，chip / 头像 pill。比 v0.2 的 6px 更圆，配合 Logo 的圆头字形，也是 Eira 给的两个参考站共同的特征。
- Shadow：卡片只用 1px 边框；浮层只用柔和阴影；同一元素不叠边框和阴影。
- 例外：登录页照片上的引言卡是毛玻璃（白 80% + 背景模糊），这是 Eira 明确要求恢复的旧版样式。

## Layout and composition

- Grid：应用 12 列，内容最大宽 1200px；首页 12 列不对称排版。
- Spacing rhythm：组内紧、组间松，见上。
- Signature layout move：
  - 首页 Hero 左右不对称：左侧是大标题和输入框，右侧是一个「出票口」，输入后小票从出票口打印出来，下面接套餐 A / B / C 价目板。
  - 营销计划四步（布局稿 §3）：第 1 步右栏是「AI 优化达人策略」小票（关键词可增删、AI 提炼按卖点 / 人群 / 场景 / 角度分组、待你确认事项、画像 A / B），点「生成」时从顶部打印出来。第 2 步三栏：画像 / 匹配名单·待邀名单 / 达人资料（xl 以下资料改为抽屉）。第 3 步先选「粘贴或导入 Brief → 整理并自动填表」或「逐步手动设置」（体验与画面 → 交付件 → 到店与截止），然后进完整表单，右侧手机框预览「收到邀请时 / 确认合作后」。第 4 步「邀约账单」小票：计划邀约 / 匹配 / 本次发送、每位收件人的报酬、截止日期、合计，发送按钮在页脚。
  - 任务发布（布局稿 §4）：入口二选一，「和 Agent 聊一聊」（对话 + 右侧招募表小票实时打勾，显示必填 x/9）或「按步骤填写」（三步）。两条路都进同一张招募表，右侧手机框切换「任务卡 / 详情」。底部栏：保存草稿 / 公开发布，发布前确认弹窗。
  - 订单抽屉：合作进度线（7 个节点）、「轮到你了 / 等达人处理」的下一步面板、小票样式的合作条款、记录列表。
  - 侧边栏用 kopi 深棕，像茶室的木招牌；主内容区是浅色柜台面。
- Density：首页 airy；工作台 balanced；进度表 dense（行高 56px，手机端改为卡片）。
- Scanning：应用 F 型；首页 Z 型。
- Responsive：移动优先。断点 640 / 768 / 1024 / 1280。手机端底部 Tab 4 项（订单 / 营销 / 任务 / 我的）；订单表变卡片；报名申请是主从结构，手机上先列表后详情；向导页脚固定在 Tab 之上。

## Components and states

- Button hierarchy：
  - Primary：参巴红实心，白字，每页只有一个。
  - Secondary：1px kopi 描边，kopi 文字。
  - Tertiary：纯文字，hover 出下划线。
  - Danger 不单独上色：危险操作用 secondary 按钮 + 确认弹窗，弹窗里的确认按钮才是红色。
  - 状态：hover 加深（accent-hover）；active 位移 1px（不缩放）；focus 2px 红色 ring + 2px 偏移（box-shadow 实现）；disabled 透明度 0.45 + 不可点；loading 保持宽度，文字换成「处理中…」+ 细进度条。
- Inputs：标签在上方（13px，fg 色），1px 边框，focus 时边框和 ring 变红；失焦后校验，错误在字段下方，带图标，保留用户输入。占位符只做示例，不当标签。
- Chips / 筛选：pill，选中为 kopi 实心 + 白字（不是红色，红色留给主按钮）。
- Tables：文字左对齐，数字和日期右对齐、mono、tabular-nums；行之间 1px 浅分隔线，没有竖线；表头 surface-2 底、13px。
- Stage badge：pill，文字 + 6px 圆点；完成用班兰绿，等我处理用参巴红 soft 底，逾期加时钟图标。
- 小票组件（新）：`Receipt`，包含 header（店名 + 单号 + 时间）、条目行（标签 + 虚线 + 值）、分隔虚线、合计行、印章插槽、锯齿边。首页解析结果、创建 Campaign 右栏、任务发布确认都用它。
- 价目板组件（新）：`SetMenuBoard`，套餐 A / B / C 三行，每行字母圆章 + 名称 + 人数 + 右对齐价格，推荐的一档用红色圆章。
- Overlays：弹窗用于确认；右侧抽屉用于订单和达人详情；焦点锁定，关闭后回到触发元素，Esc 关闭。遮罩 `ink/30`，不加模糊。
- Toast：顶部居中（sonner `top-center`）。底部边缘留给向导页脚、发布栏和手机 Tab，提示条不能挡住主按钮。
- 手机预览框：达人视角的预览放在 kopi 色手机框里（外 32px / 内 24px 圆角，只用阴影）。这是对设备的写实描绘，不算卡片圆角例外。
- Empty：一句话说明 + 一个按钮，配一张小票空白模板的线稿（虚线框），不画插画。
- Loading：skeleton 用 surface-2；AI 解析中显示小票「打印中」（逐行出现）。
- Error：行内错误条，error 色图标 + 文字 + 「重试」。

## Motion

- Duration：instant 100ms / fast 160ms / normal 220ms / slow 320ms / sheet 420ms。
- Easing：`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`；`--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`；`--ease-sheet: cubic-bezier(0.32, 0.72, 0, 1)`。不用弹跳。
- 只动 transform 和 opacity。
- Signature motion：**出票**。小票从出票口向下滑出（translateY + clip），条目每行间隔 40ms 依次出现，最后印章以 0.96 → 1 的缩放「盖」上（160ms）。只在 AI 产出时播放，不在常规操作上播放。
- 去掉：卡片 hover 上浮、页面区块逐个淡入上浮、AI 光晕流动、首页漂浮帖子。卡片 hover 只改边框颜色。
- reduced-motion：出票动画换成整体淡入，印章直接出现。

## Iconography

- Set：lucide-react（保留依赖），统一 stroke 1.75，尺寸 16 / 20 两档，round caps 和 joins 与 6px 圆角一致。
- 不用 emoji 做图标。图标按钮都有 aria-label。
- 平台图标（小红书 / IG / TikTok）用简化的单色字母标（RED / IG / TT 的 mono 小方块），不混用品牌彩色 logo。

## Imagery and illustration

- Mode：真实食物和店内照片（Unsplash，已验证可访问的固定 ID）。达人作品图 4:5，活动封面 1:1。
- Rules：统一选暖光、俯拍或 45°；照片上的文字一律压在底部 kopi 色渐暗遮罩上（遮罩只在照片底部 40%），保证白字 4.5:1。
- Avoid：风景、人物摆拍、笔记本电脑、3D 插画、抽象光斑、AI 生成图。
- Graphic device：小票锯齿边、虚线引导线、红色印章、点单纸的横格线（只在小票内）。不使用网格背景和装饰渐变。

## Dark mode

- 不在本次范围。tokens 全部走语义变量，之后可以加。

## Accessibility

- Contrast：上面所有文字配对都已算过，正文 ≥ 4.5:1。faint 只用于占位符和装饰线。
- Focus：所有可交互元素 2px 参巴红 ring + 2px 偏移；底部固定操作栏不遮挡焦点（主内容底部留出栏高）。
- Keyboard：全部可键盘操作，Enter 提交，Esc 关闭。
- Targets：≥ 24px，手机端主要按钮 ≥ 44px。
- Color independence：状态都带文字或图标。
- Reduced motion：见 Motion。

## Tokens (source of truth)

```css
/* Colours are OKLCH channels; Tailwind reads them as oklch(var(--x) / <alpha>). Copied from app/globals.css. */
:root {
  --font-display: var(--font-jakarta), var(--font-noto-sans-sc), system-ui, sans-serif; /* weight 800 */
  --font-body: var(--font-jakarta), var(--font-noto-sans-sc), system-ui, sans-serif;
  --radius-card: 16px; --radius-control: 10px; --radius-sm: 6px; --radius-pill: 999px;
  --bg: 0.986 0.007 80;
  --surface: 1 0 0;
  --surface-2: 0.968 0.006 75;
  --fg: 0.24 0.015 50;
  --muted: 0.5 0.012 55;
  --faint: 0.62 0.01 60;
  --border: 0.918 0.007 75;
  --kopi: 0.27 0.02 45;
  --kopi-hover: 0.34 0.02 45;
  --on-kopi-muted: 0.8 0.01 60;
  --pop: 0.665 0.22 35;
  --mint: 0.737 0.151 165;
  --mint-soft: 0.955 0.04 165;
  --accent: 0.59 0.2 35;
  --accent-hover: 0.54 0.19 35;
  --accent-soft: 0.955 0.03 40;
  --accent-fg: 1 0 0;
  --success: 0.52 0.11 165;
  --success-soft: 0.955 0.04 165;
  --warning: 0.8 0.14 80;
  --warning-text: 0.55 0.11 70;
  --error: 0.5 0.18 25;
  --shadow-float: 0 16px 40px -12px oklch(0.24 0.015 50 / 0.18), 0 2px 6px oklch(0.24 0.015 50 / 0.06);
  --shadow-paper: 0 1px 2px oklch(0.24 0.015 50 / 0.06), 0 8px 24px -12px oklch(0.24 0.015 50 / 0.16);
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-sheet: cubic-bezier(0.32, 0.72, 0, 1);
}
```

- Adapter：`app/globals.css` 里颜色变量存 OKLCH 三个通道（如 `--accent: 0.57 0.19 29`），`tailwind.config.ts` 用 `oklch(var(--accent) / <alpha-value>)` 引用，所以 `bg-sambal/30` 这类透明度写法可用。shadcn 语义名映射到同一组变量。字体用 `next/font/google` 加载。

## Cards and surfaces

- 卡片：surface 底 + 1px border + 6px 圆角 + 16–24px 内边距，不加阴影。
- 不嵌套卡片：卡片内部分区用分隔线或 surface-2 底，不再套一层带边框的卡片。
- 小票是唯一允许「浮在」卡片之上的纸张元素。

## 已确认的决定

1. 品牌：POP LOCAL（更改1，Eira 确认）。Logo 用她提供的 Pop 字标（橙字 + 薄荷微笑）+ 薄荷色 LOCAL 小标签；侧栏收起时只显示橙色 P。
2. 字体：全站 Plus Jakarta Sans + Noto Sans SC，不再用衬线（更改1「太老气」）。
3. 小票和套餐价目板保留为首页 signature；价目板改为 Logo 橙底。
4. 三种语言：English / 中文 / Bahasa Melayu，切换器在首页、登录注册页和登录后的侧栏 / 手机顶栏。mock 数据（达人简介、门店名等）在马来语下回落为英文。
5. 营销计划第 3 步叫「你的要求」：一个粘贴框（内含语音输入按钮），下面一排小按钮：导入文件 / 用示例 / 逐步填写，右侧主按钮「自动填表」。之后接千问 API 做整理，现在是本地解析。
6. 挑选达人：本次门店条在上，下面达人画像 / 达人列表 / 详细信息三栏固定比例（0.8 : 1.15 : 1.05），各自滚动；1024px 以下详情改为抽屉。
7. 达人端按 DESIGN-CREATOR.md 落地；商家端侧栏新增「消息」，每个达人资料上有「私信」按钮，两端共用一份演示数据并实时同步。

## Slop audit

- Date：2026-12-05 | Result：通过（v0.3 复查）
- Artifact / positioning / adjectives：组合型（landing + SaaS）；友好、本地、可信；有烟火气、让人有食欲、利落、不像 AI。
- Aesthetic / type / palette / signature：Pop 品牌的明快点单台；Plus Jakarta Sans + Noto Sans SC；暖白 + 墨色 + Logo 橙强调 + 薄荷辅助；点单小票 + 橙色套餐价目板。
- 检查过的 tell：无紫蓝、无渐变字、无光晕和网格背景、无图标方块功能卡、无卡片侧边色条、无弹跳动效、无 Inter。毛玻璃只在登录引言卡一处（Eira 要求的旧版）。小圆角卡片没有超过 16px。
- 修正：首页去掉 eyebrow、输入提示、示例说明和作品区小标题；套餐价目板从深棕改为 Logo 橙；登录页拼贴照片去重；第 3 步右侧说明栏删除。
- 布局检查：1440 走完 §5 全流程 0 错误；375 下营销计划、首页、订单正常（报名和订单抽屉在手机上是上下结构，走查脚本的桌面点击方式在 375 不适用）；EN / 中文 / BM 三份文案键完全一致、占位符一致。

## Changelog

- 2026-12-05：v0.1 草案。按 Eira 的 brief 从 discovery 开始重建设计系统，替换 SPEC 第 2 节的视觉设定。
- 2026-12-05：v0.2。按布局稿 v0.5 / PRD v0.4 重排信息架构（订单管理 / 营销计划 / 任务广场）；营销计划四步、任务发布、任务详情、订单抽屉全部重做；首页 Hero 改成出票口 + 点单小票 + 套餐价目板，删掉 AI 光晕和漂浮帖子；颜色变量改为 OKLCH 通道；演示门店改名一角咖啡 Sudut Kopi，商圈用中文名；toast 移到顶部；完成第一次 slop audit。
- 2026-12-05：v0.3（更改1）。品牌改名 POP LOCAL 并接入 Logo；配色改为 Logo 橙 + 薄荷；字体统一为 Plus Jakarta Sans；圆角加大到 16 / 10；侧栏改浅色；挑选达人改为门店条 + 三栏独立滚动；「确认 Brief」改为「你的要求」，加语音输入和逐步填写小按钮；新增马来语；登录注册恢复旧版样式；减少小字。
- 2026-12-05：v0.4。达人端上线（合作 / 机会 / 消息 / 收益 / 我的，合作单小票与收单印章，七个底部面板）；商家端新增「消息」模块和达人资料上的「私信」按钮；登录页两个演示账号（商家 / 达人）；底部面板组件支持从下方弹出。
