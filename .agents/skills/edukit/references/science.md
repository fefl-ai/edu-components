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
