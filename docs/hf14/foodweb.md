# edu-sci-foodweb 规格细化与验证记录

2026-12-24 · `@cleverfengliang/science` · 纯 2D · PC 与大屏

## 1. 范围与边界

- 组件标签：`edu-sci-foodweb`，归 `@cleverfengliang/science`，不引入 Three.js。
- 学段：小学高段至初中科学；只解释输入给定的食物关系，不推算真实种群数量、能量比例或生态容量。
- 数据固定为 6–8 个物种。每个物种包含非空 `id`、非空 `label` 和 `role`（`producer` 或 `consumer`）。
- `candidateEdges` 是学生可确认的候选有向边，方向为“被捕食者 `prey` → 捕食者 `predator`”，表示能量流向。
- `edges` 是当前已确认边，必须是 `candidateEdges` 的子集；取消确认只从 `edges` 移除，不删除候选关系。

## 2. 输入契约

```json
{
  "version": 1,
  "id": "edu-sci-foodweb-example",
  "kind": "edu-sci-foodweb",
  "config": { "mode": "interactive" },
  "data": {
    "species": [
      { "id": "phytoplankton", "label": "浮游植物", "role": "producer" },
      { "id": "water-grass", "label": "水草", "role": "producer" },
      { "id": "water-flea", "label": "水蚤", "role": "consumer" },
      { "id": "shrimp", "label": "小虾", "role": "consumer" },
      { "id": "small-fish", "label": "小鱼", "role": "consumer" },
      { "id": "turtle", "label": "水龟", "role": "consumer" }
    ],
    "candidateEdges": [
      { "prey": "phytoplankton", "predator": "water-flea" },
      { "prey": "phytoplankton", "predator": "shrimp" },
      { "prey": "water-flea", "predator": "shrimp" },
      { "prey": "water-flea", "predator": "small-fish" },
      { "prey": "shrimp", "predator": "small-fish" },
      { "prey": "water-grass", "predator": "turtle" }
    ],
    "edges": [
      { "prey": "phytoplankton", "predator": "water-flea" },
      { "prey": "phytoplankton", "predator": "shrimp" },
      { "prey": "water-flea", "predator": "shrimp" },
      { "prey": "water-flea", "predator": "small-fish" },
      { "prey": "shrimp", "predator": "small-fish" },
      { "prey": "water-grass", "predator": "turtle" }
    ]
  }
}
```

边界与拒收：

- 物种 6–8 个，且至少各有 1 个生产者和消费者。
- 候选边 1–32 条，已确认边 0–32 条；同一列表内不允许重复边。
- 边只能引用已知物种，不允许自边，不允许指向生产者。
- 候选边构成的有向图必须无环；已确认边必须同时存在于候选边中。
- 路径枚举的 `maxPathNodes` 为 2–8 的整数，默认 8；即使调用方传入异常图，遍历也用已访问集合和长度上限防环。
- 所有拒收都通过 `core-errors` 生成 `{ code, path, message, expected, received, hint }`，内核抛 `FoodwebInputError`，面板经 `withErrorCard` 显示可见错误卡并 `console.warn`。

受控状态：

```ts
{
  mode: "interactive" | "demo";
  frame: number; // 0–4
  params: FoodwebParams;
  targetConsumerId: string;
  removedSpeciesIds: string[];
}
```

`snapshot()` 返回上述状态副本；`restore(state)` 恢复该状态。受控输入下的本地操作发送 `edu:intent`，非受控输入发送 `edu:change`；非法输入发送 `edu:error`。

## 3. 内核判据

