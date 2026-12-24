# HF13 热传递与热平衡组件实现

## 目标与边界

`edu-sci-heat` 面向小学 5–6 年级科学“热传递与热平衡”，由纯函数内核、严格输入契约和纯 2D Lit 面板组成。组件支持 PC 与大屏（1280×720 起），不提供移动端布局，不依赖 Three.js。

首版只处理三块等尺寸材料放入同一恒温热水环境后的升温方向。三块初温相同，环境温度严格高于初温。模型用于比较“谁升温快”和“最终谁温度高”，不计算比热容、热流密度、热力学定律、真实流体或任意器材拼装。

## 模型与材料参数

内核使用集中参数模型，时间单位为 min，温度单位为 ℃：

`T(t) = T_env − (T_env − T_0) · exp(−k · t)`

其中 `k` 为固定正常数（1/min），不向输入开放。下表数值为小学科学教学用典型值，不是实测数据，也不应作为材料物性表使用。

| 材料标识 | 显示名 | `k`（1/min） | 教学定位 |
| --- | --- | --- | --- |
| `copper` | 铜 | 0.72 | 升温最快 |
| `aluminum` | 铝 | 0.46 | 次之 |
| `glass` | 玻璃 | 0.32 | 较慢 |
| `wood` | 木 | 0.24 | 最慢 |

固定顺序满足铜 `k` 最大、铝次之、玻璃和木较小。默认取 `[copper, aluminum, wood]`；面板也可换入玻璃。因为 `k` 固定且远大于 0，任意正时刻都有较高 `k` 的材料温度不低于较低 `k` 的材料；充分长时间后所有材料的温度都趋近环境温度。

内核输出：

- 当前三块温度、较初温升幅、距环境温度差；
- 三组两两温差与最大温差；
- 从 `0` 到 `durationMin` 的 61 点温度—时间曲线；
- 按给定正数容差判断的趋近环境温度状态、最大剩余温差与理论达标时间；
- 预测复盘结论，区分“升温快慢由材料决定”与“最终温度由环境温度决定”。

## 输入契约

统一信封保持 `{ version: 1, id, kind, config: { mode?: "interactive" | "demo" }, data, state? }`，`validateScienceInput(input, expected?)` 签名不变。`schemas["edu-sci-heat"]` 使用 `strictObject`，拒绝缺失字段、未知字段与错误类型。

`data` 必填字段如下：

| 字段 | 类型 | 范围或约束 | 单位 |
| --- | --- | --- | --- |
| `materials` | 三元材料数组 | 每项为 `copper` / `aluminum` / `glass` / `wood` | — |
| `initialTemperatureC` | 有限数字 | 0–40 | ℃ |
| `environmentTemperatureC` | 有限数字 | 40–100，且严格大于初温 | ℃ |
| `durationMin` | 整数 | 1–30 | min |
| `timeMin` | 有限数字 | 0–`durationMin` | min |

`state` 可携带快照 `{ mode, frame, params }`，其中 `params` 必须再次通过同一严格数据契约。面板的 `snapshot()` 返回该结构，宿主可通过 `input.state` 或 `restore(snapshot)` 恢复模式、演示步骤与参数。

内核直接调用时，越界、环境温度不高于初温、错误材料、非有限数值和未知字段会抛出 `HeatInputError`。该错误实现 `EduError` 的 `code`、`path`、`message`、`expected`、`received` 与 `hint`，并复用 `core-errors.ts` 的 `rangeError` 构造。

## 交互与演示

交互模式提供：

- 三个材料选择器，选择重复材料时与已有槽位交换，保持三块组合可直接操作；
- 初温 0–40 ℃、环境温度 40–100 ℃、观察时长 1–30 min 滑杆；
- 时间滑杆与曲线内时间游标，均按 0.25 min 步进；游标支持指针拖动、方向键、PageUp/PageDown、Home/End；
- 实时读数卡片、两两温差和最大温差、三条同屏温度曲线与环境温度虚线；
- 拖动预览在 `pointerup` 提交；`pointercancel`、Esc、失焦、窗口失焦和组件断开均恢复到拖动前状态。

