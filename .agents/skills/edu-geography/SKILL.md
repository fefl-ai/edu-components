---
name: edu-geography
description: "Select and integrate @cleverfengliang/geography@0.1.0 junior-high geography Web Components (contour lines & terrain profile, lat/lon graticule). Published on npm; source in packages/geography."
---

# `@cleverfengliang/geography` — 初中地理交互组件选件与接入指南

> **当前状态**：`@cleverfengliang/geography@0.1.0` 已发布至 npmjs.org（源码位于 `packages/geography`），2 件组件均内嵌 3D，three 为可选 peer，2D 契约与内核零 Three.js。与既有六学科包完全隔离。面向 PC 与大屏课堂。

## 1. 何时使用 / 何时不用

- **适用**：初中地理等高线判读、地形剖面与经纬网定位等可复算探究场景，需要确定性内核与教学反例演示。
- **避免使用**：需要真实 GIS 数据、任意地图投影或真实区域地理查询时不得强行使用受限模型；无匹配组件时不得虚构自定义标签名。

## 2. 包边界与子路径

- **包名**：`@cleverfengliang/geography@0.1.0`（源码位于 `packages/geography`）

```sh
pnpm add @cleverfengliang/geography@0.1.0 three@0.180.0
```
- **运行依赖**：`lit@^3.3.1`、`zod@^4.6.7`；3D 舞台需可选 peer `three@0.180.0` 与 WebGL2。
- **契约与校验**：从 `@cleverfengliang/geography/contracts` 导入 `schemas`、`validateGeographyInput`；内核从 `@cleverfengliang/geography/kernels` 导入。
- **统一输入信封**：`{ version: 1, id, kind, config: { mode?: "interactive" | "demo" }, data, state? }`。

## 3. 组件目录与反例触发索引

| 标签 | 子路径 | 适用学段 | 核心用途与必测反例 |
|---|---|---|---|
| `edu-geo-contour` | `@cleverfengliang/geography/contour` | 初中地形判读 | 24×24 确定性高斯地形，marching squares 等高线（50/100/200 m 等高距）与双线性插值剖面；反例为**改变等高距真实坡度不变**、等高线变密不等于坡变陡 |
| `edu-geo-graticule` | `@cleverfengliang/geography/graticule` | 初中经纬网 | 球面经纬网定位，读取东西经/南北纬与半球；反例为 **179°E 到 179°W 最小经度差为 2°**（跨 180°）而非 358° |

## 机器可读清单与错误自修正（AI 集成必读）

- **直接读取清单**：使用 `packages/geography/manifest.json` 获取全部组件的 `tag`、严格 JSON `schema` 与已校验的最小可用 `example`，优先基于 `example` 修改参数。
- **结构化报错与自检**：校验失败时组件渲染可见错误卡 `[role="alert"][data-edu-error]` 并派发 `edu:error`（含 `code/path/message/expected/received/hint`）与 `console.warn`，按 `hint` 修正后重试。
- **零配置主题**：仅支持 `theme="dark" | "light" | "projector"` 三档与 `data-classroom` 投影放大；3D 无 WebGL 时优雅回退 2D 地图。
