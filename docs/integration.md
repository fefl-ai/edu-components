# Skill 说明与宿主接入

这是说明规范，当前只有本地候选 tarball，尚无已发布 npm 包或可安装 Skill。未来 Skill 的描述应包含任务信号，如可逆算法追踪、编码联动、精确机构操作。用户安装后，宿主 AI 可在相关任务中主动查阅。Skill 仅包含组件目录、使用场景和接入参考。仅收录已发布并可核验的版本，候选不得作为可调用组件推荐。

## 每个组件的说明卡

1. 名称、版本、交互与演示入口、是否支持漫游、用途、适用和避免使用的场景、同类选择依据、基础件依赖与不拆原因。
2. 包名、精确版本、子路径、注册名、安装示例、最小输入、正常事件和错误示例、可组合对象。
3. 支持环境、必需和可选依赖及兼容范围、资源路径与尺寸、授权、内存和性能实测、离线支持级别。
4. 数据单位、有效范围、默认值、受控状态、能力、材质槽、CSS 变量、销毁方式和已知限制。
5. 专业事实来源、模拟假设、黄金样例与验收记录链接。未验证项标注未知，缺必需信息不发布。

例如 H 适合观察嵌套循环中控制转移和变量历史。仅展示代码时用宿主原生代码块。需要任意 Python 执行时不能选用仅消费轨迹的版本。Q 只用于具备对应装置模型和时序证据的分拣任务。

## 宿主职责

宿主匹配需求，检查本地已安装版本与锁文件，依说明卡使用项目已有包管理器安装缺少的兼容依赖，注册组件、传入数据、绑定事件、处理页面布局与交付。版本冲突先报告冲突范围，不强制升级。无匹配组件时不得虚构标签。Skill 自身不执行这些动作。

## 本地候选安装

组件包维护者在 `edu-components` 执行 `pnpm pack:it`，得到 `@cleverfengliang/it` 的本地 `.tgz` 安装包。宿主项目取得 tarball 后，使用现有包管理器安装本地文件。以下以 pnpm 为例：

```sh
# 2D 候选：会安装 Lit 与 Zod，不会安装 Three.js
pnpm add ./cleverfengliang-it-0.1.0.tgz

# 使用 Q 时由宿主显式补 Three.js
pnpm add ./cleverfengliang-it-0.1.0.tgz three@0.180.0
```

安装后可从 `@cleverfengliang/it/contracts` 读取 `schemas`、`validateInput` 和 `ComponentInput` 类型，JSON Schema 位于包内 `schemas/*.json`。本机 `pnpm test:host` 会在临时目录创建宿主、校验包哈希、确认 2D 依赖树没有 Three.js、编译 TypeScript 宿主，并分别运行 2D 与 3D 页面。它只证明本地 tarball 可安装，不代表 npm 发布完成。

## 离线单文件课件打包与宿主分发（OF01）

针对教室电脑**断网、无 Node.js 环境**的场景，宿主可将集成好的 2D 课件页面打包为单一 `.html` 文件，教师直接拷贝并双击 `file://` 打开运行：

1. **起始模板**：参考 [examples/offline-starter.html](../examples/offline-starter.html) 与 [examples/offline-starter.ts](../examples/offline-starter.ts)，仅按需导入具体组件模块（如 `binary-panel`、`signal-panel`、`network-panel`）与 `contracts`，避免引入全量 2D 桶或 Three.js。
2. **构建单文件**：
   ```sh
   # 构建默认离线起始模板 → dist/demos/offline-starter.html
   pnpm build:offline

   # 自定义任意课件入口打包为单文件 HTML
   node scripts/build-offline.mjs --html path/to/lesson.html --entry path/to/lesson.ts --out dist/lesson-offline.html
   ```
3. **离线安全边界**：
   - `build-offline.mjs` 使用 Vite `iife` + `inlineDynamicImports` 内联全部脚本，并自动校验**无外链 `<script src>`**、**无 Three.js**；
   - 如确需打包 3D 组件 `edu-sorter`，需显式传入 `--allow-three`，且目标教室浏览器仍需支持 WebGL2。

|3D 前置检查|说明卡必须告诉宿主的信息|条件不足时|
|---|---|---|
|渲染|Three.js 兼容版本、WebGL2 探测、实测设备、像素比和并发上限|展示缺失条件，提供明确标注的静态预览或停止|
|资源|模型、贴图、解码器版本与校验值、基址、跨域与 MIME 要求|定位缺失文件，禁止拿占位模型冒充成品|
|动力学|是否必需物理引擎、包版本、WASM 初始化、时间步与单位|缺引擎时禁止宣称完成物理模拟|
|附加能力|是否使用 Worker、隔离头、音频手势或本地语音|仅允许说明卡明确声明的降级|

加载顺序为能力检查、依赖初始化、资产校验、装配、首帧、ready。失败应发送结构化错误并释放已分配资源。宿主卸载组件时验证无后台渲染或残留监听。
