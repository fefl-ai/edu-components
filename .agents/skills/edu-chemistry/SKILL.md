---
name: edu-chemistry
description: "Select and integrate @cleverfengliang/chemistry@0.1.1 interactive junior-high chemistry 3D Web Components (molecular diffusion, water electrolysis 2:1, combustion conditions, mass conservation, gas preparation/collection, metal activity, acid-base neutralization with phenolphthalein, and filtration 'one-stick two-low three-lean'). All eight are draggable 3D lab benches with deterministic kernels and misconception-breaking counterexamples. Published on npm; source in packages/chemistry."
---

# `@cleverfengliang/chemistry` — 初中化学 3D 交互实验组件选件与接入指南

> **当前状态**：`@cleverfengliang/chemistry@0.1.1` 已发布至 npmjs.org（源码位于 `packages/chemistry`）。8 件组件均为**真实 3D 实验台**，运行依赖 `lit`，3D 舞台需可选 `three@0.180.0` 与 WebGL2；与 `@cleverfengliang/it`、`math`、`physics`、`tech` 完全隔离。0.1.1 为器材精修与绘制调用优化补丁版。

## 1. 何时使用 / 何时不用

- **适用**：需要**确定性化学内核 + 破除前概念误区反例 + 可拖动器材**的初中化学演示（分子运动、电解水体积比、燃烧三条件、质量守恒、气体制取与收集、金属活动性、中和与指示剂、过滤操作）。每件都提供交互模式与演示模式，并支持“条件对照”同进度比较。
- **避免使用**：
  - 需要任意化学方程式配平、自由搭建仪器或真实危险药剂取用模拟时，使用 NOBOOK / PhET 等专用平台，不得强行套用本包受限实验。
  - 仅需静态展示实验装置图时，用宿主原生图片，不要强行挂载 3D 实验台。
  - 无匹配组件时不得虚构自定义标签名。

## 2. 包边界与子路径

- **包名**：`@cleverfengliang/chemistry@0.1.1`（源码位于 `packages/chemistry`）
- **运行依赖**：`lit@^3.3.1`
- **可选 Peer 依赖**：`three@0.180.0`（8 件均为 3D 实验台，需 WebGL2）
- **子路径**：
  - `@cleverfengliang/chemistry`：导出 `registerChemistry()`（一次注册全部 8 件）与 `experiments` 内核记录。
  `@cleverfengliang/chemistry/kernels`：导出 `experiments`（各实验 `title / question / controls / evaluate`）。
  `@cleverfengliang/chemistry/manifest.json`：机器可读清单（数组格式，见下）。
- **统一输入信封**：`{ version: 1, id, kind, config: { mode?: "interactive" | "demo" }, data, state? }`。
  - `kind` 必须等于组件标签（如 `edu-chem-water-electrolysis`）；`data` 为参数记录（键取自 `controls[].key`，缺省用控件默认值）；`state.params` 可受控回写。
  - 交互变更派发 `edu:intent`（宿主受控）或 `edu:change`（非受控）；非法输入派发结构化 `edu:error` 并保留上一有效状态；卸载前调用 `dispose()` 释放 WebGL。

```sh
pnpm add @cleverfengliang/chemistry three@0.180.0
```

## 3. 组件目录与反例触发索引

> 教材范围：人教版义务教育教科书《化学》九年级上册/下册。下列章节按通行目录整理，**印次与节号未核验**，实施前须按实际教材复核（详见项目 `docs/chemistry-plan.md`）。

