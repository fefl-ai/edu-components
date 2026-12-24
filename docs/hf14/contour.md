# edu-geo-contour 等高线与剖面规格细化

依据：`docs/specs/compulsory-c.md` 的“edu-geo-contour 等高线与剖面（初中）”与 `docs/component-standard.md`。适用 PC 和大屏课堂，不做移动端。

## 输入与契约

- 组件类型：`edu-geo-contour`，标签：`<edu-geo-contour>`。
- 统一信封：`{ version: 1, id, kind, config: { mode?: "interactive" | "demo" }, data, state? }`。
- `data` 为严格对象，未知字段拒收：
  - `hills`：1–3 座确定性高斯山丘，每座含 `centerX`、`centerY`、`peakHeightM`、`width`。
  - `centerX`、`centerY`：`0–23` 的格点坐标，允许小数中心。
  - `peakHeightM`：`1–1000` m；`width`：`0.75–8` 格。
  - `contourIntervalM`：仅 `50 | 100 | 200`。
  - `profileStart`、`profileEnd`：`[x, y]` 整数格点，各坐标 `0–23`，两点不得重合。
- 最小示例：两座山丘，等高距 100 m，剖面端点 `[3, 14]` 至 `[20, 7]`。

## 内核模型

1. 高度场固定 `24 × 24`。格点 `(x, y)` 的高程为
   `clamp(Σ peakHeightM × exp(-((x-centerX)² + (y-centerY)²) / (2 × width²)), 0, 1000)`。
2. 每个格点间距定义为 `100 m`。等高线用 marching squares 逐单元生成；双线性歧义格以单元平均高程判定是否连通。每层线只输出线段端点，渲染层再贴到地形表面。
3. 剖面从起点到终点取 129 个等参数样本，每个样本在周围四格点做双线性插值。端点恰为格点，因此端点高程等于对应格点高程。
4. 水平距离 `D = hypot(dx, dy) × 100 m`，有符号高差 `Δh = hEnd - hStart`，真实坡度：
   - 比值：`slopeRatio = |Δh| / D`
   - 百分数：`slopePercent = slopeRatio × 100`
   - 角度：`angleDeg = atan(|Δh| / D) × 180 / π`
5. 等高距只参与等高线分层，不进入剖面端点高程与坡度公式。

## 反例断言

- 同一地形分别使用 50 m、100 m、200 m 等高距，剖面起点高程、终点高程、高差、水平距离、坡度比值、坡度百分数和坡度角严格相等。
- 50 m 等高距的等高线段总数大于 200 m；线更密不代表坡更陡。
- 任何格点高度均在 `0–1000 m`；重复计算得到完全相同的高度场和等高线。
- 4 座山丘、峰高越界、非法等高距、24 以上的格点、重合剖面端点、未知字段均由契约返回带 `code`、`path`、`hint` 的结构化错误。
- 绕过契约直接调用内核时，越界参数抛出带 `eduError` 的结构化 `ContourInputError`。

## 交互、3D 与课堂

- 3D：单张 24×24 高度网格、一个贴地等高线合批对象、一条剖面线、两个实例化端点手柄。材质使用低 `envMapIntensity`（约 0.25–0.34）、粗糙表面，不使用 `transmission`，不改共享 Stage 的 bloom 参数。
- 拖动 3D 端点时射线与地形相交，吸附最近整数格点；取消、失焦或窗口 blur 恢复拖动前快照。
- 交互模式：切换等高距、切换双峰/单峰/三峰预设、4 个端点坐标输入、3D/2D 切换；2D 地图也可拖动端点。
- 2D 剖面曲线与 3D 同屏，显示起终点高程、高差、水平距离、坡度百分数与角度。
- 演示模式由 `PlaybackController` 驱动 4 帧：同一地形 → 加密至 50 m → 改为 200 m → 更换剖面。演示中只展示步骤，不接收编辑。
- 所有样式只引用 `--_edu-*`，零 `#hex`；三主题、`data-classroom`、`withErrorCard`、受控 `edu:intent`、`snapshot()` / `restore()` 与窗口失焦清理均接入。

## 稳定选择器

- `[data-contour-panel]`、`[data-contour-mode]`、`[data-contour-preset]`
- `[data-contour-interval]`、`[data-contour-reset]`、`[data-contour-endpoint]`
- `[data-contour-profile]`、`[data-contour-map]`、`[edu-3d]` 容器 `[data-edu-3d]`
- `[data-contour-start]`、`[data-contour-end]`、`[data-contour-slope]`、`[data-contour-contour-count]`
- `[data-contour-demo]`、`[data-contour-step="prev|play|next"]`、`[data-contour-summary]`

## 验证记录

- 内核测试：`node --experimental-strip-types --test tests/geography-kernel.mjs`，10/10 通过（GEO00–GEO09）。
- 改动文件 ESLint：10 个改动 TS/JS 文件定向检查通过，0 error / 0 warning。
- 定向 TypeScript 检查：`pnpm exec tsc --noEmit` 通过。
- 按本任务约束未运行：全量 lint、`pnpm verify`、构建、浏览器截图、manifest 生成、看板、门禁与提交。
