---
name: edukit
description: "EduKit K-12 interactive science Web Components for host AI. Covers seven subjects published on npm (53 tags): Information Technology (@cleverfengliang/it@0.2.0, 28 tags incl. 3D sorter), Math (@cleverfengliang/math@0.2.0, 6 tags incl. 3D blocks), Physics (@cleverfengliang/physics@0.2.0, 5 tags, 3 with 3D), General Technology (@cleverfengliang/tech@0.1.0, 2 tags, 3D structure), Chemistry (@cleverfengliang/chemistry@0.1.1, 8 draggable 3D lab benches), Science (@cleverfengliang/science@0.1.0, 2 primary-school 2D tags), and Geography (@cleverfengliang/geography@0.1.0, 2 junior-high 3D tags). Use when selecting, installing, or integrating interactive teaching components for Chinese K-12 curriculum topics. Components are deterministic, schema-validated, counterexample-driven, and themeable."
---

# EduKit · K-12 七学科交互组件选件与接入指南

EduKit 是一套面向中小学的七学科交互教学 Web Components（信息科技、数学、物理、通用技术、化学、小学科学、初中地理），全部已发布至 npmjs.org，可直接安装。本 Skill 负责选件路由、依赖边界、统一输入契约与全量标签速查；各学科的教材触发、反例索引与完整接入示例见 `references/<学科>.md`。

## 1. 学科路由

| 学科 | 包与版本 | 标签数 | 3D 范围 | 详细参考（按需加载） |
|---|---|---|---|---|
| 信息科技 | `@cleverfengliang/it@0.2.0` | 28 | 仅 `edu-sorter` | [references/it.md](references/it.md) |
| 数学 | `@cleverfengliang/math@0.2.0` | 6 | 仅 `edu-math-blocks` 含 3D，其余纯 2D | [references/math.md](references/math.md) |
| 物理 | `@cleverfengliang/physics@0.2.0` | 5 | 运动学/电路/透镜 3 件含 3D，杠杆/浮力纯 2D | [references/physics.md](references/physics.md) |
| 通用技术 | `@cleverfengliang/tech@0.1.0` | 2 | 仅 `edu-tech-structure` | [references/tech.md](references/tech.md) |
| 化学 | `@cleverfengliang/chemistry@0.1.1` | 8 | 8 件均为 3D 实验台 | [references/chemistry.md](references/chemistry.md) |
| 科学（小学） | `@cleverfengliang/science@0.1.0` | 2 | 纯 2D | [references/science.md](references/science.md) |
| 地理（初中） | `@cleverfengliang/geography@0.1.0` | 2 | 3D 地形与地球，three 可选 | [references/geography.md](references/geography.md) |

先按下表或第 4 节速查选定标签，再只加载对应学科的 reference 获取教材触发、反例与示例。

## 2. 安装与依赖边界

所有包运行依赖 `lit@^3.3.1`；信息科技/数学/物理/通用技术/科学/地理还需要 `zod@^4.6.7`（用于输入校验与结构化报错）。物理包额外依赖 `three-bvh-csg@^0.0.19`。3D 组件需要可选 peer `three@0.180.0` 与 WebGL2。

```sh
# 信息科技（2D 组件不安装 Three.js）
pnpm add @cleverfengliang/it@0.2.0
pnpm add @cleverfengliang/it@0.2.0 three@0.180.0   # 需要 edu-sorter

# 数学（积木三视图需 three，其余 5 件纯 2D）
pnpm add @cleverfengliang/math@0.2.0
pnpm add @cleverfengliang/math@0.2.0 three@0.180.0   # 需要 edu-math-blocks

# 物理 / 通用技术
pnpm add @cleverfengliang/physics@0.2.0 three@0.180.0
pnpm add @cleverfengliang/tech@0.1.0 three@0.180.0

# 化学（8 件全为 3D 实验台）
pnpm add @cleverfengliang/chemistry@0.1.1 three@0.180.0

# 小学科学（纯 2D，零 Three.js）
pnpm add @cleverfengliang/science@0.1.0

# 初中地理（3D 地形与地球）
pnpm add @cleverfengliang/geography@0.1.0 three@0.180.0
```

