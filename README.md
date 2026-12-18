# Edu Components

面向中小学信息学科的 2D / 3D 交互 Web Components 组件库，面向教师、开发者和宿主 AI。

[![npm version](https://img.shields.io/npm/v/@cleverfengliang%2Fit.svg)](https://www.npmjs.com/package/@cleverfengliang/it)

3D 组件画廊：[https://fefl-ai.github.io/edu-components/](https://fefl-ai.github.io/edu-components/)

文档中心：[https://fefl-ai.github.io/edu-components/docs/](https://fefl-ai.github.io/edu-components/docs/)

Edu Components 不负责生成整课课件。它提供可独立调用、组合和换肤的专业交互组件，让宿主 AI 或应用负责选件、布局、接线、业务流程和交付。组件侧重高成本交互与可复算的专业反馈，例如采样重建、表达式追踪、状态回退、矩形刷选、路径松弛、网络分包、控制滞回和 3D 分拣时序。

## 特性

- 28 个可注册组件，覆盖小学、初中、高中信息科技与信息技术核心内容
- 统一输入信封、严格 Schema、TS 类型和可序列化交互快照
- 所有公开可视组件支持交互模式与演示模式，3D 分拣额外支持漫游模式
- 提供可独立复用的散点、记录表、位格/字节、图画布和元素槽位等基础件
- Lit Web Components，可直接用于原生页面、Vue、React 或其他 Web 宿主
- 2D 入口不依赖 Three.js，3D 分拣按需安装 `three@0.180.0`
- 默认本地处理，不收集个人数据，不发起隐式公网请求

## 已发布包

当前 npm 版本：`@cleverfengliang/it@0.1.0`

```sh
# 2D 组件：安装 Lit 与 Zod，不安装 Three.js
pnpm add @cleverfengliang/it@0.1.0

# 需要使用 3D 智能分拣组件时
pnpm add @cleverfengliang/it@0.1.0 three@0.180.0
```

## 快速接入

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

const component = document.createElement("edu-binary") as HTMLElement & {
  input: unknown;
};
component.input = payload;
document.body.append(component);
```

也可以一次注册全部 2D 组件：

```ts
import { register2D } from "@cleverfengliang/it";

register2D();
```

## 组件目录

| 方向 | 组件标签 |
|---|---|
| 信号、程序与 3D 基线 | `edu-signal`、`edu-waveform`、`edu-parameter`、`edu-playback`、`edu-expression`、`edu-branch`、`edu-loop`、`edu-sorter` |
| 数据分析与机器学习 | `edu-scatter`、`edu-record-table`、`edu-linked-analysis`、`edu-clustering`、`edu-association`、`edu-knn`、`edu-cleaning`、`edu-stream-sampling` |
| 程序执行与媒体编码 | `edu-pathfinding`、`edu-sequence`、`edu-flowchart`、`edu-encoding`、`edu-binary` |
| 算法与数据结构 | `edu-sort-search`、`edu-structures` |
| 网络、控制、安全、推理与硬件 | `edu-network`、`edu-control-loop`、`edu-security`、`edu-qa-rules`、`edu-logic-cpu` |

完整选件触发条件、子路径和适用学段见 [信息学科组件 Skill](.agents/skills/edu-it/SKILL.md)。

## 统一契约

组件通过 `input` 接收统一信封：

```ts
interface Input<C, D, S> {
  version: 1;
  id: string;
  kind: string;
  config: C;
  data: D;
  state?: S;
}
```

- `config` 描述行为与模式，`data` 描述领域输入，`state` 保存可序列化交互状态
- 未传 `state` 时由组件维护状态，并通过 `edu:change` 提交变化
- 传入 `state` 时进入宿主受控模式，操作先发送 `edu:intent`，宿主确认回写后才提交
- 非法输入发送结构化 `edu:error`，并保留上一有效状态
- 组件提供 `snapshot()`、`reset()`、`dispose()` 与模式切换能力
- 包内提供 28 份 JSON Schema，可通过 `@cleverfengliang/it/contracts` 读取运行时 Schema 与 TS 输入类型

详细约定见 [统一组件契约](docs/contract.md)。

## 展示站

本地开发：

```sh
pnpm install
pnpm dev
```

打开终端显示的地址，可按名称、标签或类别筛选组件，并直接体验交互、演示与主题切换。

生产构建：

```sh
pnpm build
```

构建后可直接打开 `dist/preview.html`。标准构建按需加载 3D 分拣模块。

## 开发与验证

环境要求：

- Node.js 24
- pnpm 11
- 浏览器回归使用本机 Microsoft Edge
- 3D 分拣需要 WebGL2

常用命令：

```sh
pnpm dev              # 启动展示站开发服务
pnpm build            # TypeScript 检查、Vite 构建和离线预览生成
pnpm test             # 内核/契约测试与 Edge 浏览器回归
pnpm pack:it          # 生成 @cleverfengliang/it 本地包与 JSON Schema
pnpm test:host        # 在临时干净宿主安装并验证 2D/3D 接入
pnpm resume           # 读取任务队列、验证状态和 Git 状态
pnpm progress         # 从 Markdown 生成进度看板
```

提交代码时只对本次实际修改的代码文件执行 ESLint：

```sh
pnpm verify -- path/to/changed-file.ts
```

## 项目结构

```text
packages/it/src/     组件、专业内核、基础件、契约与样式令牌
tests/               内核、契约、浏览器与独立宿主测试
scripts/             打包、验证、AI 续接与进度看板脚本
docs/specs/          组件冻结规格
docs/textbooks/      中小学教材调研与组件映射
.agents/skills/      面向宿主 AI 的说明型 Skill
main.ts, art.ts      本地展示站入口与图示
```

## 文档

| 想了解的内容 | 文档 |
|---|---|
| 产品边界与参与方职责 | [产品边界](docs/prd.md) |
| 教材章节、学习难点与组件映射 | [教材选型](docs/textbook.md)、[全学段调研](docs/textbooks/README.md) |
| 模式、调用卡与已知限制 | [组件使用卡](docs/pilot.md) |
| 拆分原则与资源所有权 | [技术方案](docs/tech_design.md) |
| 输入、事件、状态和材质槽 | [统一契约](docs/contract.md) |
| npm 安装与宿主接入 | [Skill 与接入](docs/integration.md) |
| 验收门槛与维护流程 | [验收与维护](docs/acceptance_criteria.md) |
| 当前任务、阻塞项与完成证据 | [开发进度](docs/progress.md)、[验证记录](docs/verification.md) |
| 面向开发续接的规则 | [AGENTS.md](AGENTS.md) |

## 面向宿主 AI

[edu-it Skill](.agents/skills/edu-it/SKILL.md) 只负责向宿主 AI 说明组件目录、推荐触发场景、依赖条件和接入方式。实际安装依赖、注册组件、维护页面状态、处理事件和卸载资源均由宿主完成。

Skill 只收录已经发布且通过宿主验证的版本，不应把本地候选组件描述为可直接安装的正式组件。

## 已知限制

- 当前发布基线为常规桌面浏览器；物理触控屏多点手势和低端核显长时性能未作为当前发布门槛
- 3D 智能分拣是高保真教学运动学示意，不是厂商设备复刻，也不用于实际控制
- 表达式、分支、循环、流程图和问答组件使用受限模型，不执行任意用户脚本
- 当前发布 Skill 覆盖信息技术方向，其他学科将在完成教材选型与组件拆分后分批判入
