---
name: edu-it
description: "Select, install, and integrate @cleverfengliang/it@0.1.0 interactive K-12 Information Technology educational Web Components (reversible algorithm tracing, encoding/binary linkage, data analysis, network routing, IoT control, digital security, and 3D sorter). Use when building or explaining Chinese primary/junior/senior-high IT curriculum topics with interactive widgets."
---

# `@cleverfengliang/it` (v0.1.0) — 中小学信息学科交互组件选件与接入指南

> 本 Skill 仅收录已在 npm 正式发布并经本地契约与宿主校验的版本：`@cleverfengliang/it@0.1.0`（registry: `https://registry.npmjs.org/`）。

## 1. 何时使用 / 何时不用

- **适用**：需要可逆步进追踪、参数与现象同帧联动、反例演示（如混叠失真、短路跳过、断链丢节点、双比特漏检、无滞回抖动、偏置采样偏移）的中小学信息学科教学与实验宿主页面。
- **避免使用**：
  - 仅需静态展示代码片段时，使用宿主原生代码块，不要强行挂载执行追踪组件。
  - 需要任意用户 Python 脚本执行时，不要选用受限求值/轨迹消费组件（`edu-expression` / `edu-branch` / `edu-loop` / `edu-sequence` / `edu-flowchart`）。
  - 无匹配组件时不得虚构自定义标签名。

## 2. 安装与依赖边界

- **包名与精确版本**：`@cleverfengliang/it@0.1.0`
- **运行依赖**：`lit@^3.3.1`、`zod@^4.6.7`
- **可选 Peer 依赖**：`three@0.180.0`（**仅**使用 3D 智能分拣 `edu-sorter` 时需要显式安装；所有 2D 组件依赖树不含 `three`）

```sh
# 2D 组件（不会安装 Three.js）
pnpm add @cleverfengliang/it@0.1.0

# 需要 3D 智能分拣组件 edu-sorter 时
pnpm add @cleverfengliang/it@0.1.0 three@0.180.0
```

- **契约与 Schema**：从 `@cleverfengliang/it/contracts` 导入 `schemas`、`validateInput` 与类型；包内 `schemas/*.json` 提供 28 份 JSON Schema。
- **统一输入信封**：`{ version, mode?: "interactive" | "demo", config?, data?, state? }`；交互状态变更向外派发 `edu:intent`（宿主受控回写或自主消费），异常发送结构化 `edu:error`。卸载前调用组件销毁/移除以释放监听与 WebGL 资源（`edu-sorter` 最多同时运行 2 个并发 WebGL 实例）。

## 3. 组件目录与教材触发索引

### 3.1 通用基础件与信号/程序/3D（首批基线）

| 标签 | 子路径 | 适用学段与教材触发 | 核心用途 |
|---|---|---|---|
| `edu-signal` | `@cleverfengliang/it` | 小学4、初中7、高中必修1（声音数字化/采样定理） | 采样率、量化位数、混叠折叠与周期重建 |
| `edu-waveform` | `@cleverfengliang/it/waveform` | 小学4–8、高中必修1 | 独立单通道等间隔采样波形观察与游标步进 |
| `edu-parameter` | `@cleverfengliang/it/controls` | 全学段通用 | 独立受控参数滑块/步进控制 |
| `edu-playback` | `@cleverfengliang/it/controls` | 全学段通用 | 独立时间轴播放/暂停/步进/重播栏 |
| `edu-expression` | `@cleverfengliang/it` | 小学5、初中8、高中必修1（表达式与优先级） | 受限表达式树、求值顺序、类型错误与中间快照 |
| `edu-branch` | `@cleverfengliang/it` | 小学5、初中8、高中必修1（条件分支） | 单/多分支、阈值等号边界与 `and/or` 短路跳过 |
| `edu-loop` | `@cleverfengliang/it` | 初中8、高中必修1（循环结构） | `for` 嵌套、`break/continue` 作用域、`while` 步数上限 |
| `edu-sorter` | `@cleverfengliang/it/sorter` | 小学6、初中8、高中必修1（物联网/智能分拣） | **3D** 机构运动学示意（需 `three@0.180.0`），光电延迟与漏抓演示 |

### 3.2 数据与机器学习族（阶段一）

