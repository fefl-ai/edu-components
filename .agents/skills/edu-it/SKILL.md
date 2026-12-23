---
name: edu-it
description: "Select, install, and integrate @cleverfengliang/it@0.2.0 interactive K-12 Information Technology educational Web Components (reversible algorithm tracing, encoding/binary linkage, data analysis, network routing, IoT control, digital security, and 3D sorter). Use when building or explaining Chinese primary/junior/senior-high IT curriculum topics with interactive widgets."
---

# `@cleverfengliang/it` — 中小学信息学科交互组件选件与接入指南

> **当前已发布基线**：`@cleverfengliang/it@0.2.0`（registry: `https://registry.npmjs.org/`）。
> **待发布对齐说明**：`0.2.0` 视觉令牌、暗色科技风默认主题、投影高对比与过程动效正在准备发布中（见 `REL02`）；在 `0.2.0` 正式发布前，安装命令请继续锁定 `@cleverfengliang/it@0.2.0`，下文标注 `(0.2.0 随包生效)` 的能力需待 `0.2.0` 发布后启用。

## 1. 何时使用 / 何时不用

- **适用**：需要可逆步进追踪、参数与现象同帧联动、反例演示（如混叠失真、短路跳过、断链丢节点、双比特漏检、无滞回抖动、偏置采样偏移）的中小学信息学科教学与实验宿主页面。
- **避免使用**：
  - 仅需静态展示代码片段时，使用宿主原生代码块，不要强行挂载执行追踪组件。
  - 需要任意用户 Python 脚本执行时，不要选用受限求值/轨迹消费组件（`edu-expression` / `edu-branch` / `edu-loop` / `edu-sequence` / `edu-flowchart`）。
  - 无匹配组件时不得虚构自定义标签名。

## 2. 安装与依赖边界

- **包名与精确版本**：`@cleverfengliang/it@0.2.0`（`0.2.0` 发布前请勿写入未发布版本号）
- **运行依赖**：`lit@^3.3.1`、`zod@^4.6.7`
- **可选 Peer 依赖**：`three@0.180.0`（**仅**使用 3D 智能分拣 `edu-sorter` 时需要显式安装；所有 2D 组件依赖树不含 `three`）

```sh
# 2D 组件（不会安装 Three.js）
pnpm add @cleverfengliang/it@0.2.0

# 需要 3D 智能分拣组件 edu-sorter 时
pnpm add @cleverfengliang/it@0.2.0 three@0.180.0
```

- **契约与 Schema**：从 `@cleverfengliang/it/contracts` 导入 `schemas`、`validateInput` 与类型；包内 `schemas/*.json` 提供 28 份 JSON Schema。
- **统一输入信封**：`{ version: 1, id, kind, config, data, state? }`，其中 `config.mode` 支持 `"interactive" | "demo"`（`edu-sorter` 额外支持 `"roam"`）。
  - 交互状态变更向外派发 `edu:intent`（宿主受控回写）或 `edu:change`（非受控提交）；
  - 非法输入发送结构化 `edu:error` 并保留上一有效状态；
  - 卸载前调用组件 `dispose()` 并移除 DOM，以释放监听与 WebGL 资源（`edu-sorter` 最多同时运行 2 个并发 WebGL 实例）。

## 3. 主题、投影与无障碍适配 `(0.2.0 随包生效)`

- **三套内置主题**（通过组件 `theme` 属性切换）：
  - 默认：深色科技蓝绿主题（适合暗背景互动实验室与展示页）；
  - `theme="light"`：亮色课堂/文档主题；
  - `theme="projector"`：高对比投影主题（黑框白底、17px 基础字号，适合教室投影仪）。
- **课堂投影模式**（`data-classroom` 属性）：在组件宿主元素添加 `data-classroom` 后，按钮最小高度提升至 `44px`，状态栏、图例与数值文字自动放大（`clamp(16px, 1.35vw, 22px)`）。
- **CSS 变量覆写**：支持通过 `--edu-text`、`--edu-surface`、`--edu-surface-alt`、`--edu-border`、`--edu-accent`、`--edu-compare`、`--edu-swap`、`--edu-done`、`--edu-range` 等 `--edu-*` 令牌自定义换肤。
- **3D 主题刷新**：切换外部 CSS 变量或 `theme` 后，对 `edu-sorter` 调用 `el.refreshTheme?.()` 同步刷新 3D 材质槽。
- **减少动效**：所有组件内置 `@media (prefers-reduced-motion: reduce)` 降级规则，自动关闭过渡与关键帧动画。

