---
name: edu-math
description: "Select and integrate @cleverfengliang/math@0.2.0 interactive primary/junior/senior-high math Web Components (fraction bars, grid rotation/translation, block three-views, law of large numbers & sampling bias, Simpson's paradox, function parameter/tangent/extrema). Published on npm; source in packages/math."
---

# `@cleverfengliang/math` — 初中/高中数学交互组件选件与接入指南

> **当前状态**：`@cleverfengliang/math@0.2.0` 已发布至 npmjs.org（源码位于 `packages/math`），6 件组件，与 `@cleverfengliang/it` 完全隔离。积木三视图为内嵌 3D，`three` 为可选 peer，其余 5 件纯 2D。

## 1. 何时使用 / 何时不用

- **适用**：需要**确定性可复算内核 + 教学反例演示**的小学/初中/高中数学互动场景（如分数等值与分数单位、方格旋转平移与面积守恒、积木三视图、大数定律 vs 小样本/偏置抽样、辛普森悖论权重倒挂、二次/正弦函数参数与解析导数切线）。
- **避免使用**：
  - 需要自由几何尺规作图或全能代数绘图工作台时，使用 GeoGebra 等工具；
  - 需要任意符号计算（CAS）或任意表达式求导时，不得强行使用受限函数模型；
  - 无匹配组件时不得虚构自定义标签名。

## 2. 包边界与子路径

- **包名**：`@cleverfengliang/math@0.2.0`（源码位于 `packages/math`）

```sh
pnpm add @cleverfengliang/math@0.2.0
```
- **运行依赖**：`lit@^3.3.1`、`zod@^4.6.7`；积木三视图需可选 peer `three@0.180.0` 与 WebGL2，其余组件零 Three.js。
- **契约与校验**：从 `@cleverfengliang/math/contracts` 导入 `schemas`、`validateMathInput` 与 `MathComponentInput`；内核从 `@cleverfengliang/math/kernels` 导入。
- **统一输入信封**：`{ version: 1, id, kind, config: { mode?: "interactive" | "demo" }, data, state? }`。

## 3. 组件目录与反例触发索引

| 标签 | 子路径 | 适用学段 | 核心用途与必测反例 |
|---|---|---|---|
| `edu-math-sampling` | `@cleverfengliang/math/sampling` | 初中概率统计 / 高中必修统计 | 固定种子模拟大数定律；对比**均匀抽样收敛**与**偏置抽样持续偏离**、前 5 次小样本波动反例 |
| `edu-math-simpson` | `@cleverfengliang/math/simpson` | 高中统计案例 / 概率决策 | 两组 A/B 成功率与权重对比，自动检测并解释**分组均胜出但合并后反转**的辛普森悖论 |
| `edu-math-function` | `@cleverfengliang/math/function` | 初中二次函数 / 高中导数与三角函数 | `quadratic` 与 `sine` 参数联动、解析导数切线斜率、区间采样极值与驻点展示 |
| `edu-math-fraction` | `@cleverfengliang/math/fraction` | 小学 3–6 分数 | 两个相同整体比较等分与等值分数，反例为**分母越大单个分数单位越小**（1/3 > 1/4）、1/2 与 2/4 对齐 |
| `edu-math-transform` | `@cleverfengliang/math/transform` | 小学 5–6 图形运动 | 12×12 方格先绕格点旋转（90/180/270 度）再整数平移，追踪对应顶点，反例为**同图同角不同中心像不同**、面积守恒 |
| `edu-math-blocks` | `@cleverfengliang/math/blocks` | 小学高段至初中观察物体 | 4×4×4 搭积木与正/侧/俯三视图（内嵌 3D），反例为**相同正视图可对应不同深度搭法** |

## 4. 主题、投影与离线打包

- **主题与课堂模式**：支持默认深色科技蓝绿、`theme="light"`、`theme="projector"` 高对比投影，以及 `data-classroom` 投影大字号与 44px 按钮；遵守 `prefers-reduced-motion`。
- **离线单文件交付**：参考 [examples/math-lessons.html](../../../examples/math-lessons.html) 与 [examples/math-lessons.ts](../../../examples/math-lessons.ts)，可通过 `pnpm build:math-demos` 生成断网双击可运行的 `dist/demos/math-lessons.html`。

## 机器可读清单与错误自修正（AI 集成必读）

- **直接读取清单**：使用 `packages/math/manifest.json` 获取全部组件的 `tag`、严格 JSON `schema` 与已校验的最小可用 `example`，优先基于 `example` 修改参数而非手写字段。
- **结构化报错与自检**：校验失败时，组件会在 Shadow DOM 顶部渲染可见错误卡 `[role="alert"][data-edu-error]`，同时派发 `edu:error`（含 `code / path / message / expected / received / hint`）并输出 `console.warn`。集成后若发现该节点或警告，按 `hint` 修正后重试。
- **零配置主题**：仅支持 `theme="dark" | "light" | "projector"` 三档枚举，默认即可直接嵌入课件；不要在宿主侧覆写内部样式。
- **扩展规范**：新增组件须遵循 `docs/component-standard.md` 并通过 `tests/standard.mjs` 自动检查。

## 3D 范围

- `edu-math-blocks` 为内嵌 3D 舞台（积木空间关系承载知识），需可选 peer `three@0.180.0` 与 WebGL2，无 WebGL 时投影读数仍可用。
- 其余 5 件（sampling/simpson/function/fraction/transform）为**纯 2D**，零 Three.js。统计模拟、悖论权重、函数切线、分数与方格变换经评估为平面呈现即可承载知识（判据见项目 `docs/3d-necessity.md`）。
