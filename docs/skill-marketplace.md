# EduKit 学科交互组件 Skill 套件 · 技能说明

> 面向技能市场上传的使用说明。上传包为单一 `release/skills/edukit.zip`：入口 `SKILL.md`（学科路由、统一契约、53 个标签速查）加 `references/` 下七份学科详细文档；仓库内仍保留分学科 `edu-*` Skill 作为生成来源。

## 这是什么

EduKit 是一套面向中小学（K-12）的**高保真 2D / 3D 交互教学 Web Components**，以及让宿主 AI 能够正确**选件、安装、接线、换肤与交付**的说明型 Skill。组件覆盖信息科技、数学、物理、通用技术与化学五大学科，强调“可复算的专业内核 + 破除前概念误区的反例演示 + 生活化 3D 器材”，而不是把 2D 图表简单搬进三维坐标系。

Skill 本身不执行代码、不生成整课课件。它向宿主 AI 说明：每个组件的标签、子路径、适用学段与教材触发场景、依赖条件、统一输入契约、反例关键词与拒选边界。实际的依赖安装、组件注册、页面状态维护、事件处理与资源卸载由宿主完成。

## 适合谁

- **宿主 AI / Agent 开发者**：让 AI 依据教材主题自动挑选合适组件并正确接入课件或实验页面。
- **教师与教研**：快速找到对应教学难点的交互实验（混叠失真、短路跳过、断链丢节点、电解水 2:1、质量守恒、过滤“一贴二低三靠”等）。
- **前端开发者**：在原生页面、Vue、React 等任意 Web 宿主中嵌入 Lit Web Components。

## 包含的学科与组件规模

| 参考文件 | 学科 | 组件数 | 发布状态 | 3D 范围 |
|---|---|---|---|---|
| `references/it.md` | 信息科技 | 28 | npm 已发布 `@cleverfengliang/it@0.2.0` | 仅 `edu-sorter` 智能分拣 |
| `references/math.md` | 小学/初中/高中数学 | 6 | npm `0.2.0` 已发布 | 仅 `edu-math-blocks` 含 3D |
| `references/physics.md` | 初中/高中物理 | 5 | npm `0.2.0` 已发布 | 运动学/电路/透镜 3 件含 3D |
| `references/tech.md` | 高中通用技术 | 2 | npm `0.1.0` 已发布 | 仅 `edu-tech-structure` |
| `references/chemistry.md` | 初中化学 | 8 | npm `0.1.1` 已发布 | 8 件均为 3D 实验台 |
| `references/science.md` | 小学科学 | 2 | npm `0.1.0` 已发布 | 纯 2D |
| `references/geography.md` | 初中地理 | 2 | npm `0.1.0` 已发布 | 2 件均含 3D |

> 七学科包均已发布至 npmjs.org（`@cleverfengliang/<学科>`），源码位于仓库 `packages/<学科>`，可直接 `pnpm add` 安装。

## 核心能力

- **高保真 3D 器材**：程序化 PBR 材质、真实环境反射、玻璃与金属质感；化学实验台可拖动器材调参、拖拽背景旋转、滚轮缩放。
- **确定性可复算内核**：每个组件背后是纯函数内核，参数与现象同帧联动，支持单步、回退与可序列化快照。
- **反例驱动教学**：内置高频误区反例（遮住半个透镜仍成完整但亮度减半的像、缩短非关键工序总工期不变、酸过量酚酞无色但≠中性、过滤不除已溶解食盐等）。
- **统一输入契约**：`{ version:1, id, kind, config, data, state? }`，严格 JSON Schema + TS 类型；交互/演示双模式，3D 分拣额外支持漫游。
- **AI 错误自修正**：非法输入渲染可见错误卡并派发结构化 `edu:error`（含 `expected / received / hint`），AI 可据此自动修正重试。
- **三主题与投影适配**：深色科技风 / 亮色课堂 / 高对比投影，`data-classroom` 大字号与 44px 按钮，遵守 `prefers-reduced-motion`。
- **离线交付**：可打包为断网双击可运行的单文件 HTML，适合教室电脑。

## 宿主 AI 如何使用

1. **加载 Skill**：加载 `edukit`，从入口 `SKILL.md` 读取学科路由与 53 个标签速查；需要教材触发、反例关键词与完整接入示例时，再加载对应 `references/<学科>.md`。
2. **选件**：依据教学主题/反例关键词匹配组件；无匹配时拒选，不得虚构标签名。
3. **读取清单**：从包内 `manifest.json` 获取 `tag / schema / example`（化学为数组格式 `kind/controls`），优先基于示例改参。
4. **安装与注册**：`pnpm add @cleverfengliang/<学科>`，3D 组件另装 `three@0.180.0`；调用对应 `register*()`。
5. **接线**：创建标签、赋 `input`、监听 `edu:intent / edu:change / edu:error`，按需受控回写。
6. **卸载**：调用 `dispose()` 并移除 DOM，释放监听与 WebGL 资源。

## 运行要求

- 现代浏览器；3D 组件需 **WebGL2**。
- 运行依赖 `lit@^3.3.1`、`zod@^4.6.7`（化学包仅 `lit`）。
- 3D 组件可选 peer `three@0.180.0`；纯 2D 用法依赖树不含 Three.js。
- 开发/打包参考 Node.js 24 + pnpm 11。

## 安全与边界

- 组件默认本地处理，不收集个人数据，不发起隐式公网请求。
- 表达式/分支/循环/流程图/问答使用受限模型，不执行任意用户脚本。
- 化学燃烧实验使用红磷或虚拟低燃点样品，不呈现真实白磷、不模拟危险药剂取用。
- 3D 分拣为教学运动学示意，非厂商设备复刻，不用于实际控制。
- 教材章节映射部分印次与节号未核验，实施前须按实际教材复核。

## 链接

- 3D 组件画廊：https://fefl-ai.github.io/edu-components/
- 文档中心：https://fefl-ai.github.io/edu-components/docs/
- 仓库与 Skill 源码：`.agents/skills/edu-*/SKILL.md`
- npm（信息科技）：https://www.npmjs.com/package/@cleverfengliang/it