## 4. 组件目录与教材触发索引

> 教材来源标注已对齐项目 `lesson.ts` 与 `docs/textbooks/README.md` 核验结果。

### 4.1 通用基础件与信号/程序/3D（首批基线）

| 标签 | 子路径 | 教材来源与适用学段 | 核心用途 |
|---|---|---|---|
| `edu-signal` | `@cleverfengliang/it` | 粤教必修1 1.2 · 小学4 / 初中7 / 高中 | 采样率、量化位数、混叠折叠与周期重建（正弦/三角/方波） |
| `edu-waveform` | `@cleverfengliang/it/waveform` | 课标通用基础件 · 小学4–8 / 高中 | 独立单通道等间隔采样波形观察与游标步进 |
| `edu-parameter` | `@cleverfengliang/it/controls` | 课标通用基础件 · 全学段 | 独立受控参数滑块/步进控制 |
| `edu-playback` | `@cleverfengliang/it/controls` | 课标通用基础件 · 全学段 | 独立时间轴播放/暂停/步进/重播栏 |
| `edu-expression` | `@cleverfengliang/it` | 粤教必修1 4.1 · 小学5 / 初中8 / 高中 | 受限表达式树、求值顺序、类型错误与中间快照 |
| `edu-branch` | `@cleverfengliang/it` | 粤教必修1 4.3 · 小学5 / 初中8 / 高中 | 单/多分支、阈值等号边界与 `and/or` 短路跳过 |
| `edu-loop` | `@cleverfengliang/it` | 粤教必修1 4.4 · 初中8 / 高中 | `for` 嵌套、`break/continue` 作用域、`while` 步数上限 |
| `edu-sorter` | `@cleverfengliang/it/sorter` | 粤教必修1 6.2 · 小学6 / 初中8 / 高中 | **3D** 机构运动学示意（需 `three@0.180.0`），光电延迟与漏抓演示 |

### 4.2 数据与机器学习族（阶段一）

| 标签 | 子路径 | 教材来源与适用学段 | 核心用途 |
|---|---|---|---|
| `edu-scatter` | `@cleverfengliang/it/scatter` | 全学段通用原子件 | 独立可刷选散点（键盘步进、`Esc` 取消恢复） |
| `edu-record-table` | `@cleverfengliang/it/record-table` | 全学段通用原子件 | 独立稳定 ID 记录表（与散点双向定位） |
| `edu-linked-analysis` | `@cleverfengliang/it/linked-analysis` | 粤教必修1 5.4 · 小学4 / 初中7 / 高中 | 分类筛选、矩形刷选、线性/对数尺度切换与聚合回查 |
| `edu-clustering` | `@cleverfengliang/it/clustering` | 粤教必修1 5.3 · 初中9 / 高中选修4 | 确定性 K-Means 质心迭代、空簇处理与可回退编辑 |
| `edu-association` | `@cleverfengliang/it/association` | 高中选修3 · 高中 | 购物篮共现、支持度/置信度分母追溯（相关≠因果） |
| `edu-knn` | `@cleverfengliang/it/knn` | 粤教必修1 5.3 · 小学6 / 初中9 / 高中 | K 近邻分类边界、平票规则与训练集偏见实验 |
| `edu-cleaning` | `@cleverfengliang/it/cleaning` | 粤教必修1 5.2 · 初中7 / 高中 | 缺失填充、去重来源 ID 溯源、前导零对照与脱敏导出 |
| `edu-stream-sampling` | `@cleverfengliang/it/stream` | 粤教必修1 5.1 · 高中 | 数据流窗口积压、均匀 vs 偏置采样分布偏移 |

### 4.3 程序执行与媒体编码族（阶段二）

