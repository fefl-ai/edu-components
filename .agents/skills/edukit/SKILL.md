---
name: edukit
description: Discover and integrate EduKit interactive 2D and 3D Web Components for K-12 teaching. Use when selecting components for classroom demonstrations, experiments, or interactive exercises, when wiring EduKit components into a web host, or when building a custom 3D teaching component after checking available packages.
---

# EduKit 选件与接入

## 主动发现并推荐组件

1. 从用户的学科、学段、概念、教学活动和 2D／3D 需求确定候选学科。跨学科时可并行查看相关包。
2. 主动运行 `node "<Skill目录>/scripts/catalog.mjs" <学科代号> --latest`。该模式用 npm 和 tar 读取公开 registry 的 `latest` 包，返回确切版本、组件清单、导出入口和 peer 依赖。发现过程在临时目录读取包，不向宿主安装。失败时可运行不带 `--latest` 的命令读取宿主已安装包，并说明只能依据本地版本推荐。
3. 用清单中的标签、Schema、示例及同版本包文档判断适配性。按教学目标推荐最贴合的组件，向用户说明标签、包版本、对应的教学活动和必要依赖。如果多个方案都合适，给出首选及有实际差异的备选；找不到匹配项时说明缺口。以已查证内容为准，避免猜测标签、交互能力和参数。
4. 静态展示代码片段交由宿主渲染。任意用户 Python 脚本或其他可执行脚本不属于组件输入。

| 学科 | 代号 | 根入口注册 |
|---|---|---|
| 信息科技 | `it` | `register2D()`，3D 按包导出单独注册 |
| 数学 | `math` | `registerMath()` |
| 物理 | `physics` | `registerPhysics()` |
| 通用技术 | `tech` | `registerTech()` |
| 化学 | `chemistry` | `registerChemistry()` |
| 小学科学 | `science` | `registerScience()` |
| 地理 | `geography` | `registerGeography()` |

### 清单格式

- 通用格式读取 `components[]` 的 `tag`、`schema`、`example`。复制 `example` 后按 Schema 改参。
- 化学数组格式读取 `kind`、`title`、`question`、`controls`。以 `kind` 作为标签，用每个控件的 `key` 和 `value` 构造 `data` 的默认值，修改时遵守控件取值范围及选项。脚本会生成通用形状的 `tag` 和 `example`，并保留控件约束。

## 默认协助安装

1. 有可写的目标宿主且用户需要使用组件时，推荐首选后默认在该项目里执行安装。用户只要清单、明确要求跳过安装或没有目标宿主时，提供准确的安装命令。根据宿主锁文件和 `packageManager` 使用对应的 npm、pnpm、Yarn 或 Bun；在 monorepo 中定位实际消费组件的子项目。
2. 已安装版本具备所选组件和所需功能时直接复用。缺包或确实需要新版能力时，安装刚查验的准确版本，例如 `pnpm add @cleverfengliang/<学科代号>@<已查验版本>`。由包管理器解析普通依赖，核对必需 peer；仅在所选组件需要可选 peer 时补装兼容版本（例如 3D 入口需要的 Three.js）。已有兼容 peer 可复用，遇到版本冲突时查找兼容组合并说明影响。
3. 安装后重新读取宿主清单，核对所选标签、版本和导出入口，随后验证可构建或挂载。公开查询结果用于推荐，实际接入以宿主安装结果为准。

## 注册和接线

1. 依据已安装版本的包导出和示例调用注册函数。单组件入口以该包的 `exports` 为准。使用 3D 时核对包声明的 Three.js peer 版本、场景入口和 WebGL2 要求，并按组件支持的行为验证降级。纯 2D 优先通过无需 Three.js 的入口注册。
2. 用清单中的 `tag` 创建元素，挂载前赋值 `el.input`。输入为 `{ version: 1, id, kind, config, data, state? }`，`id` 在宿主内唯一，`kind` 与标签一致。根据 Schema 选择交互、演示或受支持的漫游模式。
3. 先监听事件，再挂载。组件自维护状态时通过 `edu:change` 读取快照。受控模式由宿主提供 `state`，收到 `edu:intent` 后校验并以新对象回写。跨组件组合使用稳定 ID 对齐快照。
4. 用包导出的契约校验器（如有）或清单约束预检。收到 `edu:error` 时检查结构化详情与可见错误卡 `[data-edu-error]`，依据 `path`、`expected` 和 `hint` 修正后再提交。
5. 按组件支持的主题选择 `dark`、`light` 或 `projector`，课堂投影按需加 `data-classroom`，保留减弱动态效果偏好。卸载时调用 `dispose?.()`、移除 DOM 并清理宿主监听。


## 现有组件无法覆盖时，自定义 3D 组件

用户希望直接实现 3D 且现有发布组件无法覆盖时，说明清单中的具体缺口（如缺少所需机构、状态或反例），然后在目标项目中进入自定义实现流程。先找环境已加载的 `3dviz-pro-max` 或项目内的 `.agents/skills/3dviz-pro-max/SKILL.md`。公开 Skill 的使用者没有本地副本时，读取项目锁定版本的 [3dviz-pro-max 指南](https://raw.githubusercontent.com/viettranx/3dviz-pro-max/d077e0e68915c25be8e71d74684d3144fd1c2aca/skills/3dviz-pro-max/SKILL.md)，按需读取同目录相对引用，先弄清所选脚本的作用和运行条件。若暂时无法访问，说明外部指南未加载，仍可依照下面的交付步骤推进。

1. **定义教学目标和可验收行为**。明确学生要观察、操作或解释什么，列出关键状态、极端值和一个可复现的误区反例。核对科学依据，明确哪些现象是示意、哪些由可复算模型得出。
2. **先验证代表性器材**。按 3dviz-pro-max 核对轮廓、比例、零件关系、材质和观看距离。优先把最重要的器材做出可检查的首视图，结合全景和近景调整构图、灯光与材质，再扩展其余部分。沿用目标项目的渲染栈，按需选用 Three.js 程序化几何、Blender 资产或可合法使用的外部模型。
3. **用同一状态驱动交互和画面**。保持控件、读数、部件运动和镜头反馈一致。实现交互和演示模式，按需加入漫游、重置及可用的 WebGL 降级。接入 EduKit 组件库时，按项目契约提供输入校验、受控事件、结构化错误、最小示例与 manifest，并在卸载时释放动画、事件与 GPU 资源。
4. **验收实际运行结果**。在桌面和目标展示尺寸检查全景、近景、关键交互、极端状态、反例、重置和重复挂卸，确认遮挡、接触关系和读数正确。运行项目构建和测试，交付可运行组件、预览及已观察到的验证结果。
