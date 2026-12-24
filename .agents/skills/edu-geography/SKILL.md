---
name: edu-geography
description: "Select and integrate @cleverfengliang/geography junior-high geography Web Components (contour lines & terrain profile, lat/lon graticule). Local candidate, not yet published on npm; source in packages/geography."
---

# `@cleverfengliang/geography` — 初中地理交互组件选件与接入指南

> **当前状态**：本地候选包（源码位于 `packages/geography`），未发布 npm。three 为可选 peer，2D 契约与内核零 Three.js。与既有六学科包完全隔离。面向 PC 与大屏课堂。

## 1. 何时使用 / 何时不用

- **适用**：初中地理等高线判读、地形剖面与经纬网定位等可复算探究场景，需要确定性内核与教学反例演示。
- **避免使用**：需要真实 GIS 数据、任意地图投影或真实区域地理查询时不得强行使用受限模型；无匹配组件时不得虚构自定义标签名。

## 2. 包边界与子路径

- **包名**：`@cleverfengliang/geography`（本地候选，未发布）
- **运行依赖**：`lit@^3.3.1`、`zod@^4.6.7`；3D 舞台需可选 peer `three@0.180.0` 与 WebGL2。
- **契约与校验**：从 `@cleverfengliang/geography/contracts` 导入 `schemas`、`validateGeographyInput`；内核从 `@cleverfengliang/geography/kernels` 导入。
- **统一输入信封**：`{ version: 1, id, kind, config: { mode?: "interactive" | "demo" }, data, state? }`。

## 3. 组件目录

首批组件处于工作区开发阶段，发布后在此补充公开选型目录。
<!-- workspace-only edu-geo-contour -->

## 仅限工作区构建，未发布

`edu-geo-contour` 使用 /contour 的 registerGeographyContour。24×24 确定性高斯地形，marching squares 等高线（50/100/200 m 等高距）与双线性插值剖面，反例为改变等高距真实坡度不变。3D 地形需可选 peer three@0.180.0 与 WebGL2。输入 hills、contourIntervalM、profileStart、profileEnd。完整输入见 packages/geography/examples.json。包未发布，仅工作区构建可用。
<!-- end-workspace-only -->
<!-- workspace-only edu-geo-graticule -->

## 仅限工作区构建，未发布

`edu-geo-graticule` 使用 /graticule 的 registerGeographyGraticule。球面经纬网定位，读取东西经/南北纬与半球，反例为 179°E 到 179°W 最小经度差为 2°（跨 180°）而非 358°。3D 地球需可选 peer three@0.180.0 与 WebGL2。输入 marker、reference（latitude/longitude）、gridStepDeg。完整输入见 packages/geography/examples.json。包未发布，仅工作区构建可用。
<!-- end-workspace-only -->
