# HF13 小学数学方格变换（edu-math-transform）

## 组件范围

- 标签：`edu-math-transform`
- 子路径：`@cleverfengliang/math/transform`
- 导出：`registerMathTransform()`、`MathTransformPanel`、`MathTransformInput`
- 适用学段：小学五至六年级图形运动
- 教学任务：在整数格点方格纸上选择旋转中心、旋转角度与方向、整数平移向量，观察原图、旋转后的中间像、最终像、对应顶点连线及面积不变。
- 展示范围：PC 与大屏，纯 2D，无 Three.js 依赖，不做移动端适配。

## 输入信封

```json
{
  "version": 1,
  "id": "edu-math-transform-example",
  "kind": "edu-math-transform",
  "config": { "mode": "interactive" },
  "data": {
    "vertices": [
      { "x": 2, "y": 2 },
      { "x": 5, "y": 2 },
      { "x": 5, "y": 4 },
      { "x": 3, "y": 4 },
      { "x": 3, "y": 6 },
      { "x": 2, "y": 6 }
    ],
    "rotationCenter": { "x": 6, "y": 5 },
    "angle": 90,
    "direction": "counterclockwise",
    "translation": { "dx": 1, "dy": 0 }
  }
}
```

严格字段约束：

- `data` 为 `strictObject`，仅允许 `vertices`、`rotationCenter`、`angle`、`direction`、`translation`。
- 方格纸固定为 `12×12` 个整数格点，模型坐标为 `x ∈ [0, 11]`、`y ∈ [0, 11]`。`y` 轴在数学模型中向上，面板映射到 SVG 时再翻转纵轴。
- `vertices` 为按边界顺序排列的 `3–12` 个整数格点，首尾自动闭合；相邻点不得重复，多边形须为简单多边形且面积大于 0。
- `rotationCenter` 为方格纸内的整数格点。
- `angle` 只能为 `90`、`180`、`270`。
- `direction` 只能为 `counterclockwise`（逆时针）或 `clockwise`（顺时针）；`180°` 时两者结果相同，但输入仍须显式给出。
- `translation.dx`、`translation.dy` 为 `-11–11` 的整数。
- `state.params` 与 `data` 结构一致；`state.frame` 为 `0–2` 的整数。
- `config.mode` 与 `state.mode` 仅允许 `interactive` 或 `demo`。
- 旋转后或最终平移后的任一顶点超出 `[0, 11] × [0, 11]`，契约校验拒绝该输入。

演示快照示例：

```json
{
  "mode": "demo",
  "frame": 1,
  "params": {
    "vertices": [
      { "x": 2, "y": 2 },
      { "x": 5, "y": 2 },
      { "x": 5, "y": 4 },
      { "x": 3, "y": 4 },
      { "x": 3, "y": 6 },
      { "x": 2, "y": 6 }
    ],
    "rotationCenter": { "x": 6, "y": 5 },
    "angle": 90,
    "direction": "counterclockwise",
    "translation": { "dx": 1, "dy": 0 }
  }
}
```

## 内核判据

`packages/math/src/transform.ts` 保持纯函数、零 DOM 依赖，经 `kernels.ts` 与 `index.ts` 导出：

- `rotateGridPoint(point, center, angle, direction)`：只用整数象限旋转，禁止用浮点三角函数，保证结果仍在整数格点。
- `translateGridPoint(point, translation)`：对旋转后的顶点追加整数平移。
- `polygonArea(vertices)`：鞋带公式 `|Σ(x_i·y_{i+1} − x_{i+1}·y_i)| / 2`，保留精确半整数面积。
- `evaluateTransform(params)`：固定执行“先旋转、后平移”，输出原图、旋转中间像、最终像、完整对应关系、面积判据与越界诊断。

旋转公式以中心 `(cx, cy)` 与相对位移 `(rx, ry) = (x − cx, y − cy)` 表示：

- 逆时针 `90°`：`(-ry, rx)`
- 顺时针 `90°`：`(ry, -rx)`
- `180°`：`(-rx, -ry)`
- 其余角度按 `90°` 与相反方向组合，所有运算保持整数。

最终像顶点为旋转后顶点加 `(dx, dy)`，即 `T(R(P))`。面积判据要求：

- `areas.before === areas.rotated === areas.after`
- `areas.preserved === true`

结果字段：

- `originalVertices`、`rotatedVertices`、`imageVertices`：三阶段顶点，顺序与输入一致。
- `correspondences`：每项含 `index`、`label`（`A`、`B`……）、`original`、`rotated`、`image`，构成原顶点到像顶点的一一映射。
- `correspondenceComplete`：映射数量、索引与顺序完整时为 `true`。
- `areas`：`before`、`rotated`、`after`、`preserved`。
- `bounds`：`rotatedInBounds`、`imageInBounds`、`inBounds` 与 `outOfBounds`。`outOfBounds` 逐项记录 `stage`（`rotated` 或 `image`）、`vertexIndex`、`point`。

### 越界与限位策略

内核不静默裁剪或改写坐标。即使图形越界，`evaluateTransform()` 仍返回精确计算结果与结构化 `bounds.outOfBounds`，便于测试和宿主诊断。契约层拒绝越界输入；面板交互收到越界候选时保持上一有效画面，并派发带 `code`、`path`、`message`、`expected`、`received`、`hint` 的 `RANGE` 错误。拖动预览按整数格点吸附，只接受仍在方格纸内的最后一个有效向量，取消或失焦时恢复到拖动前状态。

## 冻结反例

