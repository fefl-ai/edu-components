# `@cleverfengliang/physics` 首批 3 件组件规格（PHY00）

> 冻结日期：`2026-12-21`  
> 分包边界：独立包 `packages/physics`（`@cleverfengliang/physics`），**零 Three.js 依赖**，与 `@cleverfengliang/it`、`@cleverfengliang/math`、`@cleverfengliang/tech` 严格隔离。

## 1. 设计目标与统一契约

沿用统一的宿主受控输入信封 `Input<C, D, S>`：

```ts
interface Input<C, D, S> {
  version: 1;
  id: string;
  kind: "edu-phy-kinematics" | "edu-phy-circuit" | "edu-phy-optics";
  config: C; // { mode?: "interactive" | "demo" }
  data: D;
  state?: S;
}
```

- 全部内核保持**纯函数、确定性可复算**，非法参数显式抛出 `RangeError` 或由 `validatePhysicsInput` 返回结构化错误。
- 所有物理量使用国际单位制（SI）或约定教学单位（透镜成像使用 `cm`）。

---

## 2. 组件 1：`edu-phy-kinematics`（运动图像与匀变速联动台）

- **对应教材**：初中《机械运动》`[待核验]` / 高中必修1《匀变速直线运动》`[待核验]`
- **核心参数 `data`**：
  - `v0`: 初速度（`-20`–`20` m/s）
  - `a`: 加速度（`-10`–`10` m/s²）
  - `duration`: 总观察时长（`4`–`20` s，整数）
  - `t`: 当前时刻（`0`–`duration`，默认 `0`）
- **物理判据与必测反例**：
  1. 任意时刻 $t$ 精确计算：$v(t) = v_0 + a t$，$x(t) = v_0 t + \frac{1}{2} a t^2$，总位移 $\Delta x = x(t)$ 与总路程 $s(t)$（若有折返时刻 $t_{\text{turn}} = -v_0 / a \in (0, t)$，路程须分段累加 $|x(t_{\text{turn}})| + |x(t) - x(t_{\text{turn}})|$）；
  2. **必测反例**：当 $v_0 = 8\text{ m/s}, a = -2\text{ m/s}^2$ 时，在 $t = 4\text{ s}$ 达到速度零点（折返点），此时 **$v = 0$ 但 $a = -2 \neq 0$**（击穿“速度为零加速度必为零”与“折返点即永久静止”错觉），且 $t = 8\text{ s}$ 时位移为 `0` 但路程为 `32 m`；
  3. 非法时间（$t < 0$ 或 $t > \text{duration}$）抛出 `RangeError`。

---

## 3. 组件 2：`edu-phy-circuit`（受限电路与闭合电路欧姆定律台）

- **对应教材**：初中《欧姆定律》`[待核验]` / 高中必修3《闭合电路欧姆定律》`[待核验]`
- **核心参数 `data`**：
  - `topology`: `"series" | "parallel" | "closed"`
    - `"series"`：固定电源 $E$（内阻 $r = 0$）串联 $R_1, R_2$
    - `"parallel"`：固定电源 $E$（内阻 $r = 0$）并联 $R_1, R_2$
    - `"closed"`：电动势 $E$、内阻 $r > 0$ 接外电阻 $R_1$（$R_2$ 仅在串/并联参与）
  - `emf`: 电源电动势 $E$（`1`–`24` V）
  - `internalR`: 电源内阻 $r$（`0`–`10` Ω）
  - `r1`: 电阻 $R_1$（`1`–`50` Ω）
  - `r2`: 电阻 $R_2$（`1`–`50` Ω）
- **物理判据与必测反例**：
  1. `"series"`：$R_{\text{ext}} = R_1 + R_2$；`"parallel"`：$R_{\text{ext}} = \frac{R_1 R_2}{R_1 + R_2}$（始终满足 $R_{\text{ext}} < \min(R_1, R_2)$）；`"closed"`：$R_{\text{ext}} = R_1$；
  2. 总电流 $I = \frac{E}{R_{\text{ext}} + r}$，路端电压 $U = I \cdot R_{\text{ext}}$，电源输出功率 $P_{\text{out}} = I^2 R_{\text{ext}}$，效率 $\eta = \frac{R_{\text{ext}}}{R_{\text{ext}} + r}$；
  3. **必测反例**：
     - `"closed"` 模式下当 $r = 4\,\Omega$ 时，$R_1 = 4\,\Omega$ 取得**最大输出功率** $P_{\max} = \frac{E^2}{4r}$，继续增大外电阻至 $R_1 = 20\,\Omega$ 时输出功率反而下降（击穿“外电阻越大输出功率越大”误区）；
     - `"parallel"` 模式下总电阻严格小于任一支路电阻；
  4. 零电阻或负电阻（`r1 <= 0`）抛出 `RangeError`。

---

## 4. 组件 3：`edu-phy-optics`（透镜成像光路与临界台）

- **对应教材**：初中《透镜及其应用》`[待核验]` / 高中选择性必修1《几何光学》`[待核验]`
- **核心参数 `data`**：
  - `focalLength`: 凸透镜焦距 $f$（`5`–`30` cm）
  - `objectDistance`: 物距 $u$（`2`–`100` cm）
  - `objectHeight`: 物高 $h$（`2`–`10` cm）
  - `occludedHalf`: 是否遮挡下半个透镜（`boolean`，默认 `false`）
- **物理判据与必测反例**：
  1. 高斯成像公式：当 $|u - f| < 10^{-6}$ 时处于焦平面，**不成像**（`imageType: "none"`，`v: null`）；
  2. $u > f$ 时成倒立实像，$v = \frac{u f}{u - f} > 0$，放大率 $m = -\frac{v}{u} < 0$（进一步区分 $u > 2f$ 缩小、$u = 2f$ 等大、$f < u < 2f$ 放大）；
  3. $u < f$ 时成正立放大虚像，$v = \frac{u f}{u - f} < 0$，放大率 $m > 1$；
  4. **必测反例**：开启 `occludedHalf: true`（遮住半个凸透镜）时，像距 $v$、像高与像的完整性**保持不变**，仅通光亮度 `brightnessRatio` 降为 `0.5`（击穿“遮住半个透镜只能成半个像”高频错觉）。
