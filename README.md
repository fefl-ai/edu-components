# EduKit · K-12 3D 互动科学实验室

> **画廊预览**　目录收录 72 个组件，其中 26 个提供 3D 舞台。搜索「截面」「曲柄」「磁场」可打开最新三个实验台。64 个标签已发布，另有 8 个工作区候选。[扩展计划与实拍](docs/lab02/README.md) · [义务教育计划](docs/textbooks/compulsory.md) · [STUDIO01 设计说明](docs/studio/README.md)

> **手机浏览**　320–430 像素竖屏和手机横屏已提供独立布局：首页保留完整 3D 展厅主体，目录与导览触控可达，移动端使用镜头按钮替代滚轮、隐藏键盘漫游和桌面快捷键。见[移动端方案与实拍](docs/mobile.md)。

面向中小学的高保真 **2D / 3D 交互教学 Web Components**，覆盖信息科技、数学、物理、通用技术、化学、小学科学与初中地理七学科。为教师、开发者与宿主 AI 提供可独立调用、组合、换肤的专业实验组件。

[![npm version](https://img.shields.io/npm/v/@cleverfengliang%2Fit.svg)](https://www.npmjs.com/package/@cleverfengliang/it)
[![components](https://img.shields.io/badge/components-Lit%20Web%20Components-324fff.svg)](https://lit.dev)

**在线 3D 画廊**：<https://fefl-ai.github.io/edu-components/> · **文档中心**：<https://fefl-ai.github.io/edu-components/docs/>

![3D 科学教室](docs/showcase/museum-3d.png)

> 首页是一座可自由漫游的 **3D 科学教室**：WASD 走动、拖拽环顾、点击展台飞近，现场陈列 15 件可交互模型（含航天组合体、8 项化学实验与各学科器材），一键进入完整实验台。

## 为什么选择 EduKit

- **3D 围绕空间关系展开**：生活化器材、天体位置、地形与曲面展开由真实三维舞台承载。当前工作区 26 个画廊入口提供 3D 视图，其中 14 个随首页教室陈列、12 个在实验台内嵌显示；首页另设 1 件航天组合体展项，现场共 15 件模型。渲染采用程序化 PBR 材质与离线贴图。
- **可复算的专业内核**：参数与现象同帧联动，支持单步、回退与可序列化快照，结论可复算而非动画演示。
- **反例驱动教学**：内置高频误区反例——遮住半个透镜仍成完整但亮度减半的像、电解水氢氧 2:1、密闭质量守恒、过滤“一贴二低三靠”、酸过量酚酞无色但≠中性。
- **统一契约 + AI 自修正**：严格 JSON Schema、TS 类型、结构化 `edu:error`（含 `hint`），宿主 AI 可自动选件、接线与纠错。
- **课堂友好**：交互/演示双模式、三主题（深色/亮色/高对比投影）、`data-classroom` 大字号、离线单文件交付、本地处理不收集数据。

### 本轮升级内容

- [**正方体截面**](docs/lab02/section.md) `edu-math-section`　移动和旋转切平面，在立体与正投影中对照三至六边形的顶点、周长与面积。
- [**曲柄滑块机构**](docs/lab02/crank.md) `edu-tech-crank`　追踪两个销轴和滑块位置，检验曲柄转到 90° 时滑块是否恰在行程中点。
- [**直导线周围的磁场**](docs/lab02/field.md) `edu-phy-field`　移动测点并切换电流方向，比较磁场的切向方向和大小。
- 目录首次打开时再生成卡片。可以输入「物理 磁场」等多个关键词，或按学科、学段、3D 筛选。新增「投影、截面与展开」「从旋转到往复运动」导览，在原有电路导览中加入磁场实验。

### 圆锥、齿轮与单摆

- [**圆锥展开与扇形**](docs/expansion/cone.md) `edu-math-cone`　沿母线剪开圆锥，拖动展开进度，检查弧长和底面周长是否相等。
- [**齿轮传动与转速比**](docs/expansion/gears.md) `edu-tech-gears`　转动主动轮，加入或移除惰轮，比对输出转向和转速。
- [**单摆周期与能量**](docs/expansion/pendulum.md) `edu-phy-pendulum`　比较不同振幅下的周期，沿时间轴查看动能和重力势能的变化。
- 官网首页按需加载学科面板，三个新实验台可单独加载。课堂浅色控件与读数对比度同步调整。

### 月相、圆柱与实验台精修

- **月相观察台** `edu-sci-moon`：同一角度驱动太空轨道与地球观测双视角，支持朔望八相、斜视/俯视切换、离线月面纹理与 2D 回退。
- **圆柱展开** `edu-math-cylinder`：沿一条母线剪开直圆柱，两个底面铰接翻出，侧面连续展平为矩形，圆周长与面积读数同源。
- **3D 模型精修**：四季成因改用离线地球贴图、固定方向地轴与几何赤纬；等高线增加高程色带、地表侧壁和可隐藏剖切幕；直流电路改为共享实验台，接线、仪表与逐负载功率一致。
- **跨学科探究导览**：7 条问题路径串联 23 个实验步骤，保存本机探索进度，并在组件详情回链所属路径。

## 炫酷组件示例

### 化学 · 8 项可拖动 3D 实验台

拖动器材调参、拖拽背景旋转、滚轮缩放，支持条件对照与自动演示。

| 水的电解与气体体积比 | 密闭容器中的质量守恒 |
|---|---|
| ![水的电解](docs/chemistry/previews/chem-water-electrolysis-panel.png) | ![质量守恒](docs/chemistry/previews/chem-mass-conservation-panel.png) |
| `edu-chem-water-electrolysis` · 击穿“断电极也产气”，氢氧≈2:1 | `edu-chem-mass-conservation` · 密闭前后总质量相等，敞口逸出示数下降 |

| 过滤操作：一贴二低三靠 | 分子运动与扩散 |
|---|---|
| ![过滤](docs/chemistry/previews/chem-filtration-panel.png) | ![分子扩散](docs/chemistry/previews/chem-molecule-diffusion-panel.png) |
| `edu-chem-filtration` · 任一未靠合即失败，不除已溶解食盐 | `edu-chem-molecule-diffusion` · 罩合/移开大烧杯改变变红时机 |

另有燃烧条件、气体制取与收集、金属活动性、酸碱中和与酚酞等实验，完整目录以化学包清单为准。详见 [化学接入指南](.agents/skills/edu-chemistry/SKILL.md)。

### 物理 · 生活化器材 3D

| 凸透镜成像与半透遮挡 | 闭合电路与最大功率 |
|---|---|
| ![凸透镜](docs/hf03/phy-optics.png) | ![闭合电路](docs/hf-rollout/phy-circuit.png) |
| `edu-phy-optics` · 光具座主光线聚焦，遮挡半透镜像完整亮度减半 | `edu-phy-circuit` · 铜线回路电子珠流动，R=r 时输出功率极值 |

### 信息科技 · 3D 智能分拣

![智能分拣](docs/hf03/sorter.png)

`edu-sorter`：原生 Three.js 传送带 + 机械臂实时联动，光电延迟与漏抓反例，支持交互/演示/漫游三模式。

### 通用技术 · 结构受力与稳定性

![结构受力](docs/hf-rollout/tech-structure.png)

`edu-tech-structure`：四边形框架受侧推剪切变形 vs 三角形桁架抗剪；倾角超临界角时重心垂线落出支撑面倾倒。

## 七大学科包

| 包 | 学科 | 组件数 | 状态 | 3D |
|---|---|---|---|---|
| `@cleverfengliang/core` | 共享令牌/契约/3D 底座 | — | npm `0.1.0` 已发布 | 可选 |
| `@cleverfengliang/it` | 信息科技 | 29 | npm `0.3.0` 已发布 | 仅分拣 |
| `@cleverfengliang/math` | 小学/初中/高中数学 | 9（工作区） | npm `0.2.2` 已发布 6 件，圆柱、圆锥、截面为候选 | 4 件 |
| `@cleverfengliang/physics` | 初中/高中物理 | 9（工作区） | npm `0.3.0` 已发布 7 件，单摆、磁场为候选 | 6 件 |
| `@cleverfengliang/tech` | 高中通用技术 | 6（工作区） | npm `0.2.0` 已发布 4 件，齿轮、曲柄滑块为候选 | 3 件 |
| `@cleverfengliang/chemistry` | 初中化学 | 8 | npm `0.1.3` 已发布 | 8 件 |
| `@cleverfengliang/science` | 小学科学 | 5（工作区） | npm `0.2.0` 已发布 4 件，月相为候选 | 仅月相 |
| `@cleverfengliang/geography` | 初中地理 | 6 | npm `0.3.0` 已发布 | 3 件（等高线、经纬网、四季） |

## 快速接入

```sh
# 2D 组件（不安装 Three.js）
pnpm add @cleverfengliang/it@0.3.0
# 需要 3D 组件时
pnpm add @cleverfengliang/it@0.3.0 three@0.180.0
```

```ts
import { registerBinary } from "@cleverfengliang/it/binary";
import { validateInput } from "@cleverfengliang/it/contracts";

registerBinary();

const payload = {
  version: 1 as const,
  id: "demo-binary",
  kind: "edu-binary" as const,
  config: { mode: "interactive" as const },
  data: { bits: [0, 1, 0, 0, 0, 0, 0, 1] },
};
const error = validateInput(payload, "edu-binary");
if (error) throw new Error(`${error.path}: ${error.message}`);

const component = document.createElement("edu-binary");
component.input = payload;
document.body.append(component);
```

Lit Web Components 可直接用于原生页面、Vue、React 等任意 Web 宿主。统一输入信封 `{ version, id, kind, config, data, state? }`、事件与材质槽约定见 [统一契约](docs/contract.md)。

## 面向宿主 AI 与技能市场

[edukit](.agents/skills/edukit/SKILL.md) 提供学科路由和统一接入流程，主动查询 npm 最新版清单、按教学目标推荐组件并默认协助在宿主安装，最终以宿主已安装包的 `manifest.json` 校验接入。组件包升级后可以继续使用同一份 Skill。技能市场可直接上传 [edukit.zip](release/skills/edukit.zip)，接入流程见 [技能说明](docs/skill-marketplace.md)。

## 展示站与开发

```sh
pnpm install
pnpm dev        # 启动 3D 科学教室展示站
pnpm build      # TypeScript 检查 + Vite 构建 + 离线预览
pnpm test:unit  # 内核/契约/标准/评测（CI 无浏览器模式）
pnpm test       # 内核/契约/标准/评测 + 浏览器回归（本机默认 Edge，CI 可切 Chromium）
pnpm verify -- path/to/changed.ts   # 定向 ESLint + 构建 + 测试 + 打包 + 宿主
```

环境：Node.js 24、pnpm 11、浏览器回归使用本机 Microsoft Edge、3D 需 WebGL2。

### 本地试用候选组件

在仓库内运行 `pnpm dev`，按目录名称或组件标签检索。在其他宿主内试用时，先执行 `pnpm build`，再在仓库根目录打包共享底座和所需学科。

```sh
node scripts/pack.mjs core
node scripts/pack.mjs math
node scripts/pack.mjs physics
node scripts/pack.mjs tech
```

从 `dist/` 中选取底座和相应学科的 `.tgz` 文件，在宿主内安装并配上 `three@0.180.0`。候选组件的注册函数与调用路径见[组件使用卡](docs/pilot.md)。

## 文档

| 想了解的内容 | 文档 |
|---|---|
| 产品边界与参与方职责 | [产品边界](docs/prd.md) |
| 教材章节、学习难点与组件映射 | [教材选型](docs/textbook.md)、[全学段调研](docs/textbooks/README.md) |
| 模式、调用卡与已知限制 | [组件使用卡](docs/pilot.md) |
| 输入、事件、状态和材质槽 | [统一契约](docs/contract.md) |
| npm 安装与宿主接入 | [Skill 与接入](docs/integration.md) |
| 3D 必要性评估与化学逐件方案 | [3d-necessity](docs/3d-necessity.md)、[chemistry-plan](docs/chemistry-plan.md) |
| STUDIO01 调研、设计稿与验收口径 | [设计说明](docs/studio/README.md) |
| 当前任务、阻塞项与完成证据 | [开发进度](docs/progress.md)、[验证记录](docs/verification.md) |

## 已知限制

- 当前发布基线为常规桌面浏览器；物理触控屏多点手势与低端核显长时性能未作为发布门槛。
- 工作区中的 `edu-sci-moon`、`edu-math-cylinder`、`edu-math-cone`、`edu-tech-gears`、`edu-phy-pendulum`、`edu-math-section`、`edu-tech-crank`、`edu-phy-field` 尚未发布；安装 npm 包时以对应版本清单为准。
- 3D 组件为高保真教学示意，不是照片级复刻、厂商设备模型或工程仿真，不用于实际控制；设计稿与实现差异以 [STUDIO01](docs/studio/README.md) 记录为准。
- 表达式/分支/循环/流程图/问答使用受限模型，不执行任意用户脚本。
- 化学燃烧实验使用红磷或虚拟低燃点样品，不呈现真实白磷、不模拟危险药剂取用。
- 教材章节映射部分印次与节号未核验，实施前须按实际教材复核。
