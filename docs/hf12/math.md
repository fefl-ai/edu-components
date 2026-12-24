# HF12 小学数学分数条比较

## 组件范围

- 标签：`edu-math-fraction`
- 子路径：`@cleverfengliang/math/fraction`
- 导出：`registerMathFraction()`、`MathFractionPanel`、`MathFractionInput`
- 适用学段：小学三至六年级
- 教学任务：在同一整体长度上比较两个分数，观察等值分数对齐，识别“分母越大，单个分数单位反而越小”的反例。
- 展示范围：PC 与大屏，纯 2D，无 Three.js 依赖。

## 输入信封

```json
{
  "version": 1,
  "id": "edu-math-fraction-demo",
  "kind": "edu-math-fraction",
  "config": { "mode": "interactive" },
  "data": {
    "left": { "numerator": 1, "denominator": 2 },
    "right": { "numerator": 2, "denominator": 4 }
  }
}
```

字段约束：

- `data.left` 与 `data.right` 均为严格对象，只能包含 `numerator`、`denominator`，未知字段会被拒绝。
- `denominator` 为 `1–12` 的整数。
- `numerator` 为 `0–denominator` 的整数，表示左侧起连续涂色的份数。
- `state.params` 与 `data` 结构一致，`state.frame` 为 `0–2` 的整数。
- `config.mode` 支持 `interactive` 与 `demo`；受控快照使用 `state.mode`。

演示快照示例：

```json
{
  "mode": "demo",
  "frame": 1,
  "params": {
    "left": { "numerator": 1, "denominator": 2 },
    "right": { "numerator": 2, "denominator": 4 }
  }
}
```

## 内核

`@cleverfengliang/math/kernels` 导出 `evaluateFraction()`。内核使用整数最小公倍数通分和最大公约数约分，不依赖浮点相等判断。

主要结果字段：

- `relation`：`left-greater`、`left-less`、`equal`
- `equal` 与 `equivalentFractions`：数值相等，以及不同分母表示同一数值
- `commonDenominator`、`alignedUnits`：通分后的共同份数与两侧份数
- `denominatorCounterexample`：同分子且分母较大的一侧数值反而更小
- `segments`：每一份的涂色状态，供条形渲染与点选交互使用
- `summary`：面向课堂展示的中文结论

关键反例：

- `1/2` 与 `2/4`：通分到 4 份，左右各占 2 份，`equivalentFractions` 为 `true`。
- `1/3` 与 `1/4`：共同分母 12，分别占 4 份与 3 份；右侧分母更大但数值更小，`denominatorCounterexample` 为 `true`。
- `0/4` 与 `4/4`：覆盖空条与整个整体边界。

## 交互与选择器

| 控件或区域 | 选择器 | 行为 |
|---|---|---|
| 左右分数条容器 | `[data-fraction-bar="left\|right"]` | 展示等长整体上的分割 |
| 可点选涂色格 | `[data-fraction-cell="left\|right:<索引>"]` | 索引从 0 开始；点击第 n 格涂到该格，再点当前最后一格减一份 |
| 分母滑杆 | `[data-fraction-den="left\|right"]` | 调整到 1–12；分母缩小时自动把分子压到新分母以内 |
| 分子加减按钮 | `[data-fraction-num="left\|right:dec\|inc"]` | 作为密集分割时的键盘与触控替代入口 |
| 等值预设 | `[data-fraction-preset="equivalent"]` | 切到 `1/2` 与 `2/4` 并返回交互模式 |
| 分母反例预设 | `[data-fraction-preset="denominator-trap"]` | 切到 `1/3` 与 `1/4` 并返回交互模式 |
| 模式切换 | `[data-fraction-mode="interactive\|demo"]` | 切换交互与三步演示 |
| 演示步进 | `[data-fraction-step="prev\|play\|next"]` | 上一步、播放/暂停、下一步 |
| 长度对齐尺 | `[data-fraction-alignment]` | 显示同一零点上的左右涂色长度 |
| 关系表达式 | `[data-fraction-operator]` | 输出 `1/2 = 2/4`、`1/3 > 1/4` 等关系 |
| 通分说明 | `[data-fraction-common]` | 显示共同分母与两侧份数 |
| 结论条 | `[data-fraction-status]` | 输出等值对齐、通分比较或分母反例结论 |
| 重置 | `[data-fraction-reset]` | 非受控时回到首次有效输入，受控时重新应用当前输入快照 |

演示模式共三步：

1. 比较 `2/3` 与 `1/2`
2. 等值对齐 `1/2` 与 `2/4`
3. 分母大反而小 `1/3` 与 `1/4`

## 状态、事件与校验

- 非受控模式：交互提交后派发 `edu:change`，`detail.payload` 为完整可序列化快照。
- 受控模式：输入带有 `state` 时，交互只派发 `edu:intent`，宿主回写新 `input` 后画面才提交，避免本地与宿主状态分叉。
- `snapshot()` 返回 `{ mode, frame, params: { left, right } }`；把该对象作为 `state` 回写可恢复当前画面。
- 非法字段、非法分母、分子大于分母或帧越界时，组件保留上一有效画面，派发带 `code`、`path`、`message`、`hint` 的 `edu:error`，并显示 `[role="alert"][data-edu-error]`。
- 断开连接时 `PlaybackController` 自动暂停，避免计时器泄漏。
- 主题沿用 `mathTokensStyles`，支持 `theme="dark"`、`light`、`projector` 与 `data-classroom`，样式只引用 `--_edu-*` 令牌。

## 验证

本轮内核与契约检查：

```sh
node --experimental-strip-types --test tests/math-kernel.mjs
```

局部代码检查仅针对本轮改动文件：

```sh
pnpm exec eslint -- packages/math/src/fraction.ts packages/math/src/fraction-panel.ts packages/math/src/contracts.ts packages/math/src/kernels.ts packages/math/src/index.ts tests/math-kernel.mjs
```
