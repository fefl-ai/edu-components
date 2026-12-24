---
name: edu-science
description: "Select and integrate @cleverfengliang/science@0.1.0 primary-school science Web Components (heat transfer & thermal equilibrium, and food webs & energy flow). Published on npm; source in packages/science."
---

# `@cleverfengliang/science` — 小学科学交互组件选件与接入指南

> **当前状态**：`@cleverfengliang/science@0.1.0` 已发布至 npmjs.org（源码位于 `packages/science`），2 件组件均纯 2D、零 Three.js，与 `@cleverfengliang/it`、`math`、`physics`、`tech`、`chemistry`、`geography` 完全隔离。面向 PC 与大屏课堂。

## 1. 何时使用 / 何时不用

- **适用**：小学科学（5–6 年级）热传递与热平衡、食物网与能量流向等可复算探究场景，需要确定性内核与教学反例演示。
- **避免使用**：需要真实流体、自由拼装器材或任意实验仿真时不得强行使用受限模型；无匹配组件时不得虚构自定义标签名。

## 2. 包边界与子路径

- **包名**：`@cleverfengliang/science@0.1.0`（源码位于 `packages/science`）

```sh
pnpm add @cleverfengliang/science@0.1.0
```
- **运行依赖**：`lit@^3.3.1`、`zod@^4.6.7`（零 Three.js）
- **契约与校验**：从 `@cleverfengliang/science/contracts` 导入 `schemas`、`validateScienceInput`；内核从 `@cleverfengliang/science/kernels` 导入。
- **统一输入信封**：`{ version: 1, id, kind, config: { mode?: "interactive" | "demo" }, data, state? }`。

## 3. 组件目录与反例触发索引

| 标签 | 子路径 | 适用学段 | 核心用途与必测反例 |
|---|---|---|---|
| `edu-sci-heat` | `@cleverfengliang/science/heat` | 小学 5–6 热传递 | 三块等尺寸材料同一恒温热水比较升温快慢与最终温度；反例为**升温快不等于最终温度高**（热平衡后同温）。模型 `T(t)=Tenv−(Tenv−T0)·exp(−k·t)`，材料 k 为教学典型值非实测 |
| `edu-sci-foodweb` | `@cleverfengliang/science/foodweb` | 小学高段至初中食物网 | 给定物种与候选有向边（被捕食者→捕食者）确认连线，追踪生产者到消费者的多条能量路径；反例为**移除一条路径仍有替代食物来源**、移除生产者路径中断。只处理给定关系，不推算真实种群 |

## 机器可读清单与错误自修正（AI 集成必读）

- **直接读取清单**：使用 `packages/science/manifest.json` 获取全部组件的 `tag`、严格 JSON `schema` 与已校验的最小可用 `example`，优先基于 `example` 修改参数。
- **结构化报错与自检**：校验失败时组件渲染可见错误卡 `[role="alert"][data-edu-error]` 并派发 `edu:error`（含 `code/path/message/expected/received/hint`）与 `console.warn`，按 `hint` 修正后重试。
- **零配置主题**：仅支持 `theme="dark" | "light" | "projector"` 三档与 `data-classroom` 投影放大；不要在宿主侧覆写内部样式。
