---
name: edu-physics
description: "Select and integrate @cleverfengliang/physics@0.1.0 interactive junior/senior-high physics Web Components (kinematics x-t/v-t linkage, Ohm's law & max power circuit, and thin lens ray optics). Published on npm; source in packages/physics."
---

# `@cleverfengliang/physics` — 初中/高中物理交互组件选件与接入指南

> **当前状态**：`@cleverfengliang/physics@0.1.0` 已发布至 npmjs.org（源码位于 `packages/physics`）。运行依赖 `lit`/`zod`/`three-bvh-csg`，3 件组件均内置 3D 舞台，按需可选 `three@0.180.0`；与 `@cleverfengliang/it`、`@cleverfengliang/math`、`@cleverfengliang/tech` 完全隔离。

## 1. 何时使用 / 何时不用

- **适用**：需要**确定性物理定律内核 + 破除前概念误区反例**的初中/高中物理教学演示（匀变速折返点与位移路程、闭合电路最大输出功率 $R=r$、凸透镜成像与半透镜遮挡）。
- **避免使用**：
  - 需要 3D 自由器材库（如任意摆放烧杯、电源、滑动变阻器自由连线）时，使用 NOBOOK / PhET 等专用实验平台；
  - 无匹配组件时不得虚构自定义标签名。

## 2. 包边界与子路径

- **包名**：`@cleverfengliang/physics@0.1.0`（源码位于 `packages/physics`）
- **运行依赖**：`lit@^3.3.1`、`zod@^4.6.7`、`three-bvh-csg@^0.0.19`（CSG 布尔建模）

```sh
pnpm add @cleverfengliang/physics@0.1.0 three@0.180.0
```
- **可选 Peer 依赖**：`three@0.180.0`（3 件组件的 3D 舞台需要；无 WebGL 时自动回退 2D，纯 2D 用法可不装）
- **契约与校验**：从 `@cleverfengliang/physics/contracts` 导入 `schemas`、`validatePhysicsInput`；内核从 `@cleverfengliang/physics/kernels` 导入。

## 3. 组件目录与反例触发索引

| 标签 | 子路径 | 适用学段 | 核心用途与必破反例 |
|---|---|---|---|
| `edu-phy-kinematics` | `@cleverfengliang/physics/kinematics` | 初中《机械运动》/ 高中必修1 | `x-t` / `v-t` 同帧联动；击穿 **$v=0$ 时 $a$ 必为 0** 与折返后位移/路程混淆反例 |
| `edu-phy-circuit` | `@cleverfengliang/physics/circuit` | 初中《欧姆定律》/ 高中必修3 | 串/并联与闭合电路；击穿**外电阻越大输出功率越大（极值在 $R=r$）**与并联电阻误区 |
| `edu-phy-optics` | `@cleverfengliang/physics/optics` | 初中《透镜》/ 高中选择性必修1 | 高斯成像光路；击穿**遮住半个透镜仍成完整但亮度减半的像**与 $u=f$ 不成像 |

## 4. 主题、投影与离线打包

- 支持默认深色科技蓝绿、`theme="light"`、`theme="projector"` 高对比投影，以及 `data-classroom` 投影放大；遵守 `prefers-reduced-motion`。
- 离线单文件交付：参考 [examples/physics-lessons.html](../../../examples/physics-lessons.html) 与 [examples/physics-lessons.ts](../../../examples/physics-lessons.ts)，可通过 `pnpm build:physics-demos` 生成断网双击可运行的 `dist/demos/physics-lessons.html`。

## 机器可读清单与错误自修正（AI 集成必读）

- **直接读取清单**：使用 `packages/physics/manifest.json` 获取全部组件的 `tag`、严格 JSON `schema` 与已校验的最小可用 `example`，优先基于 `example` 修改参数而非手写字段。
- **结构化报错与自检**：校验失败时，组件会在 Shadow DOM 顶部渲染可见错误卡 `[role="alert"][data-edu-error]`，同时派发 `edu:error`（含 `code / path / message / expected / received / hint`）并输出 `console.warn`。集成后若发现该节点或警告，按 `hint` 修正后重试。
- **零配置主题**：仅支持 `theme="dark" | "light" | "projector"` 三档枚举，默认即可直接嵌入课件；不要在宿主侧覆写内部样式。
- **扩展规范**：新增组件须遵循 `docs/component-standard.md` 并通过 `tests/standard.mjs` 自动检查。

## 3D 立体演示舞台（可选 Three.js）

- 本包 3 件组件（`edu-phy-kinematics` / `edu-phy-circuit` / `edu-phy-optics`）均内置 Three.js 3D 交互舞台与 `3D 视图 / 2D 视图` 一键切换（拖拽旋转、滚轮缩放、复位视角、三主题同步）。物理器材与生活化空间关系承载知识，故保留 3D（判据见项目 `docs/3d-necessity.md`）。
- 3D 舞台需宿主安装可选依赖 `three@0.180.0` 并支持 WebGL2；若浏览器无 WebGL 环境，组件自动优雅回退至 2D 视图。
<!-- workspace-only edu-phy-lever -->

## 仅限工作区构建，未发布

`edu-phy-lever` 使用 /lever 的 registerPhysicsLever。用左右竖直力和力臂比较力矩，讲解同力不同臂的反例。只适用于理想水平杠杆。 完整输入见 packages/physics/examples.json。不要用 npm 0.1.0 调用。
<!-- end-workspace-only -->
<!-- workspace-only edu-phy-buoyancy -->

## 仅限工作区构建，未发布

`edu-phy-buoyancy` 使用 /buoyancy 的 registerPhysicsBuoyancy。竖直悬挂柱体准静态浸入均匀液体，同标尺对比重力与浮力，反例为完全浸没后继续下沉浮力不变。输入 areaCm2、heightCm、objectDensityGcm3、liquidDensityGcm3、immersionDepthCm，g 取 9.8 N/kg。不模拟加速动力学与液面上升。完整输入见 packages/physics/examples.json。不要用 npm 0.1.0 调用。
<!-- end-workspace-only -->
