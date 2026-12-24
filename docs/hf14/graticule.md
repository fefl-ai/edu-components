# edu-geo-graticule 经纬网定位规格细化

依据：`docs/specs/compulsory-c.md` 的“edu-geo-graticule 经纬网定位（初中）”与 `docs/component-standard.md`。适用 PC 和大屏课堂，不做移动端。

## 输入与契约

- 组件类型：`edu-geo-graticule`，标签：`<edu-geo-graticule>`。
- 统一信封：`{ version: 1, id, kind, config: { mode?: "interactive" | "demo" }, data, state? }`。
- `data` 为严格对象，未知字段拒收：
  - `marker`、`reference`：均为严格对象 `{ latitude, longitude }`。
  - `latitude`：有限数 `−90–90`，北纬为正、南纬为负。
  - `longitude`：有限数 `−180–180`，东经为正、西经为负。
  - `gridStepDeg`：可选 `15 | 30`，缺省按 `15` 处理。
- 最小示例：日界线两侧标记点与对照点，纬度为 `22°` / `−18°`，经度为 `179°` / `−179°`，网格 15°。

## 内核模型

1. 纬度读数：正值“北纬”，负值“南纬”，零为“赤道”；半球 `north | south | equator`。
2. 经度读数：正值“东经”，负值“西经”，零为“本初子午线”，`±180°` 为“180°经线”；东、西经方向单独输出。
3. 东西半球按初中地理常用分界 `20°W–160°E`：`−20 < λ < 160` 为东半球，其余为西半球，边界线标为 `boundary`。
4. 两点直接经度差 `directLongitudeDifferenceDeg = |λA − λB|`；最小经度差
   `longitudeDifferenceDeg = min(|λA − λB|, 360 − |λA − λB|)`，结果限定 `0–180`。
5. 同半球判定同时给出南北半球、东西半球两个布尔值，并提供两者同时成立的 `sameHemisphere`。位于赤道或东西半球分界线时不判为同半球。

## 反例断言

- 179°E（`179`）与 179°W（`−179`）的经度绝对差为 `358°`，最小经度差必须为 `2°`。
- `180°` 与 `−180°` 是同一经线，最小经度差必须为 `0°`。
- 纬度 91、经度 −181、未知字段和缺失对照点均由契约返回带 `code`、`path`、`hint` 的结构化错误。
- 30°N/120°E 与 35°N/130°E 判为同北半球、同东半球、同半球；30°N 与 30°S 判为不同南北半球。
- 179°E 与 179°W 的“东经/西经”方向不同，但按 20°W–160°E 分界二者都属西半球，内核须分别输出方向与半球，避免混淆。
- 绕过契约直接调用内核时，越界参数抛出带 `eduError` 的结构化 `GraticuleInputError`。

## 交互、3D 与课堂

- 3D：单个地球球体（粗糙低反射材质、无折射）、15°/30° 经纬网合批线、赤道与本初子午线/180°经线强调线、实例化标记球与定位杆。禁用 `transmission`，低 `envMapIntensity`，不修改共享 bloom。
- 标记点与对照点均可直接在地球表面拖动；射线命中球面后换算经纬度并取整到 1°。滑杆输入与拖动都经过同一状态提交路径。
- 对照点预设：日界线两侧、同半球、西半球、东半球。
- 交互模式：拖动标记点、4 个经纬度滑杆、15°/30° 网格切换、预设切换、3D/2D 切换。
- 面板显示两点经纬度读法、东西经/南北纬、东西半球、直接经度差、最小经度差和同半球判定，并明确提示 `358°` 需要取 `360° − 358° = 2°`。
- 演示模式由 `PlaybackController` 驱动 4 帧：认读经纬度 → 跨日界线 2° → 同半球对照 → 换到西半球。演示中只展示步骤，不接收编辑。
- 所有样式只引用 `--_edu-*`，零 `#hex`；三主题、`data-classroom`、`withErrorCard`、受控 `edu:intent`、`snapshot()` / `restore()` 与窗口失焦取消恢复均接入。

## 稳定选择器

- `[data-graticule-panel]`、`[data-graticule-mode]`、`[data-graticule-grid]`、`[data-graticule-preset]`
- `[data-graticule-input]`、`[data-graticule-reset]`、`[data-graticule-map]`、`[data-edu-3d]`
- `[data-graticule-marker-lat]`、`[data-graticule-marker-lon]`、`[data-graticule-reference-lat]`、`[data-graticule-reference-lon]`
- `[data-graticule-longitude-diff]`、`[data-graticule-same-hemisphere]`、`[data-graticule-marker-hemisphere]`
- `[data-graticule-demo]`、`[data-graticule-step="prev|play|next"]`、`[data-graticule-summary]`

## 验证记录

- 内核测试：`node --experimental-strip-types --test tests/geography-kernel.mjs`，10/10 通过（GEO00–GEO09）。
- 改动文件 ESLint：10 个改动 TS/JS 文件定向检查通过，0 error / 0 warning。
- 定向 TypeScript 检查：`pnpm exec tsc --noEmit` 通过。
- 按本任务约束未运行：全量 lint、`pnpm verify`、构建、浏览器截图、manifest 生成、看板、门禁与提交。