| 标签 | 子路径 | 教材来源与适用学段 | 核心用途 |
|---|---|---|---|
| `edu-pathfinding` | `@cleverfengliang/it/pathfinding` | 粤教必修1 3.1 · 小学5 / 初中8 / 高中 | 图建模、边权编辑、松弛步骤与 Dijkstra 最短路回溯 |
| `edu-sequence` | `@cleverfengliang/it/sequence` | 粤教必修1 4.2 · 小学5 / 初中8 / 高中 | 顺序执行、输入消费、字符串拼接 vs 数值相加、行回退 |
| `edu-flowchart` | `@cleverfengliang/it/flowchart` | 粤教必修1 3.2 · 小学5 / 初中8 / 高中 | 流程图连接、缺失分支定位、逐步执行与循环上限保护 |
| `edu-encoding` | `@cleverfengliang/it/encoding` | 初中7 数据与编码 · 小学4 / 初中7 / 高中 | UTF-8 变长字节边界、1-bit 点阵与彩色位图字节检查 |
| `edu-binary` | `@cleverfengliang/it/binary` | 小学4 / 初中7 · 全学段 | 8421 位权、十/二/十六进制同步、奇偶校验与双位漏检反例 |

### 4.4 算法与数据结构族（阶段三）

| 标签 | 子路径 | 教材来源与适用学段 | 核心用途 |
|---|---|---|---|
| `edu-sort-search` | `@cleverfengliang/it/sort-search` | 高中选修1 第3章 · 小学5 / 初中8 / 高中 | 冒泡/选择/插入排序与顺序/二分查找比较次数对照 |
| `edu-structures` | `@cleverfengliang/it/structures` | 高中选修1 · 高中 | 栈/队列边界、链表断链反例与二叉树四序遍历 |

### 4.5 网络、控制、安全、推理与硬件族（阶段四）

| 标签 | 子路径 | 教材来源与适用学段 | 核心用途 |
|---|---|---|---|
| `edu-network` | `@cleverfengliang/it/network` | 高中必修2 第3章 · 小学 / 初中 / 高中 | DNS 分级解析、子网判断、MTU 分包、路由转发与 TTL 丢包 |
| `edu-control-loop` | `@cleverfengliang/it/control-loop` | 小学5–6 / 初中8 | 开环 vs 闭环控制、传感器采样、滞回阈值抑制抖动 |
| `edu-security` | `@cleverfengliang/it/security` | 高中必修2 第3章 · 小学 / 初中 / 高中 | 密码强度估算、凯撒/对称/非对称加密、摘要雪崩与验签 |
| `edu-qa-rules` | `@cleverfengliang/it/qa-rules` | 粤教必修1 6.1 · 小学6 / 初中9 / 高中 | 规则匹配追踪、证据高亮、反例失效与明确拒答 |
| `edu-logic-cpu` | `@cleverfengliang/it/logic-cpu` | 高中必修2 第2章 · 小学6 / 初中8 / 高中 | 与/或/非/异或门、半加器进位与取指-译码-执行周期 |

## 5. 教师高频提示词与反例触发对照

### 5.1 多教材常见表述别名索引（跨版本选件线索）

不同省份教材（粤教/人教/教科/浙教/苏科等）章节命名不同，遇到以下课程/单元表述时按对应组件族触发（具体章节号对照见 `docs/textbooks/README.md`，未逐节核对的版本已标 `[待核验]`）：

- **《数据与编码》/《数据的采集与编码》** → `edu-signal`、`edu-encoding`、`edu-binary`
- **《身边的算法》/《算法与程序实现》** → `edu-pathfinding`、`edu-flowchart`、`edu-expression`、`edu-sequence`、`edu-branch`、`edu-loop`
- **《数据组织与呈现》/《数据处理与应用》** → `edu-linked-analysis`、`edu-cleaning`、`edu-stream-sampling`、`edu-association`
- **《过程与控制》/《物联网实践与探索》** → `edu-control-loop`、`edu-sorter`
- **《信息系统与社会》/《互联网》** → `edu-logic-cpu`、`edu-network`、`edu-security`
- **《数据与数据结构》** → `edu-sort-search`、`edu-structures`

### 5.2 高频教学难点与反例触发对照

当教师提问包含以下教学难点或反例关键词时，优先选用对应组件：

- **声音欠采样 / 混叠失真 / 基频折叠** → `edu-signal`（设低采样率如 `rate: 10, hz: 8` 触发基频折叠反例）
- **表达式优先级 / 除零短路跳过** → `edu-expression` / `edu-branch`（展示 `and`/`or` 短路不求值右分支）
- **`while` 死循环 / 嵌套循环作用域** → `edu-loop`（迭代上限保护与单步回退）
- **分拣光电延迟 / 漏抓** → `edu-sorter`（调大延迟参数触发 3D 机械臂漏抓反例）
- **偏置采样 / 幸存者偏差** → `edu-stream-sampling`（对比均匀与偏置采样分布）
- **链表先改前驱导致断链丢节点** → `edu-structures`（单步回退定位断链瞬间）
- **奇偶校验翻转 2 位漏检** → `edu-binary`（翻转 1 位报错、翻转 2 位漏检反例）
- **TTL 归零丢包 / MTU 分片** → `edu-network`（多跳路由器递减 TTL 至 0 丢包）
- **临界温度/湿度频繁抖动** → `edu-control-loop`（对比无滞回抖动与开启滞回抑制）
- **仅用公钥无法解开公钥密文 / 摘要雪崩** → `edu-security`
- **人工智能规则拒答与反例失效** → `edu-qa-rules`