| 标签 | 教材章节映射 | 核心用途与必破反例 |
|---|---|---|
| `edu-chem-molecule-diffusion` | 上册第三单元《物质构成的奥秘》课题1 分子和原子 | 氨水与酚酞扩散；**移开大烧杯变红提前、罩合密闭粒子总数不变、未罩合逸散单调减少**；升温/近距离提前变色，无氨水不变色 |
| `edu-chem-water-electrolysis` | 上册第四单元《自然界的水》课题3 水的组成 | 电解水氢氧体积比；**断电/断线/无电解液均不产气、氢气:氧气≈2:1、极性反转两极产物互换**；漏气只损失部分气体 |
| `edu-chem-combustion-conditions` | 上册第七单元《燃料及其利用》课题1 燃烧和灭火 | 燃烧三条件；**缺氧气或温度不足不燃烧、铜片红磷与热水样品在常规热水中不燃烧**；三条件满足后密闭耗氧低于下限自动熄灭 |
| `edu-chem-mass-conservation` | 上册第五单元《化学方程式》课题1 质量守恒定律 | 托盘天平密闭反应；**密闭反应前后总质量相等、敞口产气逸出后示数下降**；容器未上盘不得计入读数 |
| `edu-chem-gas-preparation` | 上册第二单元课题3 制取氧气、第六单元课题2 二氧化碳制取的研究 | 药品/收集方法/装置连接；**错误药品不产气、CO₂ 不能用排水法、O₂ 向下排空气法收集不满**；漏气仍产气泡但集不满 |
| `edu-chem-metal-activity` | 下册第八单元《金属和金属材料》课题2 金属的化学性质 | 金属与酸/盐溶液；**铜不与稀盐酸产气、镁锌铁产气且镁早期更快、铁析铜而铜/银不置换**；未浸入或耗尽即停止 |
| `edu-chem-neutralization-indicator` | 下册第十单元《酸和碱》课题2 酸和碱的中和反应 | 酚酞指示中和；**初始碱性粉红、恰好中和无色、酸过量仍无色但≠中性（状态必须改变）**；少一滴仍浅红 |
| `edu-chem-filtration` | 下册第十一单元实验活动1 粗盐提纯、上册第四单元课题2 水的净化 | 一贴二低三靠；**滤纸离壁沟流、纸高于漏斗口或液面越纸边旁路、杯嘴/玻璃棒/漏斗下端任一未靠合即失败**；过滤不除去已溶解的氯化钠 |

## 4. 交互、演示与安全边界

- **交互模式**：点按或拖动器材调节参数（如拖动导管改变伸入深度、拖动玻璃棒靠合滤纸），拖动背景旋转视角、滚轮缩放；参数与现象同帧联动，读数实时生成。
- **演示模式**：按 9 秒进度自动播放，可暂停/重置；提供“条件对照”按钮（如正常集气 vs 漏气、反接电源）同进度比较。
- **安全呈现**：燃烧实验使用密封舱内红磷或等效低燃点虚拟样品，**不呈现真实白磷，不模拟取用/切割/称量/敲击危险药剂**；涉及白磷的结论以“教材原型”说明。
- **主题与无障碍**：暗色实验台默认主题，遵守 `prefers-reduced-motion`；3D 场景在无 WebGL 环境给出可见降级提示。

## 5. 机器可读清单与错误自修正（AI 集成必读）

- **直接读取清单**：`packages/chemistry/manifest.json` 为**数组**，每项含 `kind / title / question / controls[]`（`key / label / min / max / step / value / unit? / options?`）。优先以 `controls[].value` 默认值构造 `data`，再按教学需要改参，不要手写字段名。
- **结构化报错与自检**：校验失败时组件在 Shadow DOM 顶部渲染可见错误卡 `[role="alert"][data-edu-error]`，派发 `edu:error`（含 `code / path / message / expected / received / hint`）并 `console.warn`；按 `hint` 修正后重试。
- **扩展规范**：新增实验须遵循 `docs/component-standard.md`，内核反例先行并通过 `tests/chem-c0X.mjs`。

## 6. 宿主最小接入示例

```ts
import { registerChemistry } from "@cleverfengliang/chemistry";

registerChemistry(); // 注册全部 8 件 edu-chem-* 标签

const el = document.createElement("edu-chem-water-electrolysis") as HTMLElement & {
  input: unknown;
  dispose?: () => void;
};
el.input = {
  version: 1,
  id: "demo-electrolysis",
  kind: "edu-chem-water-electrolysis",
  config: { mode: "interactive" },
  data: { voltage: 8, electrolyte: 0, connected: 1, powered: 1, polarity: 0, time: 30, leak: 0 },
};
el.addEventListener("edu:error", (e) => console.warn((e as CustomEvent).detail));
document.body.append(el);
// 卸载：el.dispose?.(); el.remove();
```

## 7. 验证与已知限制

- 8 件实验各有专属内核反例测试（`tests/chem-c01.mjs` … `chem-c08.mjs`）与控件一致性测试，全部通过；Edge 浏览器拖动器材、课堂回归与打包/宿主验证通过。
- 化学包已发布 `0.1.1`；教材印次与节号未核验；真实教室触控设备帧率与多点手势未作为当前验收门槛。
