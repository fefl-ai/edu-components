# EduKit 全库组件样式与功能评估及优化计划

> 基于 `48fc1b0` 之后 7 个学科包（64 个组件）源码扫描与首页 3D 联动实测整理。

## 一、现状量化评估

| 学科包 | TS 源码数 | 总行数 | 最大单文件（行数） | 硬编码 `#hex` | 裸 `setTimeout` | 现状评价 |
| :--- | :---: | :---: | :--- | :---: | :---: | :--- |
| `it` | 62 | 19,147 | `knn-panel.ts` (880) | 0 | 0 | 令牌与 `PlaybackController` 收口最彻底；早期基础件视觉较朴素 |
| `math` | 19 | 7,317 | `blocks-panel.ts` (1,190) | 0 | 0 | `blocks-3d` 与 `simpson` 3D 表现佳；详情页对部分组件强制 2D |
| `physics` | 25 | 9,810 | `forces-panel.ts` (1,423) | 0 | 0 | `optics-3d` 精度高，但首页曾与详情页参数/光源位置脱节 |
| `chemistry` | 24 | 11,409 | `c05-scene.ts` (1,460) | 40 | 0 | 8 件 3D 实验台丰富，但仍余 40 处 `#hex` 未完全令牌化 |
| `science` | 17 | 7,695 | `foodweb.ts` (987) | 0 | 0 | 2D 交互与反例扎实，缺乏独立 3D 展台 |
| `geography` | 24 | 10,012 | `graticule-panel.ts` (1,371) | 0 | 0 | 3D 地球仪/等高线/四季表现突出，面板体积偏大 |
| `tech` | 13 | 3,231 | `system-panel.ts` (693) | 0 | 0 | 结构受力 3D 与流程关键路径清晰，体量最轻 |

## 二、核心问题诊断

1. **首页 3D 展品与详情页组件“所见非所得”**
   - `museum-3d.ts` 中 `phy-optics` 已对齐 `objectDistance=20, objectHeight=4` 并透传首页 `focalLength`，但 `sorter`、`tech-structure`、`geo-graticule`、`phy-circuit`、`phy-kinematics` 在首页仍使用简化版 `build*` 场景，与详情页完整组件的外观、参数初值和交互反馈存在落差。
   - `main.ts` 中 `enforce2DDisplay()` 对 `math-simpson`、`math-sampling`、`math-function`、`tech-workflow` 强制关闭 3D，削弱了部分学科的立体表现。
2. **早期组件与后期标杆组件的视觉分层**
   - `D2` 之后重做的 `edu-sort-search`、`edu-network`、`edu-logic-cpu` 具备过程飞线、对比脉冲与统一图例；而早期 `edu-signal`、`edu-expression`、`edu-branch`、`edu-loop` 仍偏静态表单风，缺乏统一动画与视觉焦点。
3. **化学包 `#hex` 残留与超大面板维护成本**
   - `packages/chemistry/src` 仍存在 40 处硬编码 `#hex`，在三主题（`dark` / `light` / `projector`）切换下局部配色不够统一。
   - `c05-scene.ts` (1,460 行)、`forces-panel.ts` (1,423 行)、`graticule-panel.ts` (1,371 行) 接近 1,500 行阈值，建议继续拆出渲染/控件子模块。

## 三、分阶段优化计划

| 阶段 | 优先级 | 优化内容 | 验收标准 |
| :--- | :---: | :--- | :--- |
| **P0 · 场景与详情统一** | 高 | 将首页 `sorter`、`tech-structure`、`geo-graticule`、`phy-circuit`、`phy-kinematics` 改为复用各包真实 `*3d` 场景或共享同一份参数状态，进入详情页时透传首页当前参数 | 从首页点击任意 3D 展品进入详情页，几何结构、参数初值与当前状态 100% 一致 |
| **P1 · 化学包令牌收口** | 高 | 清理 `packages/chemistry/src` 全部 40 处硬编码 `#hex`，接入 `--_edu-*` 语义令牌，并将 `tests/standard.mjs` 化学 `maxHex` 棘轮收紧至 `0` | 化学 8 件套在暗色/浅色/投影三主题下零硬编码色值且对比度达标 |
| **P2 · 早期 IT 基础件视觉升级** | 中 | 为 `edu-signal`、`edu-expression`、`edu-branch`、`edu-loop` 补齐 `D1` 语义图例、步进高亮过渡与统一工具栏 | 29 件 `it` 组件视觉密度、字号阶梯与交互反馈统一 |
| **P3 · 1,100+ 行面板二次拆分** | 中 | 拆分 `c05-scene.ts`、`forces-panel.ts`、`graticule-panel.ts`、`blocks-panel.ts` 的样式/几何/控件层 | 全库单文件不超过 1,000 行，`tsc` 与单测全绿 |
