# `@cleverfengliang/tech` 首批 2 件组件规格（TCH00）

> 冻结日期：`2026-12-21`  
> 分包边界：独立包 `packages/tech`（`@cleverfengliang/tech`），**零 Three.js 依赖**，与 `packages/it` 和 `packages/math` 严格隔离。

## 1. 设计目标与统一契约

沿用统一的宿主受控输入信封 `Input<C, D, S>`：

```ts
interface Input<C, D, S> {
  version: 1;
  id: string;
  kind: "edu-tech-structure" | "edu-tech-workflow";
  config: C; // { mode?: "interactive" | "demo" }
  data: D;
  state?: S;
}
```

---

## 2. 组件 1：`edu-tech-structure`（结构受力与稳定性分析台）

- **对应教材模块**：高中通用技术《技术与设计 2》第 1 单元《结构与设计》
- **核心参数 `data`**：
  - `frameType`: `"quad" | "truss"`（四边形框架 vs 三角形桁架）
  - `lateralForce`: 水平推力（`0`–`100` N）
  - `baseWidth`: 支撑面宽度（`20`–`120` cm）
  - `cgHeight`: 重心高度（`10`–`120` cm）
  - `tiltDeg`: 倾斜角（`0`–`45`°）
- **工程判据与必测反例**：
  1. 临界倾倒角 $\theta_c = \arctan\left(\frac{\text{baseWidth}}{2 \cdot \text{cgHeight}}\right) \cdot \frac{180}{\pi}$；当 `tiltDeg > criticalAngleDeg` 时重心垂线落出支撑面，判定 `tipped: true`（失稳倾倒）；
  2. `quad` 框架在 `lateralForce > 0` 时发生剪切变形（`rigid: false`、`shearDeg > 0`）；切换为 `truss`（三角形结构）后，几何不可变性使剪切变形归零（`rigid: true`、`shearDeg === 0`）；
  3. **必测反例**：窄底座高重心易倾倒，加宽支撑面或降低重心后临界角增大、恢复稳定。

---

## 3. 组件 2：`edu-tech-workflow`（流程优化与关键路径分析台）

- **对应教材模块**：高中通用技术《技术与设计 2》第 2 单元《流程与设计》
- **核心参数 `data`**：
  - `tasks`: 工序数组（`2`–`10` 项），每项 `{ id, label, duration, deps }`（`duration` 为 `1`–`60` 分钟整数，`deps` 为前置工序 ID 列表）
- **工程判据与必测反例**：
  1. 执行拓扑排序（遇到循环依赖或未知前置 ID 时显式抛出 `RangeError`）；
  2. 前推与后推精确计算各工序 `es`、`ef`、`ls`、`lf`、`float`（总时差）、总工期 `totalDuration` 及关键路径 `criticalIds`（`float === 0`）；
  3. **必测反例**：缩短非关键路径工序耗时（`float > 0`），总工期**不会缩短**；将并行工序改为串行导致总工期增大；循环依赖明确报错。
