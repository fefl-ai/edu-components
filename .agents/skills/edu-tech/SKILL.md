---
name: edu-tech
description: "Select and integrate @cleverfengliang/tech interactive senior-high general technology Web Components (structural stability/shear vs truss, and workflow critical path optimization). Currently a local candidate package in packages/tech."
---

# `@cleverfengliang/tech` — 高中通用技术交互组件选件与接入指南

> **当前状态**：`packages/tech` 为本仓库内的**本地候选包**（尚未在公网 npm 发布），零 Three.js 依赖，与 `@cleverfengliang/it` 和 `@cleverfengliang/math` 完全隔离。

## 1. 何时使用 / 何时不用

- **适用**：需要**确定性工程判据 + 高频教学反例演示**的高中通用技术实验（结构稳定与抗剪切、流程优化与关键路径 CPM）。
- **避免使用**：
  - 需要三维 CAD 零件建模、装配体运动仿真或有限元应力云图分析时，不得使用本组件；
  - 无匹配组件时不得虚构自定义标签名。

## 2. 包边界与子路径

- **包名（本地候选）**：`@cleverfengliang/tech`（源码位于 `packages/tech`）
- **运行依赖**：`lit@^3.3.1`、`zod@^4.6.7`（**零 Three.js**）
- **契约与校验**：从 `@cleverfengliang/tech/contracts` 导入 `schemas`、`validateTechInput`；内核从 `@cleverfengliang/tech/kernels` 导入。

## 3. 组件目录与反例触发索引

| 标签 | 子路径 | 适用课程 | 核心用途与必测反例 |
|---|---|---|---|
| `edu-tech-structure` | `@cleverfengliang/tech/structure` | 《技术与设计 2》第 1 单元 | 四边形框架受侧推剪切变形 vs 三角形桁架抗剪切；倾角超过临界角导致重心垂线落出支撑面倾倒反例 |
| `edu-tech-workflow` | `@cleverfengliang/tech/workflow` | 《技术与设计 2》第 2 单元 | 拓扑排序与关键路径（CPM）；并行优化 vs 串行低效；**缩短非关键工序总工期不变**反例 |

## 4. 主题、投影与离线打包

- 支持默认深色科技蓝绿、`theme="light"`、`theme="projector"` 高对比投影，以及 `data-classroom` 投影放大；遵守 `prefers-reduced-motion`。
- 离线单文件交付：参考 [examples/tech-lessons.html](../../../examples/tech-lessons.html) 与 [examples/tech-lessons.ts](../../../examples/tech-lessons.ts)，可通过 `pnpm build:tech-demos` 生成断网双击可运行的 `dist/demos/tech-lessons.html`。
