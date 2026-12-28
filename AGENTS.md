# edu-components 项目开发约定（AI 主导推进 + 门禁固化）

本项目采用 **AI 主导推进** 协作模式：用户只需给出目标或“继续开发”，AI 自主按 `docs/progress.md` 队列连续推进任务切片，仅在遇到外部阻塞（`[!]`）、架构级/破坏性变更或正式发布授权时暂停确认。文档同步由门禁程序强制校验，不依赖口头约定。

1. **状态检查**：在项目根目录运行 `pnpm resume`，读取 [进度](docs/progress.md)、[最近验证](docs/verification.md)、[首批规格](docs/pilot.md) 与 [教材调研总览](docs/textbooks/README.md)，核对 `git status` 与近期提交。
2. **自主领单与推进**：优先恢复唯一进行中项 `[~]`，否则自动领取队首待办 `[ ]` 改为 `[~]`，无需重复询问已确认范围。遇到缺失外部输入则标 `[!]` 并写明解除条件，继续推进其他独立项；队列耗尽时汇报。
3. **切片实现与文档同步（强制）**：每个任务先写反例或断言，再实现并遵循 `docs/contract.md`、`docs/fidelity.md`、`docs/acceptance_criteria.md`。**凡改动代码，必须同步更新对应文档**（`docs/progress.md`、`docs/pilot.md`、`docs/textbooks/README.md` 等），并在本地维护好交互与演示模式（3D 可选漫游）。
4. **门禁与验证**：运行 `pnpm verify -- 文件1 文件2`（只列本轮改动的 JS/TS 文件）。脚本会**前置执行文档同步门禁**（无文档同步直接拦截），随后对传入文件执行 ESLint、构建、内核与浏览器测试、本地包打包及宿主验证，并更新 `docs/verification.md`。不得运行全量 lint。
5. **收尾与提交门禁**：验证通过后将切片改为 `[x]`，在 `docs/progress.md` 追加日期、变更、验收证据与限制，运行 `pnpm resume` 与 `pnpm gate` 确认文档全部同步。仓库已配置 `.githooks/pre-commit`（执行 `pnpm gate --staged`），未同步文档将拦截提交。未经要求不推送远程。

## 架构维护

先读 [架构与门禁](docs/architecture.md)。展示站通过 gallery/registry.json 接入普通组件，化学以实验表为准。保持入口薄、面板异步加载、学科包独立。禁止在入口重复维护注册表、按数组位置分类或把 Three.js 引入 2D 公共路径。新增模块同步补依赖边界和反例，预算调整需记录测量依据。CI、提交和本地验证共用 scripts/architecture.mjs。

## 支持终端

项目仅兼容 PC 和大屏。以桌面窗口、嵌入式宿主及大屏展示验收，不要求移动端适配。

## 3D 组件开发技能

新增、精修或视觉验收 3D 组件时，读取 [3dviz-pro-max](.agents/skills/3dviz-pro-max/SKILL.md)，按需检索建模、材质、科学表达与多视角检查资料。脚本在技能目录内运行。沿用项目教学契约、反例、交互与演示模式及性能要求。纯 2D 和宿主选件任务无需加载。该技能仅用于开发，不打入 npm 包或 edukit.zip。

上游固定为 [viettranx/3dviz-pro-max](https://github.com/viettranx/3dviz-pro-max/tree/d077e0e68915c25be8e71d74684d3144fd1c2aca/skills/3dviz-pro-max)，更新时保留上游 MIT 许可并重新验证。

## 发布与本机环境备注

- 本机 `~/.npmrc` 默认 `registry` 指向 `https://registry.npmmirror.com/`，而发布 token 仅绑定在 `https://registry.npmjs.org/`（切勿打印或读取 token 内容）。
- 检查登录与发布 npm 时**必须**显式带上 `--registry=https://registry.npmjs.org/`：
  - `npm whoami --registry=https://registry.npmjs.org/`
  - `npm publish ./dist/<pkg>.tgz --access public --registry=https://registry.npmjs.org/`
- npm 11 下相对路径**必须以 `./` 开头**（否则会被误解析为 GitHub `owner/repo` 简写导致报错）。