1. **同图同角不同中心**：默认 L 形保持不变，同取逆时针 `90°`，中心 `(6, 5)` 与中心 `(5, 5)` 的旋转像顶点必须不同。
2. **旋转与平移后面积严格不变**：默认 L 形依次旋转 `90°`、平移 `(1, 0)` 后，三个阶段面积精确等于 `8`，`areas.preserved` 为 `true`。
3. **对应顶点完整可查**：默认 6 个顶点一一对应，标签为 `A–F`，`correspondenceComplete` 为 `true`，且每项满足 `image = rotated + translation`。
4. **整数格点闭合**：任取 `90/180/270` 与顺逆时针组合，旋转结果坐标仍为整数。
5. **越界可诊断**：默认图形在 `(1, 0)` 平移后合法，改为 `(3, 0)` 平移时内核必须报告最终像越界；严格契约与面板交互均拒绝该候选。
6. **非法输入拒收**：未知字段、非 `90` 倍数角度、格点外坐标、重复顶点或自交多边形必须被严格契约或内核拒绝。

## 拆分边界

- `transform.ts`：只负责几何、面积、映射与越界诊断，不引用 Lit、Zod 或 DOM。
- `transform-panel.ts`：只负责交互、演示、SVG 展示、事件、快照、错误卡与主题样式。
- `contracts.ts`：登记 `edu-math-transform` 严格 schema，并复用 `core-errors.ts` 的 `kindError`、`describeIssue`、`rangeError`。
- 共享主题、错误卡与播放控制器直接复用包内 `core-*.ts`，不修改共享核心。

## 交互与选择器

| 控件或区域 | 选择器 | 行为 |
|---|---|---|
| 根面板 | `[data-transform-root]` | 交互与演示共用面板 |
| 当前模式 | `[data-transform-mode="interactive\|demo"]` | 切换交互与三步演示 |
| 方格纸画布 | `[data-transform-stage]` | 显示 `12×12` 格点、三阶段图形与对应连线 |
| 旋转中心格点 | `[data-transform-center="x:y"]` | 交互模式点击格点选择中心 |
| 中心坐标步进 | `[data-transform-center-axis="x\|y:dec\|inc"]` | 键盘与精细调整旋转中心 |
| 角度按钮 | `[data-transform-angle="90\|180\|270"]` | 切换旋转角度 |
| 方向按钮 | `[data-transform-direction="counterclockwise\|clockwise"]` | 切换逆时针或顺时针 |
| 平移向量步进 | `[data-transform-translate="dx\|dy:dec\|inc"]` | 以 1 格步进并执行越界限位 |
| 平移拖动柄 | `[data-transform-drag-handle]` | 在画布上拖动最终像，按整数格点吸附 |
| 原图 / 旋转像 / 最终像 | `[data-transform-original]`、`[data-transform-rotated]`、`[data-transform-image]` | 显示三阶段图形 |
| 对应顶点连线 | `[data-transform-link="<索引>"]` | 连接原顶点与当前目标像顶点 |
| 对应表 | `[data-transform-correspondence="<索引>"]` | 输出 `A (x,y) → A′ (x,y)` |
| 面积指标 | `[data-transform-area="before\|after"]`、`[data-transform-area-preserved]` | 显示面积严格相等判定 |
| 演示条 | `[data-transform-demo]` | 显示当前步骤与播放控制 |
| 演示步进 | `[data-transform-step="prev\|play\|next"]` | 上一步、播放/暂停、下一步 |
| 重置 | `[data-transform-reset]` | 非受控恢复基线；受控派发重置意图 |

演示模式固定三帧，由 `PlaybackController` 驱动：

1. 第 0 帧“原图”：显示原多边形、格点与旋转中心。
2. 第 1 帧“旋转”：显示绕所选中心旋转后的中间像及原顶点到旋转像的连线。
3. 第 2 帧“平移”：显示最终像、平移箭头及原顶点到最终像的完整对应连线。

## 状态、事件与校验

- 非受控模式：有效交互提交后更新本地画面并派发 `edu:change`，`detail.payload` 为完整可序列化快照。
- 受控模式：输入带 `state` 时，交互只派发 `edu:intent`，宿主回写新 `input` 后画面才提交。
- `snapshot()` 返回 `{ mode, frame, params }`；将该对象作为 `state` 回写可恢复当前画面与演示帧。
- `set input()` 先执行严格契约校验，再用内核复核面积与边界；非法输入保留上一有效画面，派发 `edu:error` 并显示 `[role="alert"][data-edu-error]`。
- 拖动过程中的 `pointerup` 提交最后有效整数向量；`pointercancel`、`lostpointercapture`、窗口失焦、`focusout` 与 `Escape` 均取消预览并恢复拖动前状态。
- 面板继承 `withErrorCard(LitElement)`，使用 `PlaybackController`，不含裸 `setInterval` / `setTimeout`。
- 样式只引用 `--_edu-*` 主题令牌，支持 `theme="dark"`、`light`、`projector` 与 `data-classroom`。
- 组件断开连接时暂停播放、取消拖动并移除窗口监听。

## 验证范围

本轮仅执行：

```sh
node --experimental-strip-types --test tests/math-kernel.mjs
pnpm exec eslint -- packages/math/src/transform.ts packages/math/src/transform-panel.ts packages/math/src/contracts.ts packages/math/src/kernels.ts packages/math/src/index.ts tests/math-kernel.mjs
npx tsc --noEmit
```

构建、浏览器回归、manifest 生成、看板与门禁由主代理统一处理。
