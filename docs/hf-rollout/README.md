# 全库 3D 推广（HF04–HF08）

按三件标杆的流程执行：设计依据 → 精模与材质 → 交互五问 → 实拍对照 → 课堂预算 → 门禁。设计依据为既有 [model-audit 评估](../model-audit/index.html) 的逐件"精模＋参数驱动"条目与 [target.png](../model-audit/target.png)（电路保留现有滑动变阻电路、桁架保留可变框架、位权板参照右下），不另生成概念图。实拍来自 Chromium 离线构建，1280 × 900，含默认与旋转视角。

## 批次与交付

| 批次 | 范围 | 关键交付 |
|---|---|---|
| HF04 | core 材质工厂 + 物理 circuit/kinematics | matGlass 改半透明无折射、matObject 清漆降档、matStructure 补 envMapIntensity；电路补瓷芯绕线（漆包线介质）、滑片接触、香蕉头、红黑绝缘软线、双电池；运动学补车轮胎面、光电门 |
| HF05 | tech structure/workflow | 销轴节点板、地脚螺栓、重心垂线与支撑面投影同内核比例；倾角真实参与几何；依赖箭头按 deps、关键边高亮、改参原因反馈；拉丝时标护板、伸缩工件、磨砂余量条 |
| HF06 | math function/sampling/simpson | 切线尺+触针+同面斜率三角；切线方向与驻点阈值与内核统一；分箱+双均值尺+来源标签；量筒厚口蚀刻刻度+导流槽+实例化球；偏置滑块均匀态禁用 |
| HF07 | it scenes-3d 25 builder | 修复 24 个舞台无面板 source 的同步根因（同屏自动发现 edu-* 节点）；主题切换重建重放；signal/waveform/branch/loop/expression 等改真实数据驱动；binary 位权板、sort-search 比较/交换、network 四段设备与 TTL、logic-cpu 裸板针脚芯片盖按设计图升级 |
| HF08 | knn-3d 烟玻璃 + museum | 烟玻璃去 transmission；美术馆环境反射 0.85→0.42、展座/雕塑降档、展罩低反光；销毁清理窗口监听、指针捕获与取消、弹窗时键盘抑制、最短角度插值；主线补弹窗异步世代令牌 |

## 实拍对照

物理：[电路](phy-circuit.png) · [电路旋转](phy-circuit-rotated.png) · [运动学](phy-kinematics.png) · [运动学旋转](phy-kinematics-rotated.png)
通用技术：[结构](tech-structure.png) · [结构旋转](tech-structure-rotated.png) · [流程](tech-workflow.png) · [流程旋转](tech-workflow-rotated.png)
数学：[函数](math-function.png) · [函数旋转](math-function-rotated.png) · [抽样](math-sampling.png) · [抽样旋转](math-sampling-rotated.png) · [辛普森](math-simpson.png) · [辛普森旋转](math-simpson-rotated.png)
信息科技：[位权板](binary.png) · [排序查找](sort-search.png) · [网络](network.png) · [逻辑CPU](logic-cpu.png) · [信号](signal.png) · [波形](waveform.png) · [KNN](knn.png) · [分拣](sorter.png)（各含 -rotated 旋转视角）
美术馆：[大厅](museum.png) · [大厅旋转](museum-rotated.png)

## 本轮根因与修复

- 电路绕线白团：密集螺旋金属高光叠加超过 bloom 阈值。绕线改漆包线介质（metalness 0.15、roughness 0.5），与 HF03 透镜环同一根因族。
- IT 舞台不同步：main.ts 只给 KNN 传 source，其余 24 舞台无 hostUpdated。挂载层同屏自动发现面板节点修复。
- 主题残留：setTheme 原先不重建程序化场景，现清空重建并重放最近快照。
- 结构倾角/重心与内核不同源、流程弧线不按 deps、数学切线镜像与阈值不一致：均已对齐内核判据。

## 边界修复（HF09，2026-12-23）

- structure：侧推力参与倾覆力矩。导出自重 G=20 N，推力作用于重心高度；tanθc=(G·b/2−F·cgH)/(G·cgH)，F·cgH≥G·b/2 时零倾角即倾倒；剪切行为不变。反例：零推力回退旧公式、临界角随推力单调下降、推力主导零倾角倾倒。
- workflow：criticalIds 按 ES 升序（拓扑序），打乱输入顺序不变。
- sampling：结果加性 domainMax=max(110, 样本峰值向上取整到 10)，2D/3D 共用显示域，越界夹取路径不再触发。
- function：加性 isConstant；常函数文案"常函数：斜率恒为 0，无极值点"，非常函数切点才称"驻点（切线水平）"；常函数不再绘极值标记。
- qa-rules：加性 hits 数组（全部命中+证据+匹配槽），首命中字段兼容；面板与 3D 多规则同时点亮。
- stream-sampling：帧加性 retainedIds/discardedIds/eventStates，偏置丢弃逐事件可复算；3D 按真实身份标记。
- IT 六件自定义数据进 3D：record-table/association/cleaning/pathfinding 快照-only 补 records/图结构（输入契约本就携带）；encoding 输入契约加性 dots（≤4096 项 0/1）并再生 manifest；waveform 的 samples/rate 走 viewSnapshot（基类受控回写对 params 做数值校验，数组不能进 snapshot）。scenes-3d 移除默认回退，新增 normalizeIt3DSnapshot/normalizeIt3DRecords 供跨端与反例。
- 课时夹具同步：tech-lessons"加宽支撑+三角形桁架稳定"推力 40→10 N，使新力矩模型下仍稳定（40 N 时 F·cgH=1600 > G·b/2=1000 会倾倒）。

反例先行：HF09 三项内核反例初始红灯后转绿；内核 69 项、全量浏览器与课堂三档、打包与宿主通过。

## 验证

定向 ESLint、tsc、构建、62 项内核、全量浏览器回归（含课堂 720/768/1080）、本地打包与独立宿主通过。主线复核修复子代理遗留类型错误五处（递归布局隐式 any、sequenceTrace 未导入、闭包赋值收窄、structure 倾角参数、workflow 调色板字段）。真实课堂设备帧率与触控仍未实测。