- 3D 组件在无 WebGL2 时自动优雅回退 2D（化学实验台给出可见降级提示）。
- 纯 2D 用法（如仅数学，或信息科技不含 `edu-sorter`）依赖树不含 `three`。
- 化学包清单为数组格式，其余六包为 `{manifestVersion, package, version, components:[{tag, example, schema}]}`；接入前读取包内 `manifest.json`，优先基于 `example`（化学用 `controls[].value`）改参。

## 3. 统一契约

- **输入信封**：`{ version: 1, id, kind, config, data, state? }`。`kind` 必须等于组件标签，如 `edu-chem-water-electrolysis`。
- **模式**：`config.mode` 支持 `"interactive" | "demo"`；`edu-sorter` 额外支持 `"roam"`。
- **事件**：未传 `state` 时组件自维护状态并派发 `edu:change`；传入 `state` 进入宿主受控模式，操作先派发 `edu:intent`，宿主确认回写后提交。
- **非法输入**：组件在 Shadow DOM 顶部渲染可见错误卡 `[role="alert"][data-edu-error]`，同时派发 `edu:error`（含 `code / path / message / expected / received / hint`）并 `console.warn`；按 `hint` 修正后重试，上一有效状态保留。
- **卸载**：调用组件 `dispose()` 并移除 DOM，释放监听与 WebGL 资源；`edu-sorter` 最多同时运行 2 个并发 WebGL 实例。
- **主题与课堂**：`theme="dark" | "light" | "projector"` 三档（化学实验台为暗色实验台默认主题）；宿主元素加 `data-classroom` 启用投影大字号与 44px 按钮；遵守 `prefers-reduced-motion`。不要在宿主侧覆写内部样式；3D 主题刷新对 `edu-sorter` 调用 `refreshTheme?.()`。
- **校验入口**：信息科技 `validateInput`（`@cleverfengliang/it/contracts`）、数学 `validateMathInput`、物理 `validatePhysicsInput`、通用技术 `validateTechInput`、科学 `validateScienceInput`、地理 `validateGeographyInput`，均可从对应包的 `/contracts` 子路径导入 `schemas` 与类型；化学无 `/contracts`，通过 `manifest.json` 的 `controls` 约束参数。

## 4. 全量组件速查

### 信息科技（28，`@cleverfengliang/it`）

| 标签 | 用途 |
|---|---|
| `edu-signal` | 采样率/量化位数/混叠折叠与周期重建 |
| `edu-waveform` | 单通道等间隔采样波形与游标步进 |
| `edu-parameter` | 独立受控参数滑块/步进 |
| `edu-playback` | 独立时间轴播放/暂停/步进/重播 |
| `edu-expression` | 受限表达式树、求值顺序、类型错误 |
| `edu-branch` | 单/多分支、阈值等号边界、`and/or` 短路 |
| `edu-loop` | `for` 嵌套、`break/continue`、`while` 上限保护 |
| `edu-sorter` | **3D** 传送带+机械臂运动学，光电延迟与漏抓 |
| `edu-scatter` | 可刷选散点（键盘步进、`Esc` 恢复） |
| `edu-record-table` | 稳定 ID 记录表，与散点双向定位 |
| `edu-linked-analysis` | 筛选/矩形刷选、线性对数尺度、聚合回查 |
| `edu-clustering` | 确定性 K-Means、空簇处理、可回退编辑 |
| `edu-association` | 支持度/置信度分母追溯（相关≠因果） |
| `edu-knn` | K 近邻边界、平票规则、训练集偏见 |
| `edu-cleaning` | 缺失填充、去重溯源、前导零、脱敏导出 |
| `edu-stream-sampling` | 数据流窗口积压、均匀 vs 偏置采样 |
| `edu-pathfinding` | 边权编辑、松弛步骤、Dijkstra 最短路 |
| `edu-sequence` | 顺序执行、输入消费、拼接 vs 相加、回退 |
| `edu-flowchart` | 流程图连接、缺分支定位、执行与上限保护 |
| `edu-encoding` | UTF-8 字节边界、1-bit 点阵与位图字节 |
| `edu-binary` | 8421 位权、进制同步、奇偶校验与双位漏检 |
| `edu-sort-search` | 冒泡/选择/插入排序与顺序/二分查找比较次数 |
| `edu-structures` | 栈/队列边界、链表断链反例、二叉树遍历 |
| `edu-network` | DNS、子网判断、MTU 分片、TTL 丢包 |
| `edu-control-loop` | 开环 vs 闭环、采样、滞回防抖 |
| `edu-security` | 密码强度、凯撒/非对称加密、摘要雪崩验签 |
| `edu-qa-rules` | 规则匹配追踪、证据高亮、反例失效拒答 |
| `edu-logic-cpu` | 逻辑门、半加器进位、取指-译码-执行 |

