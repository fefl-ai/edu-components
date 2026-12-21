# 全库组件可读性排查清单

> 排查背景：`edu-math-simpson` 曾因“无生活场景、抽象命名（甲组/轻量反）、缺样本权重视觉、预设按钮无选中态、滑块残缺”导致用户打开后难以看懂。
> 本文按同一标准对 4 个学科包共 36 件组件做静态排查，作为后续 UX 迭代队列。

## 已完成

- [x] `edu-math-simpson`（[simpson-panel.ts](../packages/math/src/simpson-panel.ts)）
  - 顶部增加真实医疗场景导读（比较两种治疗方案 A/B 的治愈率）；
  - 分组标签从「甲组（轻量）/ 乙组（轻量反）」改为「轻症组 / 重症组」；
  - 预设按钮补齐 `aria-pressed` 选中高亮，并注明「人数失衡 / 人数相同」；
  - 每组卡片增加「样本量对比」比例条与总人数占比，直观暴露 10 倍权重失衡；
  - 合并卡片在触发悖论时显示红色边框与「反转！A 胜 → B 反超」徽章；
  - 补齐 4 个滑块（轻症 A/B、重症 A/B），按分组排列。
  - 同步更新 [main.ts](../main.ts) 与 [math-lessons.ts](../examples/math-lessons.ts) 预设文案。
- [x] `edu-phy-kinematics`（[kinematics-panel.ts](../packages/physics/src/kinematics-panel.ts)）
  - 顶部增加匀变速直线运动场景导读；两个预设按钮补齐 `aria-pressed` 选中态，播放/暂停按钮标为 `.primary`。
- [x] `edu-tech-workflow`（[workflow-panel.ts](../packages/tech/src/workflow-panel.ts)）
  - 顶部增加项目排期甘特图导读（红=关键工序、青=非关键工序）；三个预设按钮补齐 `aria-pressed` 选中态。

## 待优化清单（静态排查发现）

### P0：预设/切换按钮缺选中态（`aria-pressed="true"`）
已全部清零。

### P1：缺图形化舞台 / 偏纯文字卡片（需逐件核查是否“3 秒看懂”）
以下组件不含 `<svg>` / `<canvas>` 或 `.stage` 容器，属于 DOM/表单/表格型可视化：
- `it`：`association-panel.ts`、`binary-panel.ts`、`cleaning-panel.ts`、`encoding-panel.ts`、`linked-analysis.ts`、`loop-panel.ts`、`qa-rules-panel.ts`、`record-table.ts`、`security-panel.ts`、`sequence-panel.ts`、`sort-search-panel.ts`、`stream-panel.ts`、`structures-panel.ts`（其中 `record-table.ts`、`controls.ts` 为基础原子件，可豁免）。

建议每件按以下 3 条自检：
1. **有没有一句话真实场景？**（例：不要只写“甲组/乙组/方案 A”，要写“轻症组/重症组/治疗方案 A”）。
2. **核心矛盾是不是一眼能看到？**（例：权重差 10 倍就必须把人数长度画出来，不能藏在括号数字里）。
3. **当前处于哪个预设/状态？**（所有互斥按钮必须有 `aria-pressed`）。
