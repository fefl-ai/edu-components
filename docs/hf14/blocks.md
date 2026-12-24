# HF14 积木三视图（edu-math-blocks）规格细化

2026-12-24 · 小学高段至初中 · PC 与大屏。冻结依据见 [C 批规格](../specs/compulsory-c.md)。

## 范围与归属

- 组件标签：`edu-math-blocks`，归 `@cleverfengliang/math`，新增 `./blocks` 子路径。
- 数据与投影内核位于 `packages/math/src/blocks.ts`，纯函数、零 DOM、零 Three.js。
- 3D 舞台位于 `packages/math/src/blocks-3d.ts`，继承包内 `Edu3DStage`。Three.js 继续作为可选 peer；面板通过动态导入加载舞台，纯 2D 宿主不安装 Three.js 时仍可使用数学包其余组件。
- 主线负责 `manifest.json`、Skill 工作区标记、画廊、课堂挂载、浏览器验收与提交。本次切片只完成允许范围内的代码、测试和本文件。

## 输入契约

`data.cubes` 为 1–24 个不重复的单位立方体坐标。格点为 4×4×4 整数坐标，`x` 向右、`y` 向后、`z` 向上，三者均在 0–3：

```json
{
  "cubes": [
    { "x": 0, "y": 1, "z": 0 },
    { "x": 1, "y": 1, "z": 0 }
  ]
}
```

- 默认结构为 5 块 L 形：`(0,1,0)`、`(1,1,0)`、`(2,1,0)`、`(0,1,1)`、`(0,1,2)`。
- `examples.json` 的 `edu-math-blocks` 最小示例使用上述 5 块 L 形。
- `contracts.ts` 使用 `strictObject` 严格约束信封、配置、数据、状态与每个坐标，未知字段拒收。
- 演示帧 `state.frame` 限制为 0–3，分别对应原物、正视、侧视、俯视。

## 内核判据

### 投影定义与输出

对输入坐标集合严格按轴向正交投影，并去重后按格点坐标稳定排序：

- 正视图：沿 `y` 投影到 `xz`，输出 `{ x, z }` 占据格集合。
- 侧视图：沿 `x` 投影到 `yz`，输出 `{ y, z }` 占据格集合。
- 俯视图：沿 `z` 投影到 `xy`，输出 `{ x, y }` 占据格集合。
- `counts` 返回方块数与三视图占据格数，`projectionsWithinCubeCount` 判定三者是否均不大于方块数。

### 反例与比较

- 同一 `(x, z)` 上的前后两方块会在正视图中重合。移走一个仍有同列方块支撑正视投影的后排方块，正视图保持不变，俯视图因 `(x, y)` 减少而改变。
- `compareBlocks` 比较两个结构的三视图并给出 `frontSameButTopDifferent`。正视图相同只约束 `(x, z)` 占据格，不约束深度 `y`；因此同一正视图可以对应不同俯视图与不同搭法。
- 任一投影格数都不超过原始方块数，去重只会减少或保持数量。

### 结构化拒收

- 内核导出 `validateBlockCubes`，复用 `core-errors.ts` 的 `rangeError` 返回 `EduError`。
- 空集、超过 24 块、非整数、越界、重复坐标均拒绝；错误携带稳定 `code`、字段 `path`、`expected`、`received` 与修复 `hint`。
- `evaluateBlocks` 与 `projectBlocks` 对非法数据抛出 `RangeError`，面板与严格 schema 再把结构化错误送到可见错误卡。
- `applyBlockEdit` 提供纯函数添加/移除：重复添加、越界、超过 24 块、移除不存在坐标与移除最后一块均拒绝，供舞台点选与面板预览共用。

## 3D 舞台

`Blocks3DStage` 复用 `Edu3DStage`，负责：

- 单个 `InstancedMesh` 批量绘制 24 块以内的方块，避免逐块绘制调用。
- 射线拾取复用实例矩阵：移除工具点选已有方块；添加工具点选暴露面时添加到相邻格，点选底面网格时添加到该列最低空格。
- 指针按下先进入预览，抬起提交；移动超过阈值、`pointercancel`、窗口失焦或 Escape 取消并恢复原结构。
- 轨道拖拽、滚轮缩放与复位沿用 `Edu3DStage` 的 `OrbitControls`；面板提供全景、正视、侧视、俯视预设与复位视角。
- 当前投影使用一个实例化半透明格面加一条合并轮廓线；开启“隐藏原物”时只隐藏方块实例，当前投影轮廓保持可见。
- 材质遵守 HF03/HF12 配方：方块为低环境反射哑光实体（`envMapIntensity ≈ 0.34`、`roughness ≈ 0.52`、低清漆），不使用 `transmission`，投影为非 HDR 半透明面与普通线材质。Bloom 仍由共享舞台按原配方控制，不修改。
- 场景新增绘制调用预算：方块 1、底板 1、当前投影面 1、当前投影轮廓 1，共 4 次，加上共享舞台基础网格与阴影仍处于小场景范围。

