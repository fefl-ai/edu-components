# O00 · `edu-linked-analysis`（联动可视分析台）冻结规格

本文档冻结组件 **O（联动可视分析台）** 的组件卡、内置数据集、记录与状态 Schema、选择不变量及原子件拆分边界，作为 `O01`–`O04` 实现与后续 `M/L/N/K/I` 复用的唯一依据。

---

## 1. 组件卡与入口

- **标签名**：`edu-linked-analysis`
- **工作区入口**：`@edu-kit/it/linked-analysis`（导出 `registerLinkedAnalysis()`），同时由 `@edu-kit/it` 的 `register2D()` 统一注册。
- **模式契约**：
  - `interactive`（默认）：支持分类筛选、矩形刷选、线性/对数尺度切换、散点/记录行双向定位与一键清空。
  - `demo`：锁定自由参数与手动刷选，按内置分析步骤帧序列回放（全量总览 → 分类筛选 → 矩形刷选 → 对数尺度对比 → 单行双向定位 → 清空恢复），支持暂停、逐帧步进与重播。
- **规模与性能预算**：支持 `1–200` 条记录；单次筛选/刷选/尺度重算在 2D 下预算 `< 16 ms`。

---

## 2. 内置数据集（合成网购行为样本）

对应教材《数据与计算》5.4（图形表达与工具）及项目情境“网购行为”，内置 **24 条**合成记录（不含真实个人信息）。特意构造跨数量级（单价 `8–1200`、热度/销量 `2–480`）的长尾分布与若干重复值，用于对比**线性尺度左下角拥挤**与**对数尺度展开分布**的差异：

- 分类（4 类）：`数码配件`、`图书文具`、`生活日用`、`运动户外`
- 每条记录字段：`{ id: string, category: string, x: number, y: number, label: string }`
  - `x`：单价（元），严格正数（`8` 到 `1200`）
  - `y`：周销量/评价数，严格正数（`2` 到 `480`）

---

## 3. 输入与状态 Schema（对齐 `docs/contract.md`）

遵循统一信封 `Input<C, D, S>`，所有对象均为 `strictObject`（拒绝未知字段）：

```ts
interface LinkedRecord {
  id: string;        // 非空唯一稳定 ID
  category: string;  // 非空分类名
  x: number;         // 有限数值
  y: number;         // 有限数值
  label?: string;    // 可选展示名
}

interface LinkedAnalysisInput {
  version: 1;
  id: string; // 非空白
  kind: "edu-linked-analysis";
  config: {
    mode?: "interactive" | "demo";
    xLabel?: string;        // 默认 "单价 (x)"
    yLabel?: string;        // 默认 "销量 (y)"
    categoryLabel?: string; // 默认 "商品分类"
  };
  data: {
    records: LinkedRecord[]; // 1..200 条，id 唯一
  };
  state?: {
    mode: "interactive" | "demo";
    frame: number;           // 非负整数
    params: {
      scale: "linear" | "log";
      categories: string[];  // 空数组表示全部分类
      brush: { x0: number; y0: number; x1: number; y1: number } | null;
      activeId: string | null;
    };
  };
}
```

- **受控与事件**：存在 `state` 时为受控模式，交互只发出 `edu:intent`（`action`: `"filter" | "brush" | "scale" | "select" | "clear" | "mode" | "seek" | "reset"`，`payload` 为完整 `state` 快照），宿主回写 `input.state` 后提交且不重复发事件。
- **生命周期**：实现 `snapshot()`、`reset()`、`dispose()`，以及 `play()`、`pause()`、`seek(frame)`。

---

## 4. 选择状态与内核不变量（`O01` 验收基准）

1. **筛选与刷选依次组合**：
   - 先按 `categories` 过滤（空数组 = 不过滤）；
   - 再按 `brush` 过滤：闭区间 `[min(x0, x1), max(x0, x1)] × [min(y0, y1), max(y0, y1)]`（含边界点）。
2. **坐标尺度可逆与非法值保护**：
   - `brush` 始终保存在数据坐标系下，切换 `linear` ↔ `log` 时同一 `brush` 保留且反算坐标一致；
   - `log`（以 10 为底）要求可见/输入坐标严格 `> 0`。若数据包含 `x <= 0` 或 `y <= 0`，切换到 `log` 时内核显式报错（触发 `edu:error` 并保持上次有效状态），禁止静默丢弃或产生 `NaN`。
3. **聚合柱不变量**：
   - 按所有原始分类统计当前匹配记录数，`sum(bins.count) === brushed.length`；空结果时所有柱计数为 `0`。
4. **双向定位不变量**：
   - 点击散点或记录表行均更新 `activeId`；若筛选/刷选变化导致当前 `activeId` 不在 `brushed` 集合内，则自动将 `activeId` 置为 `null`。
5. **清空恢复**：执行清空后 `categories = []`、`brush = null`、`activeId = null`，匹配集恢复全量 `records`。

---

## 5. 原子件拆分边界（`O02` 与后续复用）

### 本轮必须作为独立原子件公开（`O02`）
1. **`edu-scatter`（`@edu-kit/it/scatter`）**：可复用刷选散点基础件。
   - 职责：线性/对数坐标映射、矩形拖拽刷选（`pointerId` 隔离、拖出边界钳制、`Esc`/失焦/`pointercancel` 恢复起点、单次刷选只提交一次事务）、键盘步进选中点、`activeId` 高亮。
   - 公开理由：阶段一的 **`M01`（聚类）** 与 **`N01`（分类边界）** 均直接复用该散点与选择事务。
2. **`edu-record-table`（`@edu-kit/it/record-table`）**：可复用记录表基础件。
   - 职责：稳定记录 `id` 索引行渲染、行点击与键盘上下步进选中、`activeId` 双向高亮、空结果可读提示。
   - 公开理由：阶段一的 **`L01`（关联规则分母回查）** 与 **`K01`（记录清洗与溯源）** 均直接复用该记录表。

### 暂保持在内部、等第二个消费者出现后再提取
1. **聚合柱视图**：当前仅 `O` 使用；待 **`I01`（数据流与采样偏差台）** 作为第二个消费者出现时，再评估是否拆为独立原子件并复查接口。
2. **分类筛选按钮组与尺度切换条**：轻量组合 UI，无独立高成本手势状态，不单独封装原子件。
3. **分析纯函数内核**：随 `@edu-kit/it/kernels` 导出纯函数，无独立元件生命周期。
