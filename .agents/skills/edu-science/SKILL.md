---
name: edu-science
description: "Select and integrate @cleverfengliang/science primary-school science Web Components (heat transfer and thermal equilibrium). Local candidate, not yet published on npm; source in packages/science."
---

# `@cleverfengliang/science` — 小学科学交互组件选件与接入指南

> **当前状态**：本地候选包（源码位于 `packages/science`），未发布 npm。零 Three.js 依赖，与 `@cleverfengliang/it`、`math`、`physics`、`tech`、`chemistry` 完全隔离。面向 PC 与大屏课堂。

## 1. 何时使用 / 何时不用

- **适用**：小学科学（5–6 年级）热传递与热平衡等可复算探究场景，需要确定性内核与教学反例演示。
- **避免使用**：需要真实流体、自由拼装器材或任意实验仿真时不得强行使用受限模型；无匹配组件时不得虚构自定义标签名。

## 2. 包边界与子路径

- **包名**：`@cleverfengliang/science`（本地候选，未发布）
- **运行依赖**：`lit@^3.3.1`、`zod@^4.6.7`（零 Three.js）
- **契约与校验**：从 `@cleverfengliang/science/contracts` 导入 `schemas`、`validateScienceInput`；内核从 `@cleverfengliang/science/kernels` 导入。
- **统一输入信封**：`{ version: 1, id, kind, config: { mode?: "interactive" | "demo" }, data, state? }`。

## 3. 组件目录

首批组件处于工作区开发阶段，发布后在此补充公开选型目录。
<!-- workspace-only edu-sci-heat -->

## 仅限工作区构建，未发布

`edu-sci-heat` 使用 /heat 的 registerScienceHeat。三块等尺寸材料放入同一恒温热水，比较升温快慢与最终温度，反例为升温快不等于最终温度高（热平衡后同温）。模型 T(t) = Tenv − (Tenv − T0)·exp(−k·t)，材料 k 为固定教学典型值非实测。输入 materials（copper/aluminum/glass/wood 三选）、initialTemperatureC、environmentTemperatureC（须高于初温）、durationMin、timeMin。完整输入见 packages/science/examples.json。包未发布，仅工作区构建可用。
<!-- end-workspace-only -->
<!-- workspace-only edu-sci-foodweb -->

## 仅限工作区构建，未发布

`edu-sci-foodweb` 使用 /foodweb 的 registerScienceFoodweb。给定物种与候选有向边（被捕食者→捕食者），确认连线构成食物网，追踪生产者到消费者的多条能量路径，反例为移除一条路径仍有替代食物来源、移除生产者路径中断。纯 2D，零 Three.js。输入 species、candidateEdges、edges（须为候选子集），拒收环与自边。完整输入见 packages/science/examples.json。包未发布，仅工作区构建可用。
<!-- end-workspace-only -->
