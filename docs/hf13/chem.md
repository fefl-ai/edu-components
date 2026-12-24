# HF13 化学 C01 精修与 C04/C05 绘制合批

本轮只修改 C01、C04、C05 场景及其定向测试，支持 PC 桌面窗口、嵌入式宿主和教室大屏。未改共享舞台、化学纯函数、控件清单、根配置、看板或构建脚本，也未在画面中添加文字、数字标签或水印。

## C01 分子运动与扩散

### 反例先行

先在 `tests/chem-c01.mjs` 追加场景反例，旧实现稳定失败 3 项，覆盖：

- 大罩体缺少明确的壁厚、杯嘴和抬升停放位，小烧杯与滴管瓶也缺少可识别的结构命名。
- 罩体、杯体、瓶体与旋钮的绑定对象没有完整结构名，间距没有停靠刻度，温度没有独立可视量表。
- 液面缺少随高度移动的弯月面，酚酞杯没有推进式变色前沿，罩外逸散粒子也不可见。

### 器材与交互精修

- 大烧杯改为双层壁厚 `LatheGeometry` 倒置罩体，补齐卷边杯沿、杯嘴和顶部提钮；移开后落到左上方的黄铜环形停放架，底座上的罩合定位环保留罩合基准。
- 两只小烧杯改为带内外壁、底部厚度、杯嘴、杯沿、底环、停靠环和四道刻度的双壁烧杯。氨水杯与酚酞杯各自保留独立液柱和随液面移动的弯月面。
- 右侧氨水滴管瓶增加厚壁琥珀瓶身、标签带、瓶颈黄铜圈、胶头滴管、玻璃管、管内液柱和独立瓶托。
- 底座前缘增加对称间距轨道，刻度覆盖 1–8 cm、每 0.5 cm 一个停靠位；当前值对应刻度加宽，两只小烧杯沿轨道对称移动。
- 前侧增加独立温度柱与刻度，柱高随 10–45 ℃ 单调增长；顶侧温度旋钮同步转动。
- 保留全部既有绑定：`c01-cover-beaker -> covered`、`c01-ammonia-beaker` 与 `c01-ammonia-dropper-bottle -> volume`、`c01-indicator-beaker -> distance`、`c01-temp-knob -> temp`。

### 教学反馈

- 60 个密闭粒子改为一次实例化绘制，随温度升高加快运动，并随扩散进度向酚酞杯聚拢；粒子总数由 `insideParticles` 驱动。
- 未罩合时，密闭粒子数量按模型单调减少，同时显示一层橙琥珀色逸散粒子，向罩体外上方散开；重新罩合后逸散层归零。
- 酚酞液仍按模型浓度由浅蓝无色过渡到玫瑰红，液体内部增加 28 点实例化变色前沿。前沿从靠近氨水杯的一侧开始，随 `pink` 增大逐列向杯内另一侧推进。
- 温度越高，粒子位移速度和粒径越大；间距拉大后两只小烧杯在轨道上的视觉位移达到约 0.40 舞台单位，便于直接比较扩散路程。

### 尺寸预算

按默认、罩合极值、移开最大间距与无氨水状态做模型包围盒检查：

| 状态 | 包围盒尺寸 |
| --- | --- |
| 默认罩合，间距 4 cm | `7.78 × 3.845 × 3.284` |
| 罩体移开，间距 8 cm，45 ℃，加量 2 mL | `7.78 × 4.507 × 3.296` |
| 罩合，间距 1 cm，10 ℃，无氨水 | `7.78 × 3.845 × 3.284` |

所有状态均位于 `8 × 4.6 × 3.6` 平台预算内，最低点保持 `y = 0`。

## C04 密闭容器中的质量守恒

### 优化前结构

- 默认态约 174 个可见绘制单元，`InstancedMesh` 为 0。
- 四只调平脚逐件拆成 12 个网格；防风罩竖边、顶边、角码和合页共 14 个重复网格；刻度 11 个网格；双托盘铆钉 12 个网格；气泡 15 个网格；逸散气团 4 个网格。

### 优化后结构

| 结构 | 改前 | 改后 | 手段 |
| --- | --- | --- | --- |
| 调平脚、套圈、脚垫 | 12 个 Mesh | 3 个 InstancedMesh | 按几何与材质分三组合批 |
| 防风罩竖边、顶边、角码、合页 | 14 个 Mesh | 4 个 InstancedMesh | 同尺寸重复件合批 |
| 刻度盘刻度 | 11 个 Mesh | 1 个中心独立刻度 + 1 个 10 实例批次 | 保留橙色中心刻度，其余合批 |
| 双托盘铆钉 | 12 个 Mesh | 左右各 1 个首件 + 1 个 5 实例批次 | 保留原 `rivet-0` 命名与接触位置 |
| 烧瓶气泡 | 15 个独立 Mesh | 1 个动态 InstancedMesh | 每帧写实例矩阵 |
| 逸散气团 | 4 个独立 Mesh | 1 个动态 InstancedMesh | 密闭时 `count = 0`，按泄漏等级启用 |