## 6. 宿主最小接入示例

```ts
import { registerBinary } from "@cleverfengliang/it/binary";
import { validateInput } from "@cleverfengliang/it/contracts";

registerBinary();

const payload = {
  version: 1 as const,
  id: "demo-binary",
  kind: "edu-binary" as const,
  config: { mode: "interactive" as const },
  data: { bits: [0, 1, 0, 0, 0, 0, 0, 1] },
};

const err = validateInput(payload, "edu-binary");
if (err) throw new Error(`${err.path}: ${err.message}`);

const el = document.createElement("edu-binary") as HTMLElement & {
  input: unknown;
  dispose?: () => void;
};
// 课堂投影可启用高对比主题与大字号（0.2.0 随包生效）
// el.setAttribute("theme", "projector");
// el.toggleAttribute("data-classroom", true);
el.input = payload;
el.addEventListener("edu:intent", (e: Event) => {
  const detail = (e as CustomEvent).detail;
  // 按需回写 el.input 或记录教学状态
  console.log(detail);
});
el.addEventListener("edu:error", (e: Event) => {
  console.warn((e as CustomEvent).detail);
});
document.body.append(el);
```

> **无网/无 Node 教室交付**：如需让教师直接在教室电脑双击 `file://` 打开单文件 HTML，可参考 `docs/integration.md` 中的 `build-offline.mjs`（Vite `iife` + `inlineDynamicImports` 内联方案）与 `examples/offline-starter.*` 模板打包。

## 7. 验证与已知限制

- 已通过 `37` 项内核/契约测试、Edge 浏览器 26 入口全链路回归、`pnpm pack:it` 与干净临时宿主 `pnpm test:host` 安装验证。
- `QA02`（物理触控屏多点手势与核显长时性能压测）已按发布决策豁免，当前发布基线为常规桌面浏览器。

## 机器可读清单与错误自修正（AI 集成必读）

- **直接读取清单**：使用 `packages/it/manifest.json`（已随包导出为 `@cleverfengliang/it/manifest.json`） 获取全部组件的 `tag`、严格 JSON `schema` 与已校验的最小可用 `example`，优先基于 `example` 修改参数而非手写字段。
- **结构化报错与自检**：校验失败时，组件会在 Shadow DOM 顶部渲染可见错误卡 `[role="alert"][data-edu-error]`，同时派发 `edu:error`（含 `code / path / message / expected / received / hint`）并输出 `console.warn`。集成后若发现该节点或警告，按 `hint` 修正后重试。
- **零配置主题**：仅支持 `theme="dark" | "light" | "projector"` 三档枚举，默认即可直接嵌入课件；不要在宿主侧覆写内部样式。
- **扩展规范**：新增组件须遵循 `docs/component-standard.md` 并通过 `tests/standard.mjs` 自动检查。

## 3D 范围（2026-12-23 必要性评估后）

- 信息科技包仅 `edu-sorter` 提供 3D（机构运动学必须空间核验）。其余 24 件经评估为平面知识，3D 舞台已移除，仅 2D 交互/演示。
- 子路径 `@cleverfengliang/it/scenes-3d` 保留但 deprecated：`mountIt3DStage` 返回 null、`IT_3D_TAGS` 为空；`normalizeIt3DSnapshot/normalizeIt3DRecords` 仍可用于跨端快照归一。0.3.0 发布说明将标注该语义变化。
- 物理包 `edu-phy-optics/edu-phy-circuit/edu-phy-kinematics` 与通用技术包 `edu-tech-structure` 保留组件内置 3D（生活化器材/空间关系承载知识）；判据见项目 docs/3d-necessity.md。
- 纯 2D 宿主依赖树不含 three；仅 sorter 与上述保留件需要 `three@0.180.0`。
