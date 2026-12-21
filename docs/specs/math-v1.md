# `@cleverfengliang/math` 首批 3 件组件规格（MTH00）

> 冻结日期：`2026-12-21`  
> 分包边界：独立包 `packages/math`（`@cleverfengliang/math`），**零 Three.js 依赖**，不修改也不污染 `packages/it`（`@cleverfengliang/it`）。

## 1. 设计目标与统一契约

沿用统一的宿主受控输入信封 `Input<C, D, S>`：

```ts
interface Input<C, D, S> {
  version: 1;
  id: string;
  kind: "edu-math-sampling" | "edu-math-simpson" | "edu-math-function";
  config: C; // { mode?: "interactive" | "demo" }
  data: D;
  state?: S;
}
```

- 全部内核保持**纯函数、确定性可复算**，非法参数或越界输入显式抛出 `RangeError` 或由 `validateMathInput` 返回结构化错误，不悄悄吞错。
- 面向初中/高中数学新课标高频反例：**大数定律与小样本错觉/偏置抽样**、**辛普森悖论权重倒挂**、**函数局部单调与极值/切线斜率**。

---

## 2. 组件 1：`edu-math-sampling`（大数定律与抽样偏差）

- **适用学段**：初中概率统计 / 高中必修统计与概率
- **核心参数 `data`**：
  - `populationMean`: 总体均值（范围 `0`–`100`）
  - `biasStrength`: 偏置强度（范围 `0`–`30`，偏置策略下向高值偏移）
  - `sampleSize`: 总抽样次数（整数 `10`–`200`）
  - `seed`: 确定性随机种子（整数 `1`–`999999`）
  - `policy`: `"uniform" | "biased"`
- **数学判据与必测反例**：
  1. 相同 `seed` 与参数必须输出完全一致的抽样序列与累计均值轨迹；
  2. 均匀抽样（`"uniform"`）下，随着样本量增大，最终样本均值收敛接近 `populationMean`；
  3. 偏置抽样（`"biased"`）下，即使样本量增大，样本均值仍系统性高于 `populationMean`；
  4. 前 5 步小样本均值存在较大偶然波动，不可仅凭小样本下结论（小样本误判反例）。

---

## 3. 组件 2：`edu-math-simpson`（辛普森悖论）

- **适用学段**：高中统计案例 / 概率与统计决策
- **核心参数 `data`**：
  - `groups`: 长度为 `2` 的分组数组，每组 `{ label, aSuccess, aTotal, bSuccess, bTotal }`
  - 约束：`total >= 1`（整数），`0 <= success <= total`（整数）
- **数学判据与必测反例**：
  1. 精确计算第 1 组、第 2 组中 A 与 B 的各自成功率，以及两组样本合并后的总成功率；
  2. 显式判定 `paradox: boolean`：当两组各自均满足 `A > B`（或均 `A < B`），但合并总体却出现方向反转（`A < B` 或 `A > B`）时，`paradox === true`；
  3. 经典反例默认配置：组 1（A: 8/10=80%，B: 75/100=75%）、组 2（A: 40/100=40%，B: 3/10=30%）→ 两组均是 A 更优，但合并后 A=48/110≈43.6% < B=78/110≈70.9%，触发辛普森悖论并给出权重倒挂解释。

---

## 4. 组件 3：`edu-math-function`（函数参数变换与切线极值）

- **适用学段**：初中二次函数 / 高中三角函数与导数切线
- **核心参数 `data`**：
  - `kind`: `"quadratic" | "sine"`
    - `"quadratic"`: $f(x) = a x^2 + b x + c$，$f'(x) = 2ax + b$
    - `"sine"`: $f(x) = a \sin(b x + c)$，$f'(x) = a b \cos(b x + c)$
  - `a`, `b`, `c`: 实数系数（`[-20, 20]`）
  - `x0`: 切点横坐标（`[xMin, xMax]` 内）
  - `xMin`, `xMax`: 观察区间（默认 `-5` 到 `5`，严格满足 `xMin < xMax`）
  - `samples`: 区间采样点数（整数 `21`–`201`，默认 `101`）
- **数学判据与必测反例**：
  1. 在任意切点 `x0` 精确输出 `y0 = f(x0)`、解析导数 `slope = f'(x0)` 及切线点集；
  2. 精确输出区间采样最小值与最大值（`minPoint`、`maxPoint`）；
  3. 支持验证“局部切线斜率为正/负不代表整个区间单调”（如二次函数过顶点后单调性反转）。
