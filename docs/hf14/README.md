# HF14 义务教育 C 批实拍与验收

2026-12-24 起 · PC 和大屏。三路并行。数学积木三视图（math 包增加可选 three）、地理等高线剖面与经纬网（新建 `@cleverfengliang/geography` 包）、科学食物网各一路，主线统一集成。[调研依据与批次计划](../textbooks/compulsory.md)，[C 批规格](../specs/compulsory-c.md)。

## 新组件

| 组件 | 学科与学段 | 核心反例 | 交互 | 演示末帧 | 1280×720 课堂 | 1920×1080 课堂 |
| --- | --- | --- | --- | --- | --- | --- |
| 积木三视图 `edu-math-blocks` | 数学 · 小学高段至初中 | 相同正视图可对应不同深度搭法 | [交互](new-math-blocks.png) | [末帧](demo-math-blocks.png) | [小屏 PC](pc-math-blocks-1280.png) | [大屏](pc-math-blocks-1920.png) |
| 等高线与剖面 `edu-geo-contour` | 地理 · 初中 | 改变等高距，真实坡度不变 | [交互](new-geo-contour.png) | [末帧](demo-geo-contour.png) | [小屏 PC](pc-geo-contour-1280.png) | [大屏](pc-geo-contour-1920.png) |
| 经纬网定位 `edu-geo-graticule` | 地理 · 初中 | 179°E 到 179°W 最小经度差为 2° | [交互](new-geo-graticule.png) | [末帧](demo-geo-graticule.png) | [小屏 PC](pc-geo-graticule-1280.png) | [大屏](pc-geo-graticule-1920.png) |
| 食物网 `edu-sci-foodweb` | 科学 · 小学高段至初中 | 移除一条路径仍有其他食物来源 | [交互](new-sci-foodweb.png) | [末帧](demo-sci-foodweb.png) | [小屏 PC](pc-sci-foodweb-1280.png) | [大屏](pc-sci-foodweb-1920.png) |

接入说明。[积木三视图](blocks.md) · [等高线剖面](contour.md) · [经纬网](graticule.md) · [食物网](foodweb.md)。画廊增至 51 入口，学科筛选新增「地理」。积木/等高线/经纬网为面板内嵌 3D 舞台（标记 3D，按子路径加载，three 可选 peer），不进美术馆；食物网纯 2D。课堂模式在 1280×720、1366×768、1920×1080 三档视口无溢出。

## 证据与边界

- 内核、契约、标准与评测共 212 项自动化测试通过。浏览器回归覆盖画廊 51 入口、新组件交互反例（积木投影格数、等高距改坡度不变、最小经度差 2°、食物网移除生产者路径中断）、快照往返、错误卡恢复、十二件组件课堂三档视口、六档宽度无横向溢出与离线微课。
- 六条本地构建包（math/physics/science/geography/tech/chemistry）干净宿主冒烟共 13 例通过。四条新子路径中积木/等高线/经纬网安装 three 后挂载零报错，食物网不安装 three 即可挂载。公开 Skill 仍为 44 个已发布标签，新标签以工作区标记隔离。
- 积木三视图为 4×4×4 整数格点、1–24 块；等高线为 24×24 确定性高斯地形、marching squares 与双线性插值剖面；经纬网最小经度差跨 180° 计算；食物网只处理给定关系、限长防环，不推算真实种群。
- 3D 材质遵守 HF03/HF12 配方（低环境反射、无 transmission、bloom 不改），方块与地形实例化/合批。绘制调用与硬件帧率未在实体教室大屏实测。
- 支持范围为 PC 与大屏。窄屏仅保留无横向溢出的布局 sanity 回归，不做移动端交互设计。
