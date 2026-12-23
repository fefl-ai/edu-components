---
name: edu-tech
description: "Select and integrate @cleverfengliang/tech@0.1.0 interactive senior-high general technology Web Components (structural stability/shear vs truss, and workflow critical path optimization). Published on npm; source in packages/tech."
---

# `@cleverfengliang/tech` — 高中通用技术交互组件选件与接入指南

> **当前状态**：`@cleverfengliang/tech@0.1.0` 已发布至 npmjs.org（源码位于 `packages/tech`）。运行依赖 `lit`/`zod`；仅 `edu-tech-structure` 内置 3D 舞台，按需可选 `three@0.180.0`；与 `@cleverfengliang/it` 和 `@cleverfengliang/math` 完全隔离。

## 1. 何时使用 / 何时不用

- **适用**：需要**确定性工程判据 + 高频教学反例演示**的高中通用技术实验（结构稳定与抗剪切、流程优化与关键路径 CPM）。
- **避免使用**：
  - 需要三维 CAD 零件建模、装配体运动仿真或有限元应力云图分析时，不得使用本组件；
  - 无匹配组件时不得虚构自定义标签名。

## 2. 包边界与子路径

- **包名**：`@cleverfengliang/tech@0.1.0`（源码位于 `packages/tech`）

```sh
pnpm add @cleverfengliang/tech@0.1.0 three@0.180.0
```
- **运行依赖**：`lit@^3.3.1`、`zod@^4.6.7`
- **可选 Peer 依赖**：`three@0.180.0`（**仅** `edu-tech-structure` 的 3D 舞台需要；`edu-tech-workflow` 为纯 2D，无 WebGL 时结构组件自动回退 2D）
- **契约与校验**：从 `@cleverfengliang/tech/contracts` 导入 `schemas`、`validateTechInput`；内核从 `@cleverfengliang/tech/kernels` 导入。

## 3. 组件目录与反例触发索引

| 标签 | 子路径 | 适用课程 | 核心用途与必测反例 |
|---|---|---|---|
| `edu-tech-structure` | `@cleverfengliang/tech/structure` | 《技术与设计 2》第 1 单元 | 四边形框架受侧推剪切变形 vs 三角形桁架抗剪切；倾角超过临界角导致重心垂线落出支撑面倾倒反例 |
| `edu-tech-workflow` | `@cleverfengliang/tech/workflow` | 《技术与设计 2》第 2 单元 | 拓扑排序与关键路径（CPM）；并行优化 vs 串行低效；**缩短非关键工序总工期不变**反例 |

## 4. 主题、投影与离线打包

- 支持默认深色科技蓝绿、`theme="light"`、`theme="projector"` 高对比投影，以及 `data-classroom` 投影放大；遵守 `prefers-reduced-motion`。
- 离线单文件交付：参考 [examples/tech-lessons.html](../../../examples/tech-lessons.html) 与 [examples/tech-lessons.ts](../../../examples/tech-lessons.ts)，可通过 `pnpm build:tech-demos` 生成断网双击可运行的 `dist/demos/tech-lessons.html`。

## 机器可读清单与错误自修正（AI 集成必读）

- **直接读取清单**：使用 `packages/tech/manifest.json` 获取全部组件的 `tag`、严格 JSON `schema` 与已校验的最小可用 `example`，优先基于 `example` 修改参数而非手写字段。
- **结构化报错与自检**：校验失败时，组件会在 Shadow DOM 顶部渲染可见错误卡 `[role="alert"][data-edu-error]`，同时派发 `edu:error`（含 `code / path / message / expected / received / hint`）并输出 `console.warn`。集成后若发现该节点或警告，按 `hint` 修正后重试。
- **零配置主题**：仅支持 `theme="dark" | "light" | "projector"` 三档枚举，默认即可直接嵌入课件；不要在宿主侧覆写内部样式。
- **扩展规范**：新增组件须遵循 `docs/component-standard.md` 并通过 `tests/standard.mjs` 自动检查。

## 3D 范围（2026-12-23 必要性评估后）

- **仅 `edu-tech-structure` 保留 3D**：结构抗剪切与重心倾倒需要空间核验，内置 Three.js 舞台与 `3D / 2D` 一键切换（拖拽旋转、滚轮缩放、复位、三主题同步），需可选 `three@0.180.0` 与 WebGL2，无 WebGL 自动回退 2D。
- `edu-tech-workflow` 为**纯 2D**：流程关键路径属平面时序知识，内置 3D 已移除（判据见项目 `docs/3d-necessity.md`）。