### 数学（6，`@cleverfengliang/math`，积木含 3D 其余纯 2D）

| 标签 | 用途 |
|---|---|
| `edu-math-sampling` | 大数定律：均匀收敛 vs 偏置抽样持续偏离 |
| `edu-math-simpson` | 辛普森悖论：分组均胜出合并反转 |
| `edu-math-function` | 二次/正弦函数参数、解析导数切线与极值驻点 |
| `edu-math-fraction` | 分数等值与分数单位；分母越大单位越小（1/3 > 1/4） |
| `edu-math-transform` | 方格旋转平移与对应顶点；同角不同中心像不同、面积守恒 |
| `edu-math-blocks` | **3D** 积木三视图；相同正视图可对应不同深度搭法 |

### 物理（5，`@cleverfengliang/physics`，3 件含 3D，杠杆/浮力纯 2D）

| 标签 | 用途 |
|---|---|
| `edu-phy-kinematics` | x-t/v-t 联动；折返点 v=0 但 a≠0；位移与路程 |
| `edu-phy-circuit` | 闭合电路/串并联；R=r 最大输出功率 |
| `edu-phy-optics` | 凸透镜成像光路；半透遮挡亮度减半；u=f 不成像 |
| `edu-phy-lever` | 杠杆力矩平衡；同力不同臂不平衡 |
| `edu-phy-buoyancy` | 阿基米德浮力；完全浸没后下沉浮力不变 |

### 通用技术（2，`@cleverfengliang/tech`，仅结构含 3D）

| 标签 | 用途 |
|---|---|
| `edu-tech-structure` | 四边形剪切变形 vs 三角形桁架；临界角倾倒 |
| `edu-tech-workflow` | 拓扑排序与关键路径 CPM；非关键工序工期不变 |

### 化学（8，`@cleverfengliang/chemistry`，均为 3D 实验台）

| 标签 | 用途 |
|---|---|
| `edu-chem-molecule-diffusion` | 氨水与酚酞扩散；罩合/移开、升温与距离 |
| `edu-chem-water-electrolysis` | 电解水；氢氧≈2:1；断电/断线不产气、极性反转 |
| `edu-chem-combustion-conditions` | 燃烧三条件；缺氧气或温度不足不燃烧 |
| `edu-chem-mass-conservation` | 托盘天平密闭质量守恒；敞口逸出示数下降 |
| `edu-chem-gas-preparation` | 氧气/二氧化碳制取收集；药品/收集法/装置连接 |
| `edu-chem-metal-activity` | 金属与酸/盐溶液；铜不产氢、铁析铜 |
| `edu-chem-neutralization-indicator` | 酚酞中和；无色≠中性（酸过量仍无色） |
| `edu-chem-filtration` | 过滤一贴二低三靠；不除已溶解食盐 |

### 科学（2，`@cleverfengliang/science`，小学，纯 2D）

| 标签 | 用途 |
|---|---|
| `edu-sci-heat` | 热传递与热平衡；升温快不等于最终温度高 |
| `edu-sci-foodweb` | 食物网能量路径；移除一条路径仍有替代来源 |

### 地理（2，`@cleverfengliang/geography`，初中，均含 3D）