- 路径：从任一未移除生产者出发，沿已确认边走到指定消费者，节点数不超过 `maxPathNodes`。
- 路径记录：`speciesIds`、`edgeKeys`（`prey->predator`）与 `nodeCount`；路径先按节点数升序，再按物种输入顺序稳定排序。
- 食物来源集合：指定消费者的直接被捕食者（入边来源），按物种输入顺序去重；已移除物种不计入。
- 生产者来源集合：能从其到达指定消费者的未移除生产者集合。
- 移除比较：返回移除前路径、移除后路径、消失路径、保留路径、前后计数及 `alternativeRemains`（移除后仍有路径）。
- 核心反例：
  1. 移除只影响单条路径的 `phytoplankton → shrimp` 后，路径数从 3 变为 2，直接食物来源仍包含水蚤和小虾，`alternativeRemains = true`。
  2. 移除生产者 `phytoplankton` 后，小鱼依赖的 3 条生产者路径全部消失，路径数为 0。
  3. 自边、未知物种、环、物种越界和路径上限越界均被拒收并带结构化路径。

## 4. 面板与交互

- 2D SVG 固定分层布局：生产者排在左列，消费者按候选图深度排列在后续列；不因确认边增减而重排。
- 点选 SVG 边或候选边列表按钮确认/取消边；点击物种移除开关切换是否移除该物种。
- 目标消费者下拉框限定消费者；切换后实时高亮从生产者到它的所有有效路径。
- 实时读数：路径数、直接食物来源、可达生产者、是否仍有替代路径。
- 键盘：边按钮支持 Enter/Space，Escape 取消焦点预览；失焦、指针取消或窗口失焦时丢弃未提交预览并恢复已提交画面。
- 演示模式使用 `PlaybackController`，5 步为“完整网 → 移除一条边 → 仍有替代 → 移除生产者 → 路径崩溃”。
- 主题只使用 `--_edu-*` 私有令牌，宿主通过 `theme="dark|light|projector"` 切换三主题；`:host([data-classroom])` 放大关键读数。
- 1280×720 下课堂模式不产生页面溢出；容器查询在窄宿主宽度下折叠为单列控制区且不横向溢出。

## 5. 稳定选择器

| 区域 | 选择器 |
| --- | --- |
| 根面板 | `[data-foodweb-panel]` |
| 模式切换 | `[data-foodweb-mode="interactive\|demo"]` |
| 重置 | `[data-foodweb-reset]` |
| SVG 图 | `[data-foodweb-graph]` |
| 物种节点 | `[data-foodweb-node="<id>"]` |
| 候选/确认边 | `[data-foodweb-edge="<prey->predator>"]` |
| 已追踪边 | `[data-foodweb-tracked="true"]` |
| 目标消费者 | `[data-foodweb-target]` |
| 路径计数 | `[data-foodweb-path-count]` |
| 直接食物来源 | `[data-foodweb-food-sources]` |
| 可达生产者 | `[data-foodweb-producer-sources]` |
| 替代路径状态 | `[data-foodweb-alternative]` |
| 移除物种开关 | `[data-foodweb-remove-species="<id>"]` |
| 路径列表 | `[data-foodweb-paths]` |
| 摘要 | `[data-foodweb-summary]` |
| 演示条 | `[data-foodweb-demo]` |
| 演示步骤 | `[data-foodweb-frame]`、`[data-foodweb-step="prev\|play\|next"]` |

## 6. 验证记录

2026-12-24，先在 `tests/science-kernel.mjs` 写入 SCI07–SCI12 反例与契约断言，实现前运行确认因缺少 foodweb 导出而失败；实现后最终结果如下。

| 验证 | 命令 | 结果 |
| --- | --- | --- |
| 内核与契约 | `node --experimental-strip-types --test tests/science-kernel.mjs` | 13 / 13 通过，0 失败；保留 SCI00–SCI06，新增 SCI07–SCI12 |
| 改动文件静态检查 | `pnpm exec eslint -- packages/science/src/foodweb.ts packages/science/src/foodweb-panel.ts packages/science/src/contracts.ts packages/science/src/kernels.ts packages/science/src/index.ts tests/science-kernel.mjs` | 0 error，0 warning |
| TypeScript | `pnpm exec tsc --noEmit` | exit 0 |

本轮未执行全量 lint、`pnpm verify`、构建、截图、manifest 生成、看板刷新、门禁或 git 提交；这些由主线统一处理。浏览器尺寸与主题只做了 CSS 令牌、容器查询和纵向高度静态核对，未在本任务内进行实机浏览器验收。
