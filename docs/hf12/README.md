# HF12 义务教育教具实拍与验收

2026-12-24 · PC 和大屏。首批在现有包内新增两件独立 2D 教具，精修七件三维化学实验台。[调研依据及后续批次](../textbooks/compulsory.md)

## 新组件

| 交互任务 | 桌面交互 | 1280×720 课堂 | 1920×1080 课堂 |
| --- | --- | --- | --- |
| [分数条](math.md)　点选涂色格，让两条等长纸带分别表示 1/2 与 2/4。改成 1/3 与 1/4，再比较每份长度。 | [交互](new-math-fraction.png) | [小屏 PC](pc-math-fraction-1280.png) | [大屏](pc-math-fraction-1920.png) |
| [杠杆](physics.md)　左侧 4 N × 0.8 m，右侧 2 N × 1.6 m。拖动右挂点观察平衡破坏，再切换反例。 | [交互](new-phy-lever.png) | [小屏 PC](pc-phy-lever-1280.png) | [大屏](pc-phy-lever-1920.png) |

画廊可搜索分数条、杠杆。课堂模式通过 1280×720、1366×768、1920×1080 视口检查。演示杠杆时隐藏已禁用的滑杆，图中标出力和力臂。模型只给出水平位置力矩与转动趋势。分数条分母为 1–12，分子不超过分母。

## 化学对照

前后两列是同一 1280×900 浏览器视口内的默认嵌入舞台。末帧为演示模式第 3 帧，大屏列为 1920×1080 视口中选择第二个对照实验的画面。气体着色、运动粒子和状态灯是教学标记。

| 实验 | 观察重点 | 改前 | 改后 | 演示 | 大屏对照 | 绘制调用采样 |
| --- | --- | --- | --- | --- | --- | --- |
| C02 水的电解 | 极性切换、气柱、刻度、漏气阀 | [原图](before-chem-water-electrolysis.png) | [现图](after-chem-water-electrolysis.png) | [末帧](demo-chem-water-electrolysis.png) | [氧气管漏气](big-chem-water-electrolysis.png) | 91 → 122 |
| C03 燃烧条件 | 样品形态、罩体位置、氧流及停机信标 | [原图](before-chem-combustion-conditions.png) | [现图](after-chem-combustion-conditions.png) | [末帧](demo-chem-combustion-conditions.png) | [温水 40 ℃](big-chem-combustion-conditions.png) | 67 → 94 |
| C04 质量守恒 | 天平刻度、横梁、密封状态 | [原图](before-chem-mass-conservation.png) | [现图](after-chem-mass-conservation.png) | [末帧](demo-chem-mass-conservation.png) | [敞口](big-chem-mass-conservation.png) | 162 → 182 |
| C05 气体制取 | 导管、旋塞、气密反馈、集气方向 | [原图](before-chem-gas-preparation.png) | [现图](after-chem-gas-preparation.png) | [末帧](demo-chem-gas-preparation.png) | [漏气](big-chem-gas-preparation.png) | 143 → 190 |
| C06 金属活动性 | 试管分开变色、浸入边界与沉积 | [原图](before-chem-metal-activity.png) | [现图](after-chem-metal-activity.png) | [末帧](demo-chem-metal-activity.png) | [铜条](big-chem-metal-activity.png) | 106 → 113 |
| C07 中和指示剂 | 滴管停靠、局部羽流和指示剂退色 | [原图](before-chem-neutralization-indicator.png) | [现图](after-chem-neutralization-indicator.png) | [末帧](demo-chem-neutralization-indicator.png) | [计划 41 次](big-chem-neutralization-indicator.png) | 61 → 73 |
| C08 过滤 | 玻璃棒接触、滤纸贴合、旁路颗粒 | [原图](before-chem-filtration.png) | [现图](after-chem-filtration.png) | [末帧](demo-chem-filtration.png) | [液面过高](big-chem-filtration.png) | 106 → 100 |

[电解与燃烧模型](c02.md) · [天平与集气装置](c04.md) · [金属、中和、过滤](c06.md)

## 证据与边界

- Edge 无头浏览器使用 SwiftShader。读取默认视角加载约 1.9 秒后，WebGL2 最近一次清除颜色缓冲区以来的 drawArrays、drawElements 及其实例化调用次数。该采样不能换算为硬件帧率或完整多通道渲染成本。电解器刻度、燃烧实验气泡与氧流合批后，初版的 140、110 次分别降至 122、94 次。后续优先检查 C05、C04 的透明层与重复零件。
- C08 的最大倾倒量与漏斗容量相等。可以演示液面过高、滤纸未贴壁，当前参数无法产生超容量溢出。未在实体教室大屏进行亮度、持续帧率或显存压力测试。
- 两件新教具均验证深色、浅色与投影主题下的面板宽度。先改变参数并保存快照，再重置、注入错误数据，最后用快照恢复，核对参数和错误卡。
- 通过本地构建包测试两条新子路径，不安装 Three.js。公开技能在临时目录重建并检查归档，仍为 44 个已发布标签。工作区 46 个标签中，散点图与记录表通过联动分析入口使用，画廊共 44 个入口。
