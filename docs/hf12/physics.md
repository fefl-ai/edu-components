# HF12 初中物理杠杆平衡（edu-phy-lever）

## 组件边界

- 标签：`edu-phy-lever`
- 子路径：`@cleverfengliang/physics/lever`
- 注册：`registerPhysicsLever()`，同时由 `registerPhysics()` 注册
- 形态：纯 2D SVG 交互面板，不引入 Three.js，不依赖 WebGL
- 场景：理想水平杠杆，支点固定在中点，左右挂点始终位于支点两侧，两侧作用力均竖直向下
- 支持范围：PC 与大屏；不把移动端适配作为验收条件

## 输入契约

最小示例与 `packages/physics/examples.json` 中的 `edu-phy-lever` 一致：

```json
{
  "version": 1,
  "id": "edu-phy-lever-example",
  "kind": "edu-phy-lever",
  "config": { "mode": "interactive" },
  "data": {
    "leftForce": 4,
    "leftArm": 0.8,
    "rightForce": 2,
    "rightArm": 1.6
  }
}
```

字段范围：

| 字段 | 含义 | 范围 | 界面步长 |
|---|---|---:|---:|
| `leftForce` | 左侧竖直向下作用力 | 1–10 N | 0.5 N |
| `leftArm` | 左挂点到支点的水平力臂 | 0.2–1.6 m | 0.1 m |
| `rightForce` | 右侧竖直向下作用力 | 1–10 N | 0.5 N |
| `rightArm` | 右挂点到支点的水平力臂 | 0.2–1.6 m | 0.1 m |

严格信封拒绝未知字段、越界值、非有限值及与标签不匹配的 `kind`。非法输入保留上一有效快照，通过 `[role="alert"][data-edu-error]` 显示结构化错误，同时派发 `edu:error` 并输出 `console.warn`。

## 物理模型

- 左侧力矩：`M左 = leftForce × leftArm`
- 右侧力矩：`M右 = rightForce × rightArm`
- 净力矩：`M左 − M右`，正值表示左端下沉趋势，负值表示右端下沉趋势
- 平衡判据：两侧力矩差的绝对值不大于 `1e-9 N·m`
- 因为只比较两侧 `F·l`，等力不等臂与等臂不等力均会判为不平衡

内核 `evaluateLever(params)` 返回左右力矩、净力矩、力矩差、平衡状态、下沉趋势、力/力臂关系、反例类型和结论摘要。面板与演示回放共用同一内核。

## 教学预设与演示步

| 步序号 | `data-lever-preset` | 参数（左 / 右） | 结果 |
|---:|---|---|---|
| 0 | `balanced` | 4 N × 0.8 m / 2 N × 1.6 m | 平衡，破除“力必须相等” |
| 1 | `equal-force` | 3 N × 0.6 m / 3 N × 1.2 m | 不平衡，反例：等力不等臂 |
| 2 | `equal-arm` | 2 N × 1.0 m / 5 N × 1.0 m | 不平衡，反例：等臂不等力 |
| 3 | `inverse-balance` | 6 N × 0.4 m / 2 N × 1.2 m | 平衡，小力臂配大力 |

进入演示模式后锁定滑块、拖动挂点和预设按钮，可播放、暂停、上一步、下一步与跳转。交互和演示切换均先暂停并保留当前参数与帧。

## 控件与选择器

- 根面板：`[data-lever-root]`
- 交互画布：`[data-lever-stage]`
- 拖动挂点：`[data-lever-handle="left"]`、`[data-lever-handle="right"]`
- 参数滑块：`[data-lever-control="left-force"]`、`left-arm`、`right-force`、`right-arm`
- 预设按钮：`[data-lever-preset="balanced"]`、`equal-force`、`equal-arm`、`inverse-balance`
- 模式按钮：`[data-lever-mode="interactive"]`、`[data-lever-mode="demo"]`
- 回放按钮：`[data-lever-play]`、`[data-lever-step="prev"]`、`[data-lever-step="next"]`
- 重置按钮：`[data-lever-reset]`
- 力矩条：`[data-lever-torque-bar="left"]`、`[data-lever-torque-bar="right"]`
- 数值区：`[data-lever-metric="left-torque"]`、`right-torque`、`difference`、`state`
- 状态条：`[data-lever-status]`、`[data-lever-summary]`

挂点支持指针水平拖动与键盘操作。`ArrowLeft`/`ArrowDown` 减小力臂，`ArrowRight`/`ArrowUp` 增大力臂，`PageUp`/`PageDown` 调整 0.2 m，`Home`/`End` 到边界。拖动期间仅预览，释放后提交一次变化；按 `Esc`、失焦、`pointercancel` 或窗口失焦会取消并恢复起点。

## 主题与响应

- 复用同包 `physicsTokensStyles`、`withErrorCard`、`PlaybackController` 与 `registerPhysicsElement`
- 只引用 `--_edu-*` 私有令牌，不写硬编码颜色
- 支持 `theme="dark" | "light" | "projector"` 与 `data-classroom` 投影放大
- 同标尺力矩条、左右挂点、数值区和结论条共用同一即时快照，拖动预览时同步更新

## 快照与受控接入

`snapshot()` 返回 `{ mode, frame, params }`。宿主将完整 `state` 回填到 `input` 时进入受控模式，组件只派发 `edu:intent`，收到有效回写后提交。受控演示每次只请求下一帧，未收到对应回写前不会继续推进。`reset()` 在非受控模式恢复首次有效快照，在受控模式派发 `action: "reset"` 意图。

## 验证范围

- `tests/physics-kernel.mjs`：覆盖平衡条件、力矩大小与方向、两类反例、预设、越界求值与严格契约
- 定向 TypeScript 检查与改动文件 ESLint 通过
- 模型为理想水平杠杆，不模拟梁质量、弹性形变、支点摩擦或非竖直斜向作用力