## 面板与协议

### 模式与步骤

- 交互模式：添加/移除工具、结构复位、视角预设、视角复位、投影轮廓、隐藏原物。
- 演示模式：`PlaybackController` 自动步进，步骤为 `原物 → 正视 → 侧视 → 俯视`，可上一步、播放/暂停、下一步；相机与当前投影随步骤同步。
- 面板不创建裸 `setInterval` / `setTimeout`。

### 受控意图与快照

- `snapshot()` 返回 `{ mode, frame, params: { cubes } }`。
- 有受控 `state` 时，结构编辑、模式切换、步骤跳转和复位只发出 `edu:intent`，不直接改写宿主状态；宿主回写 `input` 后显示更新。
- 无受控状态时，提交后发出 `edu:change`。
- 演示受控播放采用等待宿主帧回写的握手，避免本地帧越过宿主快照。
- 指针预览期间面板渲染候选结构但不提交；取消时清除预览并恢复确认结构。

### 主题与课堂

- 样式只引用 `--_edu-*` 私有令牌，不包含硬编码颜色。
- 继承 `withErrorCard(LitElement)`，非法输入在 Shadow DOM 顶部显示结构化错误卡并输出 `console.warn`。
- 支持 `theme="dark|light|projector"`，通过属性观察同步 3D 舞台主题。
- 通过 `data-classroom` 压缩面板间距、辅助文案与舞台高度，目标在 1280×720 课堂容器内不产生横向或纵向溢出。

### DOM 选择器

- 根节点：`[data-blocks-root]`
- 模式：`[data-blocks-mode="interactive|demo"]`
- 工具：`[data-blocks-tool="add|remove"]`
- 视角预设：`[data-blocks-view="overview|front|side|top"]`
- 隐藏原物：`[data-blocks-hide-original]`
- 结构复位与视角复位：`[data-blocks-reset-structure]`、`[data-blocks-reset-view]`
- 演示条：`[data-blocks-demo]`，步骤按钮 `[data-blocks-step="prev|play|next"]`，步骤标签 `[data-blocks-step-label]`
- 计数：`[data-blocks-count="cubes|front|side|top"]`
- 三视图小格：`[data-blocks-grid="front|side|top"]`，占据格 `[data-blocks-cell="a,b"]`
- 状态摘要：`[data-blocks-status]`
- 3D 宿主：`[data-blocks-stage]`，射线拾取画布由 `Edu3DStage` 创建

## 验证记录

执行顺序固定为反例先行：先追加 HF14 断言并确认失败，再实现内核、契约、舞台与面板。

### 反例先行证据

- 先只在 `tests/math-kernel.mjs` 追加 5 项 HF14 断言并执行 `node --experimental-strip-types --test tests/math-kernel.mjs`，结果为 20 项中 15 通过、5 失败。失败点分别对应 `evaluateBlocks`、`validateBlockCubes`、`applyBlockEdit` 尚未导出，以及严格契约尚未登记 `edu-math-blocks`。
- 修正一条把重复三维坐标误作投影去重的测试输入后，最终结果如下。

### 最终结果

- `node --experimental-strip-types --test tests/math-kernel.mjs`：20 项全部通过，0 失败；其中 HF14 新增 5 项，原有 15 项保持通过。
- 定向 `pnpm exec eslint -- packages/math/src/blocks.ts packages/math/src/blocks-3d.ts packages/math/src/blocks-panel.ts packages/math/src/contracts.ts packages/math/src/kernels.ts packages/math/src/index.ts tests/math-kernel.mjs`：退出码 0，零告警。
- 仅针对 math 改动源文件的 `pnpm exec tsc --noEmit --strict --target ES2022 --module ESNext --moduleResolution Bundler --allowImportingTsExtensions --skipLibCheck ...`：退出码 0。
- 仓库根级 `pnpm exec tsc --noEmit` 当时退出码 1，输出只包含并行中的 `packages/geography/src/contour-3d.ts`、`graticule-3d.ts`、`contracts.ts` 与未完成的 `index.ts`；没有 `packages/math` 错误。按写入范围未处理这些并行文件。

### 未执行事项

- 按任务边界未运行 `pnpm verify`、构建、浏览器截图、`manifest.json` 生成、看板更新、门禁、全量 lint 或 Git 提交；由主代理统一处理。
- 1280×720 课堂容器已按 CSS 高度与间距约束实现，未在本切片执行浏览器实拍。
