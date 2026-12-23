# 3D 必要性评估（2026-12-23）

判据：3D 仅在"空间关系或生活化器材的操作本身承载知识"时保留；若 3D 只是把 2D 图表/符号换到三维坐标系、知识仍完全由平面表达，则移除。移除指组件不再提供 3D 视图与 3D 舞台代码，2D 交互与演示保持不变。

## 保留（5 件）

| 组件 | 保留理由 | 可改进点 |
|---|---|---|
| phy-optics 透镜光具座 | 真实光具座器材：拖光源/拖光屏、光线空间会聚、离焦光斑都是空间操作 | 无重大；保持 HF03 状态 |
| sorter 智能分拣 | 机构运动学：夹爪空间位置、漏抓/穿模边界必须三维核验 | 无重大 |
| phy-circuit 闭合电路 | 实验板生活场景：接线端/滑片/灯泡亮度是器材辨识 | 灯泡玻璃罩偏白蘑菇，改暖色低不透明让灯丝可见 |
| phy-kinematics 运动学 | 小车/轨道/光电门是生活场景；x-t 墙与直轨空间分离避免误读抛体 | x-t 轨迹为悬空管，补背板网格使其读作图表墙 |
| tech-structure 结构稳定性 | 节点/斜撑/重心垂线的空间关系即知识本身 | 默认机位器材占屏小，收紧相机 |

## 移除（29 件）与原因

| 组件 | 移除原因 |
|---|---|
| it-knn | 平面散点+距离环抬到玻璃板，距离与投票完全平面可表达 |
| math-function | 平面曲线/切线/斜率三角，第三维无信息 |
| math-sampling | 直方/分箱/均值尺是平面统计图 |
| math-simpson | 量筒比例本质平面柱状对比，合并反转由数值表达 |
| tech-workflow | 甘特排程是平面时间轴，3D 块无空间语义 |
| it-signal / it-waveform | 波形/采样竖线是平面时间序列 |
| it-expression / it-branch / it-loop | 语法树/分支/循环轨迹是符号图，平面更清晰 |
| it-sort-search | 高度条/比较交换弧是平面数组可视化 |
| it-network | 拓扑与 TTL 是平面图，设备外壳不增加空间理解 |
| it-logic-cpu | 门电平/寄存器总线是平面框图 |
| it-binary | 位权/拨杆/LED 是平面布局，2D 开关已足够 |
| it-structures | 栈/队列/树是抽象序列，架式比喻无空间知识 |
| it-sequence / it-flowchart | 执行轨迹/流程图是平面符号 |
| it-encoding | 字节/位格是平面网格 |
| it-pathfinding | 图与松弛是平面节点边 |
| it-scatter / it-record-table / it-linked-analysis | 散点/表格/联动是平面数据视图 |
| it-clustering / it-association | 质心/支持度是平面统计 |
| it-cleaning / it-stream-sampling | 清洗工位/走带是流程示意，平面更直白 |
| it-security / it-qa-rules | 摘要差异/规则证据是符号对照 |
| it-control-loop | 闭环拓扑是平面框图，反馈线平面即可读 |

## 兼容与展示层处理

- `@cleverfengliang/it/scenes-3d` 子路径保留但 deprecated：`mountIt3DStage` 对 IT 标签返回 null，`IT_3D_TAGS` 为空数组；normalize 记录工具保留供跨端与反例。已发布 0.2.0 消费者调用不报错但无 3D，破坏性语义在 0.3.0 发布说明中标注。
- `knn-3d.ts` 删除；KNN 仅 2D。
- 画廊详情页仅保留件提供 3D 切换/分屏；目录 3D 角标与搜索仅匹配保留件。
- 首页 3D 长廊/沙盘改为保留 5 件展示；美术馆 IT/数学/流程展座改为静态徽标+弹窗挂 2D 组件，物理/结构保留 3D 弹窗。
- 课堂模式不受影响（原本隐藏 3D）。

## 必要件改进与化学调研

保留件改进见上表（电路灯泡、运动学背板、结构相机）。化学学科调研见 [chemistry-plan.md](chemistry-plan.md)。
