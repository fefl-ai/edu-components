# HF13 义务教育 B 批实拍与验收

2026-12-24 · PC 和大屏。四路子代理并行。数学方格变换、物理浮力、小学科学热传递（新建 `@cleverfengliang/science` 包）各一路，化学 C01 精修与 C04/C05 绘制调用优化一路，主线统一集成。[调研依据与批次计划](../textbooks/compulsory.md)，[科学首件规格](../specs/science-v1.md)。

## 新组件

| 组件 | 学科与学段 | 核心反例 | 交互 | 演示末帧 | 1280×720 课堂 | 1920×1080 课堂 |
| --- | --- | --- | --- | --- | --- | --- |
| 方格变换 `edu-math-transform` | 数学 · 小学 5–6 | 同角度不同旋转中心，像顶点不同；旋转平移保持面积 | [交互](new-math-transform.png) | [末帧](demo-math-transform.png) | [小屏 PC](pc-math-transform-1280.png) | [大屏](pc-math-transform-1920.png) |
| 浮力 `edu-phy-buoyancy` | 物理 · 初中 | 完全浸没后继续下沉，均匀液体中浮力不变 | [交互](new-phy-buoyancy.png) | [末帧](demo-phy-buoyancy.png) | [小屏 PC](pc-phy-buoyancy-1280.png) | [大屏](pc-phy-buoyancy-1920.png) |
| 热传递 `edu-sci-heat` | 科学 · 小学 5–6 | 升温快不等于最终温度高，热平衡后三块同温 | [交互](new-sci-heat.png) | [末帧](demo-sci-heat.png) | [小屏 PC](pc-sci-heat-1280.png) | [大屏](pc-sci-heat-1920.png) |

接入说明。[方格变换](math-transform.md) · [浮力](buoyancy.md) · [热传递](heat.md)。三件均为纯 2D，零 Three.js，子路径 `/transform`、`/buoyancy`、`/heat`，画廊可搜索方格、浮力、热传递，学科筛选新增「科学」。课堂模式在 1280×720、1366×768、1920×1080 三档视口无溢出。方格变换课堂隐藏已禁用的角度与步进控件，保留读数、面积判据与对应顶点表。

## 化学精修与优化

C01 分子扩散按 HF12 标杆精修。大烧杯改带壁罩体并有独立停放架，小烧杯补刻度与弯月面，滴管瓶补厚壁与管内液柱，间距轨道与温度柱可读，粒子与变色前沿实例化。C04、C05 合批重复零件与透明层，关键结构与全部拖拽绑定保留。[精修与优化明细](chem.md)。

| 实验 | 改后 | 演示末帧 | 大屏对照 | 绘制调用采样 |
| --- | --- | --- | --- | --- |
| C01 分子扩散 | [现图](after-chem-molecule-diffusion.png) | [末帧](demo-chem-molecule-diffusion.png) | [拉开间距](big-chem-molecule-diffusion.png) | 80（HF12 未采样，无基线） |
| C04 质量守恒 | [现图](after-chem-mass-conservation.png) | [末帧](demo-chem-mass-conservation.png) | [敞口](big-chem-mass-conservation.png) | 182 → 132 |
| C05 气体制取 | [现图](after-chem-gas-preparation.png) | [末帧](demo-chem-gas-preparation.png) | [漏气](big-chem-gas-preparation.png) | 190 → 143 |

## 证据与边界

- 内核、契约、标准与评测共 191 项自动化测试通过。浏览器回归覆盖画廊 47 个入口、新组件交互反例、快照往返、错误卡恢复、八件组件课堂三档视口、六档宽度无横向溢出与离线微课。
- 主线实拍复核发现热传递曲线最初未渲染。插值模板在 SVG 内被 lit 以 HTML 命名空间创建，改用 `svg` 标签模板修复，并在浏览器回归中加入曲线命名空间与尺寸断言。t=0 同温文案不再区分最高最低。
- 五条本地构建包（math/physics/science/tech/chemistry）干净宿主冒烟通过。三条新子路径不安装 Three.js 即可挂载，科学包独立安装零运行时错误。公开 Skill 仍为 44 个已发布标签，新标签以工作区标记隔离。
- 绘制调用采样为 Edge SwiftShader 默认视角加载约 1.9 秒后、最近一次清除颜色缓冲区以来的 drawArrays/drawElements 及实例化调用次数，不能换算为硬件帧率。
- 热传递材料 k 为教学典型值非实测，只做升温方向。浮力为准静态竖直悬挂，不模拟加速动力学与液面上升。方格变换限整数格点与 90 度倍数。C05 导管按既有测试保留 transmission 0.5，ior=1、thickness=0 消除折射偏折。
- 支持范围为 PC 与大屏。窄屏仅保留无横向溢出的布局 sanity 回归，不做移动端交互设计。未在实体教室大屏验收亮度、持续帧率与显存压力。