| 标签 | 用途 |
|---|---|
| `edu-geo-contour` | 等高线与地形剖面；改变等高距真实坡度不变 |
| `edu-geo-graticule` | 经纬网定位；179°E 到 179°W 最小经度差 2° |

## 5. 选件硬规则

- **适用**：需要可复算内核、参数与现象同帧联动、反例演示或生活化 3D 器材的教学与实验宿主页面。
- **静态展示代码片段**时使用宿主原生代码块，不要强行挂载执行追踪组件。
- 需要**任意用户 Python 脚本**执行时，不要选用受限求值/轨迹消费组件（`edu-expression` / `edu-branch` / `edu-loop` / `edu-sequence` / `edu-flowchart`）。
- 无匹配组件时**不得虚构自定义标签名**。
- 需要任意符号计算（CAS）、自由几何作图、自由化学仪器搭建或真实危险药剂取用时，应改用专用平台。
- **安全边界**：化学燃烧实验使用红磷或虚拟低燃点样品，不呈现真实白磷、不模拟危险药剂取用；3D 分拣为教学运动学示意，不用于实际控制。
- **教材映射**：章节与印次映射以各学科 reference 为准，部分标注“未核验”，实施前按实际教材复核。

## 6. 最小接入示例

```ts
// 信息科技 2D
import { registerBinary } from "@cleverfengliang/it/binary";
import { validateInput } from "@cleverfengliang/it/contracts";
registerBinary();
const payload = { version: 1, id: "demo", kind: "edu-binary", config: { mode: "interactive" }, data: { bits: [0,1,0,0,0,0,0,1] } };
const err = validateInput(payload, "edu-binary");
if (err) throw new Error(`${err.path}: ${err.message}`);
const el = document.createElement("edu-binary");
el.input = payload;
document.body.append(el);

// 化学 3D（一次注册全部 8 件）
import { registerChemistry } from "@cleverfengliang/chemistry";
registerChemistry();
const bench = document.createElement("edu-chem-water-electrolysis");
bench.input = { version: 1, id: "demo-elec", kind: "edu-chem-water-electrolysis", config: { mode: "interactive" }, data: {} };
bench.addEventListener("edu:error", (e) => console.warn((e as CustomEvent).detail));
document.body.append(bench);
// 卸载：el.dispose?.(); el.remove();
```

各包注册入口：`@cleverfengliang/it`（`register2D()`）、`/sorter`（`register3D()`），`@cleverfengliang/math`（`registerMath()`）、`@cleverfengliang/physics`（`registerPhysics()`）、`@cleverfengliang/tech`（`registerTech()`）、`@cleverfengliang/chemistry`（`registerChemistry()`）、`@cleverfengliang/science`（`registerScience()`）、`@cleverfengliang/geography`（`registerGeography()`）。完整示例与子路径见各 reference。

## 7. 分学科详细参考

- [references/it.md](references/it.md)：信息科技 28 件目录、教材触发、反例关键词与接入示例。
- [references/math.md](references/math.md)：数学 6 件（积木含 3D）目录、反例与离线打包。
- [references/physics.md](references/physics.md)：物理 5 件（3 件 3D 舞台、杠杆/浮力 2D）、依赖边界与反例。
- [references/tech.md](references/tech.md)：通用技术 2 件（仅结构 3D）目录与反例。
- [references/chemistry.md](references/chemistry.md)：化学 8 件 3D 实验台、安全边界与输入约定。
- [references/science.md](references/science.md)：小学科学 2 件（热传递、食物网）目录与反例。
- [references/geography.md](references/geography.md)：初中地理 2 件（等高线剖面、经纬网）3D 舞台与反例。

## 8. 验证与已知限制

- 组件经内核/契约/标准/评测与 Edge 浏览器回归验证；七包均已通过干净宿主安装与挂载冒烟。
- 当前发布基线为常规桌面浏览器；物理触控屏多点手势与低端核显长时性能未作为发布门槛。
- 表达式/分支/循环/流程图/问答使用受限模型，不执行任意用户脚本。
