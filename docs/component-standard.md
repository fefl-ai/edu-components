# 组件扩展标准（面向 AI 的组件库）

本标准用于约束所有后续新增组件与学科包，避免再次出现跨包样式复制、主题不全、报错笼统、缺少机器可读契约、播放逻辑各自实现等问题。

**所有约束均由 `tests/standard.mjs` 自动检查（已接入 `pnpm test` 与 `pnpm verify`）。**

---

## 1. 核心单一来源（不得复制粘贴）

- 共享基础设施统一维护在 `packages/core/src/core-*.ts`：
  - `core-theme.ts`：三套主题令牌（`dark` / `light` / `projector`）、交互规范、通用原语、`renderLegend`、`registerEduElement`、`EDU_STEP_INTERVAL`
  - `core-errors.ts`：结构化错误构造器 `kindError` / `describeIssue` / `rangeError` 与 `EduError` 类型
  - `core-error-card.ts`：`withErrorCard` mixin（拦截 `edu:error` 显示可见错误卡并 `console.warn`）
  - `core-playback.ts`：`PlaybackController`（Lit `ReactiveController`，统一播放、暂停、断开清理）
- 修改 `packages/core/src/core-*.ts` 后，**必须**运行 `node scripts/sync-core.mjs` 同步到各学科包 `src/core-*.ts`。发布包保持自包含、不跨包引用。
- 禁止手改各包 `src/core-*.ts`；`tests/standard.mjs` 会通过 `driftedCopies()` 校验零漂移。

## 2. 主题令牌与零硬编码颜色

- 组件样式只允许引用 `--_edu-*` 私有令牌（由 `--edu-*` 公开令牌或 `theme="dark|light|projector"` 注入）。
- 主题枚举固定为 `dark | light | projector`，**新增令牌必须同时给出三套取值**，确保舞台背景、舞台前景、控件底色、主按钮、错误/警告条在浅色与投影下均可读。
- 主按钮渐变 `--_edu-accent-gradient` 只留给唯一主行动 `.primary`；选中态 `button[aria-pressed="true"]` 使用实底 `--_edu-accent-bright`。
- **棘轮基线（只减不增）**：
  - 新学科包与新组件硬编码 `#hex` 颜色上限为 **0**。
  - `packages/it/src` 存量基线为 **458**，后续改动只允许下降。

## 3. 结构化报错与可见错误卡

- 校验器必须返回 `EduError`（含 `code`、`path`、`message`、`expected`、`received`、`hint`），直接复用 `kindError` / `describeIssue` / `rangeError`。
- 禁止出现“请检查输入”“参数不合法”等无路径、无合法范围的笼统文案。
- 每个自定义元素类**必须**继承 `withErrorCard(LitElement)` 或 `Panel`（`Panel` 已接入 `withErrorCard`）：
  - 输入被拒绝时，在 Shadow DOM 顶部渲染 `[role="alert"][data-edu-error]` 错误卡（含错误码、字段路径、具体原因与修复建议），禁止静默失败。
  - 同时输出 `console.warn`，方便 AI 在终端/控制台读取并自修正。

## 4. 机器可读契约（Schema + 最小示例 + manifest）

- 每新增一个组件，必须同步：
  1. 在 `packages/<pkg>/src/contracts.ts` 的 `schemas` 中登记严格 zod schema（`strictObject`）。
  2. 在 `packages/<pkg>/examples.json` 中补齐同名最小合法 `input`。
  3. 运行 `node --experimental-strip-types scripts/build-manifest.mjs` 生成并校验 `packages/<pkg>/manifest.json`。
- `tests/standard.mjs` 会校验：所有 `manifest.json` 与代码一致、无过期、无缺项、无多余项，且每个 `example` 均通过对应包校验器。
- `@cleverfengliang/it` 打包时会同时导出 `./manifest.json` 与 `./schemas/*`。

## 5. 统一播放控制器

- 驱动演示步进必须使用 `PlaybackController`（默认间隔 `EDU_STEP_INTERVAL = 650ms`；连续动画型组件须显式传入 `interval`）。
- 禁止直接写 `setInterval` / `setTimeout`。
- **棘轮基线（只减不增）**：
  - `math`、`physics`、`tech` 及后续新包裸计时器上限为 **0**。
  - `packages/it/src` 存量基线为 **21**，随重构逐步迁出。

## 6. Skill 与组件目录

- 宿主已安装包的 `manifest.json` 是接入所用的组件目录。Skill 可以先读取 npm 最新发布包的清单做选件，再安装并复查宿主清单。新增组件时完善包内清单和示例，Skill 无需逐项登记、升版或重新打包。
- 通用清单提供 `tag / schema / example`。化学清单提供 `kind / controls` 和实验标题、问题。
- 教材映射与反例行为由组件规格和测试维护。Skill 更新集中在学科路由、清单格式或宿主接入契约变化时。
- 验证工作区候选组件时显式安装候选包，公开宿主仍按其已安装版本发现组件。

---

## 新增组件检查清单（每次扩展必走）

1. 纯函数内核 + 边界反例单元测试。
2. `contracts.ts` 增加严格 schema，校验器复用 `core-errors.ts`。
3. 组件继承 `withErrorCard(LitElement)`（或 `Panel`），样式只引 `--_edu-*`，播放使用 `PlaybackController`。
4. `examples.json` 添加最小合法示例，运行 `node --experimental-strip-types scripts/build-manifest.mjs`。
5. 同步更新 `docs/progress.md`，运行 `pnpm verify -- <改动文件>`（自动包含 `tests/standard.mjs`）。
