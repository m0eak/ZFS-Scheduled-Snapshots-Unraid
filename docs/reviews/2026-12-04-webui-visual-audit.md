# WebUI 视觉审查报告（2026-12-04）

> 范围：`zfs.scheduled.snapshots/web/` 下五个页面 + 共用外壳（`layout/shell.php`、`assets/css/next.css`、各页 JS 渲染出的行结构）。
> 只看前端美感与视觉层面的可用性，不涉及后端逻辑。本报告只是改动说明，不包含代码修改，供后续实现（Neon）按条执行。
>
> 方法：⚠️ 单上下文审查（用户要求控制用量）。人工设计审查 + `impeccable detect` 页面扫描（1440×900）+ 用模拟 `zfs` 跑出真实数据后的截图。
> 截图基于审查时的**工作区**（包含当时未提交的 `next.css` 改动）。本地没有 `/webGui/styles/*.css`，所以截图里的颜色是 `next.css` 的 fallback 值，见 §7 的注意事项。

素材：

- 改前截图：[`2026-12-04-webui-visual-audit/before/`](2026-12-04-webui-visual-audit/before/)（亮色 1440 五页 + 弹窗 + hover、暗色 2 页、390 移动端 2 页）
- 截图脚手架：[`2026-12-04-webui-visual-audit/harness/`](2026-12-04-webui-visual-audit/harness/)（假 `zfs` 命令 + Playwright 截图脚本，用法见 §8）

---

## 1. 一句话结论

问题不在“风格不够好看”，在于**基础层没立起来**：没有基准字号、表单控件不继承字体、没有控件高度体系、面板和背景几乎同色、颜色语义互相打架。结果是同一屏里同时出现 16px 粗体大按钮和 10px 等宽大写小字，橙色/红色按钮铺满每一行，看起来就“怪”。现有方向（Unraid Dynamix 原生、细线分隔、低圆角、等宽数据）是对的，**保留方向、重建地基**，不需要推倒重做。

## 2. 设计方向（给 Neon 的北极星）

**“Unraid 原生的存储运维台”**：这是一个操作型界面（Operate 模式）。用户要做的是看状态、找快照、保留/回滚。美感应该来自精准和克制，而不是装饰。

六条原则，后面每条修改都对应其中之一：

1. **一个基准**：正文 13px、一套 6 档字号、一套 3 档控件高度、一套 4px 间距。所有东西都从 token 派生，不再出现 10.5px / 12.5px / 13.5px / 650 字重这类零散值。
2. **两层表面**：画布（页面底色）和面板（数据承载面）必须有明确的明度差，侧栏是第三种安静的颜色。
3. **颜色只表达语义**：蓝 = 可交互/主操作，绿 = 已保护/健康，橙 = 需要谨慎（回滚），红 = 不可逆（删除），灰 = 中性/来源信息。一种颜色不能同时表示“自动快照”和“警告”。
4. **一个区块只说一次**：去掉 kicker + 标题 + 说明 + 计数的四层叠加；页面标题说过的话，面板里不再重复。
5. **危险操作降噪**：危险操作要难触发，而不是最显眼。行内只露出最常用的一个操作，其余收进“更多”菜单；实心橙/红只出现在确认弹窗里。
6. **密度一致**：表格行、时间线行、树节点使用同一套行高节奏（32–40px），不再出现 44px 按钮把行撑到 70–100px 的情况。

---

## 3. 系统性问题（地基层，先修这些，收益最大）