默认态可见绘制单元由约 174 降到 124，模型级降幅约 28.7%。若沿用 HF12 的 182 次基线并按可见结构对应估算，预计降至约 130–132 次，降幅约 27%–29%。最终 WebGL draw call 数值由主代理统一重测。

### 保留的可辨结构

`mass-window-dial`、`mass-balance-pointer`、`mass-beam`、`mass-pan-left-hanger`、`mass-pan-right-hanger`、`mass-pan-left-contact-pad`、`mass-pan-right-contact-pad`、`mass-guard-glass`、`mass-flask-body`、`mass-safety-indicator` 及原有密封/敞口/泄漏拖拽绑定均保留。新增模型断言锁定刻度盘、指针、吊架、状态灯与合批批次数量。

## C05 气体制取与收集

### 优化前结构

- 默认态约 174 个可见绘制单元，`InstancedMesh` 为 0。
- 药剂床共有 62 块逐件网格，其中深色药剂 34 块、白色药剂 28 块，切换药品时整组替换。
- 底座脚 4 个、双立柱及脚帽 6 个、发生瓶限位卡脚 4 个、水槽角柱 4 个、水槽水纹边 4 个均为逐件网格。

### 优化后结构

| 结构 | 改前 | 改后 | 手段 |
| --- | --- | --- | --- |
| 深色药剂床 | 34 个 Mesh | 1 个 InstancedMesh | 以单位十二面体加实例缩放保留随机尺寸与旋转 |
| 白色大理石床 | 28 个 Mesh | 1 个 InstancedMesh | 同上，并保留原随机种子与调用顺序 |
| 底座脚 | 4 个 Mesh | 1 个 InstancedMesh | 四角同几何合批 |
| 立柱、柱脚、柱帽 | 6 个 Mesh | 3 个 InstancedMesh | 左右对称件合批 |
| 发生瓶限位卡脚 | 4 个 Mesh | 1 个 InstancedMesh | 同几何圆周排布 |
| 水槽角柱 | 4 个 Mesh | 1 个独立首件 + 1 个 3 实例批次 | 保留 `trough-corner-post-0` 命名 |
| 水槽水面亮边 | 4 个 Mesh | 1 个 InstancedMesh | 以实例缩放表达两组横边与两组纵边 |

默认态可见绘制单元由约 174 降到 127，模型级降幅约 27.0%。若沿用 HF12 的 190 次基线并按可见结构对应估算，预计降至约 139–145 次，降幅约 24%–27%。最终 WebGL draw call 数值由主代理统一重测。

### 保留的可辨结构

`dropping-funnel`、`dropping-funnel-bulb`、`dropping-funnel-stopcock`、`dropping-funnel-stem`、`stopper-port-funnel`、`stopper-port-outlet`、`delivery-tube`、`delivery-tube-core`、`gas-jar-glass`、`gas-jar-mouth`、`method-status-indicator`、`seal-gap-ring`、`flask-meniscus`、`trough-bottom` 与全部原拖拽绑定保留。新增模型断言锁定滴加漏斗、旋塞、导管、集气瓶口、水槽亮边、状态灯和实例批次。

## 材质与兼容边界

- 本轮未改 bloom 参数；C01、C04、C05 的非信号材质 `envMapIntensity` 均不高于 0.5，未引入新的构图或状态色；C01 复用原场景的琥珀、玫瑰红、青蓝与石墨色值。
- C01 与 C04 无 `transmission` 折射。C05 普通玻璃已移除 `transmission`，仅 `tubeGlass` 因 `tests/chem-c05.mjs` 既有断言明确要求 `transmission >= 0.5`，按“不得删除既有断言语义”的约束保留为 `0.5`；同时把 `ior` 设为 `1`、`thickness` 设为 `0`，消除折射偏折。该处与“完全无 transmission 属性”的通用配方存在字面冲突，需后续若允许改写旧断言时再降为 `0`。

## 定向验证

```text
node --experimental-strip-types --test tests/chem-c01.mjs tests/chem-c04.mjs tests/chem-c05.mjs
# 53 passed, 0 failed
```

定向 ESLint 仅检查本轮改动的 3 个场景文件与 3 个测试文件，结果无错误。未按任务边界运行全量 lint、`pnpm verify`、构建、截图、看板、门禁或提交。

## 改动路径

- `packages/chemistry/src/c01-scene.ts`
- `packages/chemistry/src/c04-scene.ts`
- `packages/chemistry/src/c05-scene.ts`
- `tests/chem-c01.mjs`
- `tests/chem-c04.mjs`
- `tests/chem-c05.mjs`
- `docs/hf13/chem.md`
