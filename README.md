# edu-components

面向宿主 AI 的高保真 2D / 3D 交互组件库。首批 A、E、G、H、Q 已有本地原型，尚未发布。详见[模式与接入卡](docs/pilot.md)。

本机使用 Node 24、pnpm 11。执行 `pnpm install`、`pnpm build` 后双击 `dist/preview.html`，或使用 `pnpm dev`。构建后执行 `pnpm test`（需要 Edge 和 WebGL2）。预览全量内联仅供测试，标准构建按需加载 3D。

|要查的问题|权威文档|
|---|---|
|做什么、由谁负责|[产品边界](docs/prd.md)|
|每节需要什么、如何取舍|[教材选型](docs/textbook.md)|
|怎么拆、怎么组合|[技术方案](docs/tech_design.md)、[统一契约](docs/contract.md)|
|宿主如何发现与安装|[Skill 与接入](docs/integration.md)|
|怎样验证高保真|[专项规范](docs/fidelity.md)、[验收与维护](docs/acceptance_criteria.md)|
|先后顺序与决策点|[实施路线](docs/roadmap.md)|

## 按需续接开发

在项目中说“继续开发”，按照 [AGENTS.md](AGENTS.md) 读取[任务队列](docs/progress.md)和[验证记录](docs/verification.md)。运行 `pnpm resume` 可查看首个可执行任务、Git 状态和代码验证是否过期。它只检查本地状态，不启动后台服务或定时任务。任务顺序以队列为准，[路线图](docs/roadmap.md)描述阶段目标。