### S1 · P0 · 表单控件不继承字体 → 全站字号错乱
- **现象**：`<a class="zss-btn">` 继承 body 的 16px，`<button class="zss-btn">` 用浏览器默认的 13.33px。截图里“← Back to all snapshots”(16px) 和 “Create snapshot manually”(13px) 并排；Datasets 页右上角的 “Snapshots” 按钮巨大，而底部的 “Create dataset” 很小。
- **位置**：[next.css#L117-L123](../../zfs.scheduled.snapshots/web/assets/css/next.css#L117-L123) `.zss-select, .zss-btn, .zss-input` 没有设置 `font`。
- **修改**：
  ```css
  .zss-next button, .zss-next input, .zss-next select, .zss-next textarea { font: inherit; color: inherit; }
  .zss-btn { font-size: var(--zss-fs-base); font-weight: var(--zss-fw-semibold); }
  ```

### S2 · P0 · body 没有基准字号 → 表格正文 16px，比标题还“重”
- **现象**：Overview / Datasets 表格单元格是 16px（浏览器默认值），而面板标题 17px、侧栏 12–13px、表头 12px、徽章 11px。表格成了整页最响的东西，徽章看起来像掉进去的小碎片。
- **位置**：[next.css#L19-L24](../../zfs.scheduled.snapshots/web/assets/css/next.css#L19-L24)。
- **修改**：`body.zss-next { font-size: var(--zss-fs-base) /*13px*/; line-height: 1.5; }`，表格 `td` 显式设为 `--zss-fs-base`，数据列（数字、时间、名称）用等宽 `--zss-fs-sm`。

### S3 · P1 · 字号/字重/控件高度没有体系
- **现象**：`next.css` 里有 16 种字号（10 / 10.5 / 11 / 11.5 / 12 / 12.5 / 13 / 13.5 / 14 / 15 / 17 / 19 / 20 / 21 / 23 / 30），3 种字重（650 / 700 / 800），控件高度有 44 / 38 / 36 / 34 / 26 / 25 / 24 / 22 八种。顶栏的工具按钮是 36px，旁边的表单按钮是 44px；时间线行内按钮是 25px，表格行内按钮又是 34px 或 44px。
- **修改**：在 `.zss-next` 上加一套 token，全部样式改为引用 token（等宽字体栈目前硬编码了 15 次，也一起收成 token）：
  ```css
  .zss-next {
    --zss-font-mono: ui-monospace, "SFMono-Regular", "JetBrains Mono", Consolas, "Liberation Mono", monospace;
    /* type scale */
    --zss-fs-xs: 11px;  /* 徽章、图例、坐标轴，仅限非正文 */
    --zss-fs-sm: 12px;  /* 表头、元信息、等宽数据 */
    --zss-fs-base: 13px;/* 正文、按钮、输入框 */
    --zss-fs-md: 15px;  /* 面板标题 */
    --zss-fs-lg: 20px;  /* 页面 H1 */
    --zss-fs-num: 22px; /* 统计数字 */
    --zss-fw-regular: 400; --zss-fw-medium: 500; --zss-fw-semibold: 600;
    /* control heights */
    --zss-ctl-sm: 26px; /* 行内/表格内 */
    --zss-ctl: 32px;    /* 默认按钮、输入框、下拉框 */
    --zss-ctl-lg: 36px; /* 页面级主操作（可选） */
    /* spacing */
    --zss-s1: 4px; --zss-s2: 8px; --zss-s3: 12px; --zss-s4: 16px; --zss-s5: 20px; --zss-s6: 24px;
    --zss-panel-px: 16px; /* 面板内统一左右内边距 */
  }
  ```
  - 字重只保留 400 / 500 / 600。删除所有 650 / 700 / 800。
  - 面板标题 15px/600，H1 20px/600，统计数字 22px/600 并加 `font-variant-numeric: tabular-nums`。
  - 移动端（≤860px）可把 `--zss-ctl` 提到 40px 方便触控，桌面端不需要 44px。

### S4 · P1 · 面板与背景几乎同色，侧栏又和面板同色 → 整页发灰发闷
- **现象**：亮色下画布 `#f2f2f2`，面板 `#edeaef`（还带一点紫色），侧栏也是 `#edeaef`。面板甚至比背景**更暗**，看上去像凹进去的灰块；输入框是纯白，反而成了最亮的面。暗色下 `#1e1e1e`/`#262626` 还算有差，但侧栏和面板同色，层级同样不清楚。
- **位置**：[next.css#L164-L167](../../zfs.scheduled.snapshots/web/assets/css/next.css#L164-L167)，[next.css#L28-L33](../../zfs.scheduled.snapshots/web/assets/css/next.css#L28-L33)，亮/暗覆盖块 [L508-L592](../../zfs.scheduled.snapshots/web/assets/css/next.css#L508-L592)。
- **修改**：引入插件自有的三层表面 token，由宿主变量派生，并在两个强制主题块里给出确定值：
  | token | 亮色 | 暗色 | 用途 |
  |---|---|---|---|
  | `--zss-canvas` | `#f3f3f3` | `#181818` | 页面底 |
  | `--zss-surface` | `#ffffff` | `#222222` | 面板、弹窗、toast、统计条 |
  | `--zss-rail` | `#ebebeb` | `#1d1d1d` | 侧栏 |
  | `--zss-line` | `#dcdcdc` | `#333333` | 细线 |
  | `--zss-text-muted` | `#666666` | `#a3a3a3` | 次要文字（满足 AA） |
  - 去掉紫调的 `#edeaef` fallback，改用中性灰。
  - 输入框在面板上使用 `--zss-surface` + 1px `--zss-line` 描边，不再是“白洞”。
  - 不加阴影，保持细线风格；层级只靠明度差来表达。

### S5 · P1 · 次要文字对比度不达标
- **现象**：`--alt-text-color #808080` 落在 `#edeaef` 上只有约 3.3:1，全站的标签、说明、表头、图例都在用它；`#b0b0b0` 的树节点计数约 2:1。`impeccable detect` 在 3 个页面报了 15 处 `low-contrast`。暗色主按钮 `#4a8fd0` 配白字约 3.4:1，也不达标。
- **修改**：次要文字统一改用 `--zss-text-muted`（见 S4 的表），禁用态仍可用浅灰，但只能用在不可交互的内容上。暗色主按钮底色改为约 `#3a76bd`（白字约 4.6:1）。

### S6 · P1 · 颜色语义冲突
| 颜色 | 现在同时表示 | 问题 |
|---|---|---|
| 橙 | 警告徽章、回滚按钮、**自动快照**来源标签、**时间线日期圆点**、**活动图的高峰柱**、**存储池**节点 | 用户分不清“橙=该注意”还是“橙=自动” |
| 绿 | 已启用、**手动快照**来源、已保护(hold)、保护环 | 手动来源和保护状态都是绿，信息重叠 |
| 红 | 删除 | 但删除是实心红，每行都有，成了主视觉 |

**修改（语义表）**：
- 来源（auto / plugin manual / external）一律用**中性灰描边标签**，只靠文字区分；最多给 auto 一个很淡的蓝底。来源是元信息，不是状态。
- 绿只表示“已保护/健康”：hold 标签、启用状态、保护率。
- 橙只表示“谨慎”：回滚的文字色、保留量超限（keep gauge 超出时）。
- 红只表示“不可逆”：删除的文字色、确认弹窗里的实心按钮、错误。
- 时间线日期圆点、存储池节点、活动图柱子改用中性色或 `--link-text-color`。

### S7 · P1 · 标题层层叠加，同一句话说三遍
- **现象**：
  - 每个面板都是“全大写等宽 kicker + 标题 + 说明 + 等宽计数”四层。Settings 里 kicker“LANGUAGE & LOCALIZATION”下面紧跟标题“Language & Localization”，Datasets 的“CREATE DATASET”下面紧跟“Create dataset”。`detect` 报了 `repeated-container-text`。
  - Snapshots 页：H1 = 数据集名，统计条第一格又是数据集名，页面说明（一大段 External snapshots…）在面板说明里**原样再出现一次**。
  - Datasets 页：页面说明用的是“新建数据集表单”的说明（`datasets.create.description`），这段话在底部表单里又出现一次。
  - Overview：H1 “Overview”，副标题 “Dataset Status”，表格标题又是 “Dataset Status”。
  - 中文文案里的“总账”“数据集账本”“快照账本”是比喻性的行话，用户读不懂。
- **修改**：
  - 删除所有 `.zss-panel-kicker`（模板中的 kicker div 和相关 CSS [L178-L207](../../zfs.scheduled.snapshots/web/assets/css/next.css#L178-L207)）。面板头只保留：标题（15px/600）+ 可选的一行计数（右对齐，`--zss-fs-sm` muted）。
  - 说明文字只在真正有信息量时出现，并且同一句话全页只出现一次。
  - 中文改为直白名词：“数据集”“快照”“维护日志”。
  - 大写 + 字间距只用于英文表头，中文环境下 `text-transform/letter-spacing` 没有意义，应在 `:lang(zh)` 下去掉。

### S8 · P2 · 侧栏的“Enabled”是假状态
- 侧栏底部的绿点 + “Enabled” 是写死的 `common.enabled`（[shell.php#L200-L202](../../zfs.scheduled.snapshots/web/layout/shell.php#L200-L202)），不反映任何真实状态。运维界面里的假状态灯会削弱信任。
- **修改**：要么接真实数据（例如“4/8 数据集已启用 · 上次运行 11:00”，数据来自 overview API），要么删掉，把版本号放在这里。

---

## 4. 可见 Bug（P0，改视觉之前先修）

| ID | 页面 | 现象 | 根因 / 修改 |
|---|---|---|---|
| B1 | Datasets、Logs | 面板说明里打印出未插值的占位符：`{visible} visible · {enabled} enabled · {total} snapshots 8 visible · …` | `datasets.php` / `logs.php` 的 caption 先用 PHP 输出了原始模板 `zss_t('datasets.inventory.count')` / `zss_t('logs.inventory.count')`，JS 又在后面的 span 里写入插值结果。PHP 侧去掉这段原始模板，只保留 span。 |
| B2 | Datasets、Snapshots | keep 进度条、快照年龄条只有灰色底槽，填充不显示 | JS 输出的是 `.zss-bar-fill.ok / .mid / .high`（[datasets.js#L220-L223](../../zfs.scheduled.snapshots/web/assets/js/datasets.js#L220-L223)，[snapshots.js#L214-L215](../../zfs.scheduled.snapshots/web/assets/js/snapshots.js#L214-L215)），CSS 里根本没有这三个类，`.zss-bar-fill` 也没有背景色。补上：`ok` = 绿，`mid` = 中性/蓝，`high` = 橙。 |
| B3 | Snapshots | 时间线行内的操作按钮一直可见（CSS 本意是 hover 时才显示）；有两个 hold 标签的行会把按钮挤成竖排，撑高整行 | 渲染出来的容器是 `.zss-action-row.zss-risk-actions`（[snapshots.js#L67](../../zfs.scheduled.snapshots/web/assets/js/snapshots.js#L67)），而 CSS 只给 `.zss-event-actions` 写了规则（[next.css#L483-L486](../../zfs.scheduled.snapshots/web/assets/css/next.css#L483-L486)）。见 §5.3 的重构方案，**不要**简单改成 hover 才显示（触屏用户会看不到）。 |
| B4 | Datasets | 1440 宽度下 10 列表格横向溢出，“Last snapshot / Actions” 被裁掉，也看不到滚动条 | 列太多 + 每行两个按钮。见 §5.2 的合并列方案。 |
| B5 | Overview（390px） | `.zss-console-grid` 在手机上仍是两列，空间用量被挤成窄条 | 在 ≤860px 下改为 `grid-template-columns: 1fr`，并把 `.zss-console-cell` 的右边框换成下边框。 |
| B6 | Settings | 宿主主题一行显示成 “Host theme: Host theme: white (light)” | 标签和插值文本（`settings.theme.inherit.current`）都带了 “Host theme:”。去掉其中一个。 |
| B7 | Settings | 面板头的细线是缩进的，内边距叠了两层 | `<section class="zss-panel zss-panel-body">` 把 panel 和 body 写在同一个元素上，header 又有自己的 padding。拆成 `section.zss-panel > header + div.zss-panel-body`。 |
| B8 | Datasets 弹窗 | “取消 / 保存”挤在右列最后一个字段旁边，没有独占一行 | `.zss-modal-footer` 需要 `grid-column: 1 / -1` 或移出 grid；padding 也要和弹窗主体对齐（现在 footer 是 `0 24px 24px`，叠在 card 的 24px 上）。 |
| B9 | Datasets 表单 | “Mount”“Compression” 下拉框比同行其它输入框高（54px 对 44px） | `.zss-field` 是 grid，旁边字段有帮助文字时会把控件拉伸。给 `.zss-form-grid` 加 `align-items: start`，控件固定 `height: var(--zss-ctl)`。 |
| B10 | 全站 | 帮助文字（“Leave empty for default…”“Empty or 0 = unlimited”）是粗体 | `.zss-field` 的 650 字重被 `<small>` 继承。`.zss-field small { font-weight: 400; }` |

---

## 5. 逐页修改方向

### 5.1 外壳（侧栏 + 顶栏）
- **侧栏宽度** 275 → 232px。品牌行：现在的“蓝色切角方块 + Z”很普通，而且用的是蓝色。建议改成 Unraid 风格的单色线性相机/快照图标（复用 `icons.php` 里已有的 `camera`），配 15px/600 的产品名，不要色块。
- **导航项**：13px/500，高 32px，激活态保留左侧 2px 竖线 + 浅底，去掉 650 字重。
- **数据集树**：行高 31 → 28px；计数改为 `--zss-text-muted`（现在是 2:1 的浅灰）。池节点不要用橙色菱形，用 10px 的 `drive` 图标或中性方块；启用 = 绿点，未启用 = 空心灰圈（不只靠颜色区分）。
- **顶栏工具**（主题切换 + 语言下拉）：这两个是低频设置，Settings 页已经有了，在每个页面右上角重复占用了“页面主操作”的位置。建议移到侧栏底部（一个小的主题图标按钮 + 语言缩写），让页面右上角留给真正的主操作（例如“创建快照”）。
- **H1 区**：H1 20px/600；副标题只在有信息量时显示，`--zss-fs-base` muted，最大宽度 72ch（`detect` 报了 `line-length`）。顶栏下边线和下方内容的间距统一为 `--zss-s5`。

### 5.2 Overview
截图问题：两条统计条叠在一起像重复；保护环那一格大片留白，两个图例被拉得上下分离；空间用量每行下面都有一行 7 项的灰色明细，读起来像噪点；表格每行 69px，配 16px 文字和 44px 的“View snapshots”大按钮。

- **统计条合并为一条**：`数据集 8 · 已启用 4 · 快照 70 · 已保护 24 · 快照占用 37.7 GiB · 最近一次 cache/appdata/plex 11:00`。最近一次快照的数据集名 + 时间合成一格，时间用相对时间（“12 分钟前”），title 属性里放绝对时间。
- **保护环**：要么删掉（“已保护 24”已经在统计条里），要么缩小到 96px，放进空间用量面板的左上角当摘要。“Protection window” 这个标题和内容（hold 占比）不符，改为“已保护比例”。图例紧贴环下方，不要 `justify-items` 把它拉散。
- **空间用量**占满宽度：
  - 图例只在面板头放一次（现在面板底部已有一份）。
  - 每行明细默认隐藏，hover/focus 时以 tooltip 或展开行显示；或者只在 bar 右侧显示总量。
  - 0 B 的数据集（cache、disk1）折叠成一行“另有 2 个数据集无快照占用”。
  - 说明段落缩成一句，放进 `(i)` 提示。
- **数据集表**：行高 40px；数据集名本身做成链接（去掉“View snapshots”按钮列，或改成行尾 `→` 文字链接）；Status/Read-only 合并为一个状态列（启用徽章 + 只读小锁图标）；数字列右对齐 + tabular-nums。

### 5.3 Snapshots（最重要的一页）
截图问题：每一行都有实心橙“Rollback”+ 实心红“Delete”，一屏 15 个红块 + 15 个橙块，危险操作成了主视觉；没有 hold 的行显示一个虚线空框“—”，看起来像坏掉的元素；年龄条全空（B2）；日期列“2026-12-03 · 1 days ago”折行；有两个 hold 标签的行布局坍塌（B3）；移动端每条快照下面竖排 3–4 个按钮，整页长达约 17 屏。

- **行结构改为固定列 grid**（桌面）：`时间 56px | 名称 1fr | 来源 auto | 保护 auto | 操作 auto`。
  - 操作区：只露出一个**次要样式**的“保留 / 释放保留”按钮 + 一个 `⋯` 菜单（设为只读、回滚、删除）。菜单里回滚用橙色文字，删除用红色文字，确认弹窗里才出现实心按钮。
  - 如果暂时不做菜单：所有行内按钮统一为 26px 高的**描边/幽灵按钮**，回滚、删除只用彩色文字，不用实心底。按钮区 `flex-wrap: nowrap`，固定宽度右对齐，保证每行的按钮纵向对齐成一列。
  - 无 hold 时**什么都不显示**（[snapshots.js#L21](../../zfs.scheduled.snapshots/web/assets/js/snapshots.js#L21) 去掉虚线 “—” 标签）。多个 hold 标签合并成一个“已保留 ×2”徽章，tooltip 列出标签名。
  - 年龄条：修好 B2 之后，判断它是否真有信息量。建议换成快照的 `used` 大小文本（等宽、右对齐），比一条小进度条更有用。
- **日期列**：132 → 112px；主行“今天 / 昨天 / 12/02”，副行只写“3 天前”，不要再重复完整日期（日期已经在快照名里）；修正英文 “1 days ago” 的单复数（i18n 加 `days_ago_one`）。日期圆点改中性色。
- **页头去重**：H1 = 数据集名，副标题改成面包屑 `cache / appdata`，删掉统计条里重复的数据集名格，把“保留策略 14 · 每日”和“已保护 8”并入页头右侧的小统计。那段 External snapshots 的长说明只在面板里出现一次，或做成 `(i)` 提示。
- **工具栏**：数据集下拉框 + “返回全部快照”是同一个功能（切换范围），保留下拉框即可，删掉返回按钮或改为下拉框里的“全部数据集”选项。“手动创建快照”作为页面唯一的主按钮放到页头右侧。
- **近 30 天活动图**：放到时间线**上方**，作为时间线的概览（高度 64px 即可）；柱子用中性色，有 hold 的日子用绿色小标记（现在已有菱形，保留）；点柱子滚动到对应日期（可选）。
- **移动端**：每条快照两行（第一行时间 + 名称，第二行标签 + `⋯`），不要竖排按钮。

### 5.4 Datasets
截图问题：右上角孤零零一个巨大的 “Snapshots” 按钮；统计条和 Overview 重复；10 列表格溢出；每行两个按钮竖排导致行高约 100px；新建表单永远展开在页面底部，占了半页。

- 删掉孤立的 “Snapshots” 按钮（侧栏已有入口）。页头右侧放 “+ 新建数据集”。
- 删掉统计条（与 Overview 重复），或者只保留一行计数放进面板头。
- **表格合并列**（10 → 6 列）：
  | 数据集 | 计划 | 保留 | 保护 | 快照 | 操作 |
  |---|---|---|---|---|---|
  | 链接名 + 只读锁图标 | 启用徽章 + “每日 03:00” | keep gauge `18/14`（超出时橙色）+ “保留 7 天” | “已保留 8” 或空 | 18 · 最近 12/04 | “编辑” 一个按钮 |
  - 行高 40px，按钮 26px。名称链接直接进快照页，所以不需要单独的 “Snapshots” 按钮。
  - “Protected 0” 的灰色描边徽章显示成空，0 不需要一个徽章。
- **新建数据集**改为右侧抽屉或弹窗（复用 `snapshot-inspector` 的抽屉样式，保证视觉一致），由页头按钮打开。表单内：两列 grid，`align-items: start`（B9），帮助文字常规字重（B10），高级项（atime、大小写敏感、压缩、配额）放进可折叠的“高级选项”。
- **编辑弹窗**：与 `.zss-action-dialog` 合并为同一套弹窗组件（现在两套弹窗的 padding 22/24、标题字号、开关动画都不一样，编辑弹窗没有过渡动画）。复选框行和字段行对齐；footer 独占一行（B8）。

### 5.5 Logs
- 页面说明现在是 “WebUI”（`app.webui`），没有意义。改为“插件运行与操作记录”之类，或者直接不显示。
- 单独一个面板只放一行状态，太重。把状态并入日志面板头（文件路径 + 状态点），等宽 12px。
- 级别列：ERROR 用红色文字徽章，INFO 用中性，不要只靠文字。
- “清空日志” 是破坏性操作，改为次要按钮 + 红色文字，靠确认弹窗把关，不要用实心红。
- 日志消息行允许换行（`white-space: pre-wrap`），超长时等宽显示，避免横向滚动。

### 5.6 Settings
- 页面说明是开发占位文案（“This is the first minimal settings page. Dark mode, auto theme, and more plugin-level settings can be added next.”），必须替换或删除。
- 顶部的环境信息条（浏览器语言 / 生效主题 / 宿主主题）和下方两个面板里的信息完全重复，删掉信息条。
- 两个只有一个下拉框的面板 → 合并为**一个**单列设置列表：每行左边是“标签 + 一行说明”，右边是控件（经典设置页布局），最大宽度 720px。
- 修正 B6、B7。

---

## 6. 组件规范速查（实现时照抄）

| 组件 | 规范 |
|---|---|
| 按钮 | 高 `--zss-ctl`(32) / 行内 `--zss-ctl-sm`(26)；内边距 0 12px / 0 8px；13px/600；圆角 3px；`font: inherit`。主按钮：蓝底白字；次要：`--zss-surface` 底 + `--zss-line` 描边；危险/谨慎：次要样式 + 红/橙文字；实心红只出现在确认弹窗里。 |
| 输入框/下拉 | 高 32；内边距 0 10px；底色 `--zss-surface`；描边 `--zss-line`，hover 时加深，focus 时 2px 蓝色 outline（保留现有的 focus-visible 规则）。 |
| 面板 | `--zss-surface` 底 + 1px `--zss-line`；圆角 0–2px（保持现有的工业感）；头部 `12px var(--zss-panel-px)`，标题 15px/600，右侧计数 12px muted；主体 `16px var(--zss-panel-px)`；表格的左右内边距与面板头对齐（现在表格 20px、头 20px、footer 24px、modal 24px、console 24px，各不相同）。 |
| 表格 | 行高 40；表头 12px/500 muted，英文可大写，中文不加字距；单元格 13px；数字右对齐 + tabular-nums；hover 行底色；不要在单元格里放 44px 按钮。 |
| 徽章 | 高 20；11px/500；圆角 3px；浅色底 + 深色字；同一行最多 2 个。 |
| 统计条 | 标签 12px muted，数字 22px/600 tabular-nums，格子内边距 12px 16px；一页最多一条。 |
| 时间线行 | 高 40；见 §5.3 的列定义。 |
| 弹窗/抽屉 | 一套组件：宽 560（表单 720）；内边距 20；头部标题 16px/600 + 关闭图标按钮（28px，用 SVG ×，不要 22px 的字符 ×）；footer 独占一行右对齐，上方 1px 细线。 |
| 动效 | 现有的入场 stagger（500ms）在运维工具里略长，建议 240ms、位移 6px；条形图生长 800ms → 400ms。保留 reduced-motion 分支。 |

---

## 7. 注意事项 / 需要取舍的地方

1. **宿主调色板**：审查时本地没有 Unraid 的 `/webGui/styles/default-color-palette.css` 和 `themes/*.css`，截图用的是 `next.css` 的 fallback 值。真实 Unraid（white / black / gray / azure）下 `--mild-background-color` 等变量的值可能不同。S4 的做法是插件自己定义 `--zss-canvas / --zss-surface / --zss-rail`，**auto 模式**下由宿主变量派生，强制亮/暗时用确定值。Neon 实现后需要在真实 Unraid 的 white 和 black 两个主题下各截一次图确认。
2. **静态测试**：`tests/webui_static_test.php`（约 2950 行）很可能断言了具体的 class 名、kicker、`zss-action-row` 等结构。删 kicker、改行结构时需要同步改测试，不要为了让测试通过而保留视觉上的冗余。
3. **`⋯` 菜单 vs 描边按钮**：§5.3 给了两个档位。推荐 `⋯` 菜单（视觉收益最大）；如果想控制改动量，先做描边按钮版，也能解决“红橙墙”的问题。
4. **新建数据集改抽屉**会改变交互位置，属于产品决策；如果不想动交互，至少把表单折叠起来，默认收起。

---

## 8. 实施顺序与验收

**建议顺序**（每一步都可以单独提交）：

1. 修 §4 的 B1–B10（纯 bug，不涉及设计取舍）。
2. 地基：S1 字体继承 + S2 基准字号 + S3 token + S4 表面 + S5 对比度。只改 `next.css`，不动模板，改完全站就会明显变顺。
3. 语义与去重：S6 颜色语义、S7 删 kicker 和重复文案（涉及模板、i18n、JS 渲染）。
4. 逐页：Snapshots → Overview → Datasets → Settings → Logs → 外壳。
5. 移动端（≤860px）补齐：console grid 单列、时间线两行布局、表格横向滚动有可见提示。

**用脚手架复现截图**（同一台机器上）：
```bash
cd ZFS-Scheduled-Snapshots-Unraid
H=docs/reviews/2026-12-04-webui-visual-audit/harness
PATH=$PWD/$H/bin:$PATH php -S 127.0.0.1:8765 -t zfs.scheduled.snapshots &   # 假 zfs：2 个池、8 个数据集、70 个快照
ZSS_CHROME=~/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell \
  python3 $H/capture.py        # 输出到 docs/reviews/2026-12-04-webui-visual-audit/after/
# 用完记得停掉 php -S
```
页面地址：`http://127.0.0.1:8765/web/index.php` 等。日志页需要 `/var/log/zfs-scheduled-snapshots.log`，本地不存在时会显示“缺失”状态，这是正常的。

**验收清单**：
- [ ] 同一屏内按钮字号一致；`next.css` 中不再有 token 之外的 font-size / font-weight / 控件高度。
- [ ] 1440 下 Datasets 表格不溢出；Snapshots 每行高度一致、按钮纵向对齐。
- [ ] Snapshots 一屏内没有实心红/橙按钮。
- [ ] 面板与画布在亮/暗两种主题下都能一眼区分。
- [ ] 不再出现任何未插值的 `{…}` 占位符，没有重复出现的标题或说明。
- [ ] `impeccable detect` 页面扫描：`low-contrast`、`undersized-ui-text`、`repeated-container-text` 清零（基线：Overview 13 / Snapshots 31 / Datasets 13 条）。
- [ ] 390px 下 Overview、Snapshots 没有横向挤压，快照列表长度明显缩短。
- [ ] 真实 Unraid 的 white 和 black 主题下各截一次图确认（见 §7.1）。

---

## 附：评分快照（Nielsen 10 项，0–4）

| # | 维度 | 分 | 主要问题 |
|---|---|---|---|
| 1 | 系统状态可见 | 2 | 侧栏的假“Enabled”；状态散落在多条统计条里 |
| 2 | 贴合真实世界 | 2 | “总账/账本”等行话；“Protection window” 名不副实 |
| 3 | 用户控制 | 3 | 有确认弹窗，但危险按钮常驻每一行 |
| 4 | 一致性 | 1 | 字号、控件高度、两套弹窗、颜色语义都不一致 |
| 5 | 防错 | 2 | 删除/回滚是全页最显眼的元素 |
| 6 | 识别优于回忆 | 3 | 树 + 面包屑做得不错 |
| 7 | 灵活高效 | 2 | 没有筛选（按来源/hold 状态），列表很长 |
| 8 | 美观简约 | 1 | 重复标题、红橙墙、明细噪点 |
| 9 | 错误恢复 | 3 | 有 stale banner 和 toast |
| 10 | 帮助文档 | 2 | 说明文字长而重复，缺少就近的 `(i)` 提示 |
| | **合计** | **21/40** | 可用但需要明显改进 |

做得好的地方，保留：Dynamix 主题继承 + 强制亮/暗的防闪烁处理；左侧数据集树 + 计数的信息架构；等宽数据 + 细线分隔的工业风基调；完整的 reduced-motion 分支和 focus-visible；快照检查器抽屉的结构。