演示模式固定使用 `[copper, aluminum, wood]`、初温 20 ℃、环境温度 80 ℃、时长 30 min，共四步：

1. 预测：先判断谁升温最快、最终谁温度最高。
2. 初期铜领先：`t = 1 min`，观察铜块明显领先。
3. 中期差距缩小：`t = 14 min`，观察快慢材料向同一环境温度收敛。
4. 末期同温：`t = 30 min`，三块与环境温度的剩余差均小于默认容差 `0.1 ℃`，展示预测复盘结论。

播放、暂停、上一步、下一步统一使用 `PlaybackController`。受控输入含 `state` 时，交互与播放只派发 `edu:intent`，等待宿主回写新输入；非受控输入在本地更新后派发 `edu:change`。事件载荷统一为 `{ version, id, kind, seq, action, payload }`。

## 选择器与状态属性

组件标签为 `edu-sci-heat`，不依赖 WebGL。宿主可设置 `theme="dark|light|projector"` 与 `data-classroom`；所有组件自有颜色均引用 `--_edu-*` 令牌，无硬编码十六进制颜色，无裸计时器。

| 选择器或属性 | 用途 |
| --- | --- |
| `[data-heat-panel]` | 主面板根节点 |
| `[data-heat-mode="interactive"]` / `[data-heat-mode="demo"]` | 模式切换按钮 |
| `[data-heat-material="0|1|2"]` | 三块材料选择器 |
| `[data-heat-control="initial-temperature"]` | 初温滑杆 |
| `[data-heat-control="environment-temperature"]` | 环境温度滑杆 |
| `[data-heat-control="duration"]` | 观察时长滑杆 |
| `[data-heat-control="time"]` | 时间滑杆 |
| `[data-heat-chart]` | 可聚焦的时间游标与曲线区域 |
| `[data-heat-curve="<序号>:<材料>"]` | 对应材料温度曲线 |
| `[data-heat-cursor]` | 当前时刻垂直游标 |
| `[data-heat-temperature="<材料>"]` | 实时温度读数 |
| `[data-heat-difference]` | 最大温差与两两温差 |
| `[data-heat-summary]` / `[data-heat-equilibrium]` | 当前时刻说明与是否进入容差 |
| `[data-heat-demo]` / `[data-heat-step="prev|play|next"]` | 演示条与播放控制 |
| `[data-heat-review]` / `[data-heat-final-relation="equal"]` | 预测复盘与最终等温结论 |
| `[data-edu-error]` | `withErrorCard` 生成的可见结构化错误卡 |

## 验收反例

1. 同一时刻铜块温度高于木块，但 `t = 30 min` 时两者与环境温度之差都小于 `0.1 ℃`，两者温差也小于给定容差。“升温快”不能推出“最终温度高”。
2. 环境温度从 80 ℃ 提高到 95 ℃ 时，三块最终温度都提高到 95 ℃；只替换材料组合，最终温度仍等于环境温度。
3. 环境温度等于初温、`timeMin` 超过观察时长、材料未知、数值越界或出现未知字段时，契约或内核以结构化错误拒收并指出字段路径。

## 验证记录

- `node --experimental-strip-types --test tests/science-kernel.mjs`：6 项测试全部通过，含原有 `SCI00` 契约边界、公式与材料顺序、三条最小验收反例和严格 schema 快照约束。
- 对本次改动的 6 个 JS/TS 文件定向执行 `pnpm exec eslint -- ...`：0 error，0 warning。
- `pnpm exec tsc --noEmit`：通过。
- 按 HF13 切片约束未执行全量 lint、`pnpm verify`、构建、截图、manifest 生成、看板刷新或提交。

## 首版不包含

不开放自定义 `k`，不模拟真实测温误差、散热损失、材料尺寸变化、液体对流、相变或环境温度漂移。不提供移动端适配、3D 场景与 WebGL 依赖，也不提前抽取后续科学组件可能复用的曲线原子件。
