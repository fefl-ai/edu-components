# EduKit · K-12 3D 互动科学实验室

> **画廊预览**　PC 和大屏可在目录搜索「分数条」「杠杆」「浮力」「热传递」「食物网」「积木」「等高线」「经纬网」。57 个标签对应 55 个画廊入口，散点图和记录表由联动分析组合展示。义务教育 A/B/C 三批与 HF15 扩展已全部发布。[义务教育计划](docs/textbooks/compulsory.md) · [HF15 实拍](docs/hf15/README.md)

面向中小学的高保真 **2D / 3D 交互教学 Web Components**，覆盖信息科技、数学、物理、通用技术、化学、小学科学与初中地理七学科。为教师、开发者与宿主 AI 提供可独立调用、组合、换肤的专业实验组件。

[![npm version](https://img.shields.io/npm/v/@cleverfengliang%2Fit.svg)](https://www.npmjs.com/package/@cleverfengliang/it)
[![components](https://img.shields.io/badge/components-Lit%20Web%20Components-324fff.svg)](https://lit.dev)

**在线 3D 画廊**：<https://fefl-ai.github.io/edu-components/> · **文档中心**：<https://fefl-ai.github.io/edu-components/docs/>

![3D 科学美术馆](docs/showcase/museum-3d.png)

> 首页是一座可自由漫游的 **3D 科学美术馆**：WASD 走动、拖拽环顾、点击展台飞近，13 项真实 3D 模型按学科分厅陈列，一键进入完整实验台。

## 为什么选择 EduKit

- **真 3D，而非 2D 换坐标系**：只有生活化器材与空间关系承载知识的组件才做 3D（透镜光具座、闭合电路、智能分拣、结构受力、8 项化学实验），程序化 PBR 材质 + 真实环境反射。
- **可复算的专业内核**：参数与现象同帧联动，支持单步、回退与可序列化快照，结论可复算而非动画演示。
- **反例驱动教学**：内置高频误区反例——遮住半个透镜仍成完整但亮度减半的像、电解水氢氧 2:1、密闭质量守恒、过滤“一贴二低三靠”、酸过量酚酞无色但≠中性。
- **统一契约 + AI 自修正**：严格 JSON Schema、TS 类型、结构化 `edu:error`（含 `hint`），宿主 AI 可自动选件、接线与纠错。
- **课堂友好**：交互/演示双模式、三主题（深色/亮色/高对比投影）、`data-classroom` 大字号、离线单文件交付、本地处理不收集数据。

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
| `@cleverfengliang/math` | 小学/初中/高中数学 | 6 | npm `0.2.2` 已发布 | 仅积木 |
| `@cleverfengliang/physics` | 初中/高中物理 | 7 | npm `0.3.0` 已发布 | 3 件 |
| `@cleverfengliang/tech` | 高中通用技术 | 2 | npm `0.1.2` 已发布 | 仅结构 |
| `@cleverfengliang/chemistry` | 初中化学 | 8 | npm `0.1.3` 已发布 | 8 件 |
| `@cleverfengliang/science` | 小学科学 | 2 | npm `0.1.2` 已发布 | 纯 2D |
| `@cleverfengliang/geography` | 初中地理 | 3 | npm `0.2.0` 已发布 | 2 件 |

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
pnpm dev        # 启动 3D 美术馆展示站
pnpm build      # TypeScript 检查 + Vite 构建 + 离线预览
pnpm test:unit  # 内核/契约/标准/评测（CI 无浏览器模式）
pnpm test       # 内核/契约/标准/评测 + 浏览器回归（本机默认 Edge，CI 可切 Chromium）
pnpm verify -- path/to/changed.ts   # 定向 ESLint + 构建 + 测试 + 打包 + 宿主
```

环境：Node.js 24、pnpm 11、浏览器回归使用本机 Microsoft Edge、3D 需 WebGL2。

## 文档

| 想了解的内容 | 文档 |
|---|---|
| 产品边界与参与方职责 | [产品边界](docs/prd.md) |
| 教材章节、学习难点与组件映射 | [教材选型](docs/textbook.md)、[全学段调研](docs/textbooks/README.md) |
| 模式、调用卡与已知限制 | [组件使用卡](docs/pilot.md) |
| 输入、事件、状态和材质槽 | [统一契约](docs/contract.md) |
| npm 安装与宿主接入 | [Skill 与接入](docs/integration.md) |
| 3D 必要性评估与化学逐件方案 | [3d-necessity](docs/3d-necessity.md)、[chemistry-plan](docs/chemistry-plan.md) |
| 当前任务、阻塞项与完成证据 | [开发进度](docs/progress.md)、[验证记录](docs/verification.md) |

## 已知限制

- 当前发布基线为常规桌面浏览器；物理触控屏多点手势与低端核显长时性能未作为发布门槛。
- 3D 组件为高保真教学示意，非厂商设备复刻，不用于实际控制。
- 表达式/分支/循环/流程图/问答使用受限模型，不执行任意用户脚本。
- 化学燃烧实验使用红磷或虚拟低燃点样品，不呈现真实白磷、不模拟危险药剂取用。
- 教材章节映射部分印次与节号未核验，实施前须按实际教材复核。
