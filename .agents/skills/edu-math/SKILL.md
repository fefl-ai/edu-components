---
name: edu-math
description: "Select and integrate @cleverfengliang/math@0.1.0 interactive junior/senior-high math Web Components (law of large numbers & sampling bias, Simpson's paradox, and function parameter/tangent/extrema visualization). Published on npm; source in packages/math."
---

# `@cleverfengliang/math` — 初中/高中数学交互组件选件与接入指南

> **当前状态**：`@cleverfengliang/math@0.1.0` 已发布至 npmjs.org（源码位于 `packages/math`），零 Three.js 依赖，与 `@cleverfengliang/it` 完全隔离。

## 1. 何时使用 / 何时不用

- **适用**：需要**确定性可复算内核 + 教学反例演示**的初中/高中数学互动场景（如大数定律 vs 小样本/偏置抽样、辛普森悖论权重倒挂、二次/正弦函数参数与解析导数切线）。
- **避免使用**：
  - 需要自由几何尺规作图或全能代数绘图工作台时，使用 GeoGebra 等工具；
  - 需要任意符号计算（CAS）或任意表达式求导时，不得强行使用受限函数模型；
  - 无匹配组件时不得虚构自定义标签名。

## 2. 包边界与子路径

- **包名**：`@cleverfengliang/math@0.1.0`（源码位于 `packages/math`）

```sh
pnpm add @cleverfengliang/math@0.1.0
```
- **运行依赖**：`lit@^3.3.1`、`zod@^4.6.7`（**零 Three.js**）
- **契约与校验**：从 `@cleverfengliang/math/contracts` 导入 `schemas`、`validateMathInput` 与 `MathComponentInput`；内核从 `@cleverfengliang/math/kernels` 导入。
- **统一输入信封**：`{ version: 1, id, kind, config: { mode?: "interactive" | "demo" }, data, state? }`。

## 3. 组件目录与反例触发索引

| 标签 | 子路径 | 适用学段 | 核心用途与必测反例 |
|---|---|---|---|
| `edu-math-sampling` | `@cleverfengliang/math/sampling` | 初中概率统计 / 高中必修统计 | 固定种子模拟大数定律；对比**均匀抽样收敛**与**偏置抽样持续偏离**、前 5 次小样本波动反例 |
| `edu-math-simpson` | `@cleverfengliang/math/simpson` | 高中统计案例 / 概率决策 | 两组 A/B 成功率与权重对比，自动检测并解释**分组均胜出但合并后反转**的辛普森悖论 |
| `edu-math-function` | `@cleverfengliang/math/function` | 初中二次函数 / 高中导数与三角函数 | `quadratic` 与 `sine` 参数联动、解析导数切线斜率、区间采样极值与驻点展示 |

## 4. 主题、投影与离线打包

- **主题与课堂模式**：支持默认深色科技蓝绿、`theme="light"`、`theme="projector"` 高对比投影，以及 `data-classroom` 投影大字号与 44px 按钮；遵守 `prefers-reduced-motion`。
- **离线单文件交付**：参考 [examples/math-lessons.html](../../../examples/math-lessons.html) 与 [examples/math-lessons.ts](../../../examples/math-lessons.ts)，可通过 `pnpm build:math-demos` 生成断网双击可运行的 `dist/demos/math-lessons.html`。

## 机器可读清单与错误自修正（AI 集成必读）

- **直接读取清单**：使用 `packages/math/manifest.json` 获取全部组件的 `tag`、严格 JSON `schema` 与已校验的最小可用 `example`，优先基于 `example` 修改参数而非手写字段。
- **结构化报错与自检**：校验失败时，组件会在 Shadow DOM 顶部渲染可见错误卡 `[role="alert"][data-edu-error]`，同时派发 `edu:error`（含 `code / path / message / expected / received / hint`）并输出 `console.warn`。集成后若发现该节点或警告，按 `hint` 修正后重试。
- **零配置主题**：仅支持 `theme="dark" | "light" | "projector"` 三档枚举，默认即可直接嵌入课件；不要在宿主侧覆写内部样式。
- **扩展规范**：新增组件须遵循 `docs/component-standard.md` 并通过 `tests/standard.mjs` 自动检查。

## 3D 范围（2026-12-23 必要性评估后）

- 本包 3 件组件均为**纯 2D** 交互/演示实验台，**零 Three.js 依赖**。统计模拟、悖论权重与函数切线经评估为平面呈现即可承载知识，内置 3D 舞台已移除（判据见项目 `docs/3d-necessity.md`）。
- 安装本包不会引入 `three`；如需空间化数学演示，由宿主自行组合，不在本包范围内。
<!-- workspace-only edu-math-fraction -->

## 仅限工作区构建，未发布

`edu-math-fraction` 使用 /fraction 的 registerMathFraction。两个相同整体比较等分与等值分数。输入 left、right 各含 numerator 和 denominator，示例 1/2 与 2/4。 完整输入见 packages/math/examples.json。不要用 npm 0.1.0 调用。
<!-- end-workspace-only -->
<!-- workspace-only edu-math-transform -->

## 仅限工作区构建，未发布

`edu-math-transform` 使用 /transform 的 registerMathTransform。12×12 方格纸上先绕格点旋转（90/180/270 度、顺逆时针）再整数平移，追踪对应顶点并验证面积不变。反例为同图同角不同中心像不同。输入 vertices、rotationCenter、angle、direction、translation，越界输入拒收。完整输入见 packages/math/examples.json。不要用 npm 0.1.0 调用。
<!-- end-workspace-only -->
<!-- workspace-only edu-math-blocks -->

## 仅限工作区构建，未发布

`edu-math-blocks` 使用 /blocks 的 registerMathBlocks。4×4×4 格点搭积木，正/侧/俯三视图投影，反例为相同正视图可对应不同深度搭法（移除被遮挡后排方块正视图不变、俯视图改变）。3D 舞台需可选 peer three@0.180.0 与 WebGL2，2D 投影读数不依赖 three。输入 cubes（1–24 个不重复整数坐标）。完整输入见 packages/math/examples.json。不要用 npm 0.1.0 调用。
<!-- end-workspace-only -->