| 标签 | 子路径 | 适用学段与教材触发 | 核心用途 |
|---|---|---|---|
| `edu-scatter` | `@cleverfengliang/it/scatter` | 全学段通用 | 独立可刷选散点原子件（键盘步进、`Esc` 取消恢复） |
| `edu-record-table` | `@cleverfengliang/it/record-table` | 全学段通用 | 独立稳定 ID 记录表原子件（与散点双向定位） |
| `edu-linked-analysis` | `@cleverfengliang/it/linked-analysis` | 小学4、初中7、高中必修1 & 选修3 | 分类筛选、矩形刷选、线性/对数尺度切换与聚合回查 |
| `edu-clustering` | `@cleverfengliang/it/clustering` | 初中9、高中必修1 & 选修4 | 确定性 K-Means 质心迭代、空簇处理与可回退编辑 |
| `edu-association` | `@cleverfengliang/it/association` | 高中必修1 & 选修3 | 购物篮共现、支持度/置信度分母追溯（相关≠因果） |
| `edu-knn` | `@cleverfengliang/it/knn` | 小学6、初中9、高中必修1 & 选修4 | K 近邻分类边界、平票规则与训练集偏见实验 |
| `edu-cleaning` | `@cleverfengliang/it/cleaning` | 初中7、高中必修1 & 选修3 | 缺失填充、去重来源 ID 溯源、前导零对照与脱敏导出 |
| `edu-stream-sampling` | `@cleverfengliang/it/stream` | 高中必修1（大数据流） | 数据流窗口积压、均匀 vs 偏置采样分布偏移 |

### 3.3 程序执行与媒体编码族（阶段二）

| 标签 | 子路径 | 适用学段与教材触发 | 核心用途 |
|---|---|---|---|
| `edu-pathfinding` | `@cleverfengliang/it/pathfinding` | 小学5、初中8、高中必修1 & 选修1 | 图建模、边权编辑、松弛步骤与 Dijkstra 最短路回溯 |
| `edu-sequence` | `@cleverfengliang/it/sequence` | 小学5、初中8、高中必修1 | 顺序执行、输入消费、字符串拼接 vs 数值相加、行回退 |
| `edu-flowchart` | `@cleverfengliang/it/flowchart` | 小学5、初中8、高中必修1 | 流程图连接、缺失分支定位、逐步执行与循环上限保护 |
| `edu-encoding` | `@cleverfengliang/it/encoding` | 小学4、初中7、高中必修1 | UTF-8 变长字节边界、1-bit 点阵与彩色位图字节检查 |
| `edu-binary` | `@cleverfengliang/it/binary` | 小学4、初中7、高中必修1 | 8421 位权、十/二/十六进制同步、奇偶校验与双位漏检反例 |

### 3.4 算法与数据结构族（阶段三）

| 标签 | 子路径 | 适用学段与教材触发 | 核心用途 |
|---|---|---|---|
| `edu-sort-search` | `@cleverfengliang/it/sort-search` | 小学5、初中8、高中选修1 | 冒泡/选择/插入排序与顺序/二分查找比较次数对照 |
| `edu-structures` | `@cleverfengliang/it/structures` | 高中选修1 | 栈/队列边界、链表断链反例与二叉树四序遍历 |

### 3.5 网络、控制、安全、推理与硬件族（阶段四）

| 标签 | 子路径 | 适用学段与教材触发 | 核心用途 |
|---|---|---|---|
| `edu-network` | `@cleverfengliang/it/network` | 小学4/6、初中7、高中必修2 & 选修2 | DNS 分级解析、子网判断、MTU 分包、路由转发与 TTL 丢包 |
| `edu-control-loop` | `@cleverfengliang/it/control-loop` | 小学5–6、初中8 | 开环 vs 闭环控制、传感器采样、滞回阈值抑制抖动 |
| `edu-security` | `@cleverfengliang/it/security` | 小学3/6、初中7、高中必修2 | 密码强度估算、凯撒/对称/非对称加密、摘要雪崩与验签 |
| `edu-qa-rules` | `@cleverfengliang/it/qa-rules` | 小学6、初中9、高中必修1 & 选修4 | 规则匹配追踪、证据高亮、反例失效与明确拒答 |
| `edu-logic-cpu` | `@cleverfengliang/it/logic-cpu` | 小学6、初中8、高中必修2 | 与/或/非/异或门、半加器进位与取指-译码-执行周期 |

## 4. 宿主最小接入示例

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

const err = validateInput(payload, "edu-binary");
if (err) throw new Error(err.message);

const el = document.createElement("edu-binary") as HTMLElement & { input: unknown };
el.input = payload;
el.addEventListener("edu:intent", (e: Event) => {
  const detail = (e as CustomEvent).detail;
  // 按需回写 el.input 或记录教学状态
  console.log(detail);
});
document.body.appendChild(el);
```

## 5. 验证与已知限制

- 已通过 `37` 项内核/契约测试、Edge 浏览器 26 入口全链路回归、`pnpm pack:it` 与干净临时宿主 `pnpm test:host` 安装验证。
- `QA02`（物理触控屏多点手势与核显长时性能压测）已按发布决策豁免，当前发布基线为常规桌面浏览器。
