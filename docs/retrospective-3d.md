# 三件标杆 3D 教具复盘（HF01–HF03）与推广方案

复盘对象：透镜光具座、关节臂分拣机、K 近邻实验板。目的是把三轮迭代的决策、根因与验收方法固化，供其余 3D 组件推广复用。队列状态以 [progress.md](progress.md) 为准。

## 迭代时间线

| 轮次 | 目标 | 关键决策 | 结果 |
|---|---|---|---|
| 阶段 J | 3D 从"能转的模型"升级为精密教具 | 底座引入环境贴图、阴影、Bloom（0.28/0.35/1.05）、DOM 标签、弹簧 tween、约束拖拽；matGlass 工厂用 transmission 0.95、envMapIntensity 1.2 | 底座能力齐全，但埋下反光与折射两类视觉隐患 |
| HF01 | 首轮机密建模 | 光具座散热口/滚花/刻度/压圈，分拣机双连杆反解，KNN 等比双轴；声明验收边界（真机未测） | 结构可信，离线截图存档 |
| HF02 | 材质差异化 | 镀铬立柱、更通透镜片（transmission）、烟色玻璃、缎面关节 | 默认视角质感提升，旋转视角反光问题暴露 |
| HF03 | 用户反馈驱动纠偏 | 可读性优先：bloom 降强度提阈值、玻璃去折射、光屏独立、交互反馈补全、课堂适配、契约可选扩展；子代理并行 | 旋转视角清晰，实验认知正确，全门禁通过 |

## 做对的

1. **反例先行 + 门禁**。HF03 先写离焦/找像/契约越界反例再实现；课堂高度断言（720/768/1080 容器 scrollHeight 等于视口）直接抓出新增 UI 行溢出。自动化不能代替真机，但能守住回归底线。
2. **截图三件套**：默认视角、旋转视角、关键交互状态。旋转视角是 HF02 问题的唯一暴露面；只拍默认视角会漏掉全部反光问题。
3. **子代理按组件切分、写集不相交**。分拣机与 KNN 各一个代理；core-3d、scenes-3d、tests、docs 保留主线。代理报告"修不了"的项（多类别分类需改内核契约、scenes-3d 旧文案）由主线接手，边界清晰。
4. **契约可选字段扩展**。strictObject 下新增 `screenDistance?: number`，旧宿主与演示模式零破坏；演示保持自动贴像平面，交互默认手动。
5. **子系统隔离诊断**。隐藏光线/隐藏透镜/隐藏 additive 三组对照，最终把白团归因到 bloom 而非材质本身。

## 做错与代价

1. **HF02 方向偏差**：把"真实"等同于强反射与折射。教具的第一目标是任意视角可读，实物感其次。教训：立项时就把"旋转视角可读性"列为验收项，而不是等用户反馈。
2. **白团归因走了三次弯路**（环境反射→transmission 采样→光线 HDR 叠加），每次错误假设都消耗一轮构建+截图。教训：视觉异常先做子系统隔离对照，再调参数；后处理（bloom）是全局放大器，应优先排查。
3. **课堂溢出消耗三轮 verify**（分拣 821→732→720，KNN 1114→1080）。教训：新增 UI 行前先量课堂容器预算，新行必须自带 `data-classroom` 压缩规则，一次到位。
4. **子代理产物需主线复核**：代理留下一个 tsc 类型错误（Record<string, number> 传结构类型）和一处重复 class 属性，eslint 不报、构建才报。教训：代理交付必须过主线 tsc + 视觉审查。
5. 流程小成本：apply_patch hunk 乱序失败两次；诊断临时脚本删除后验证 SHA 失配需重跑 verify。教训：临时产物用完即删，并在最终 verify 之前清理。

## 根因目录

| 现象 | 根因 | 修复 |
|---|---|---|
| 旋转视角大片白团 | 暗色 bloom 阈值 1.05 低于金属高光峰值（主光 2.0），高光被放大 | bloom 0.12/0.2/1.15；core 副本 sync-core 同步 |
| 透镜白色 smear | transmission 折射采样在曲面法线+软件 WebGL 下采样高亮区 | 教学玻璃改半透明无折射：opacity 0.22、roughness 0.3、specularIntensity 0.1、envMapIntensity 0.12、depthWrite false |
| 端面视角光线叠色饱和 | HDR 光线 + additive 光晕沿视线叠加 | 光线核心回非 HDR（暗色增益 1.0），additive 光晕 0.05、光子点 0.85 |
| 拖物距光屏跟着跑 | screenX 直接取像距，自动贴像平面 | 光屏独立器材 + 离焦弥散光斑 + 一键找像 + 清晰度读数 |
| 改参数时间轴跳 0 | 公共 Panel.changeParameter 固定 frame: 0 | 组件覆写保留当前帧 |
| 课堂容器溢出 | 新增 UI 行无课堂压缩 | data-classroom 下画布 max-height 30vh、判定行/状态行紧凑化 |

## 单件推广验收清单

- 设计依据：用 [model-audit](model-audit/index.html) 既有逐件条目与 [target.png](model-audit/target.png)，不另生成概念图（用户纠正：推广轮曾误加新概念图步骤）。
- 材质：非信号 envMapIntensity 0.25–0.5；金属 roughness 0.38–0.6；clearcoat ≤0.08；玻璃用半透明无折射配方；信号材质（userData.signal / MeshBasicMaterial 教学元素）不动。
- 后处理：确认 bloom 参数为 0.12/0.2/1.15；新增 HDR 元素亮度 ≤1.45。
- 截图三件套存档 docs/hfXX/，旋转视角必须结构、标签、信号可读。
- 交互五问（学生视角）：原理是否一眼可见？决策依据是否在动作前可见？结果反馈是否带原因？拖动/改参联动是否符合直觉？边界情形（虚像、平票、漏抓、u=f）是否有明确标注？
- 课堂：720/768/1080 容器无溢出；新增行自带压缩规则。
- 契约：行为变化先写内核反例；新参数用可选字段保持 strictObject 兼容。
- 快照分层：基类 Panel 的受控回写对 state.params 做数值校验，数组/对象数据（samples、records、dots）只能走 viewSnapshot 或自定义 Lit 面板的 zod 契约；混入 snapshot 会静默退回非受控。
- 门禁：定向 ESLint（仅改动文件）→ pnpm verify → resume → gate；文档同步。

## 其余 3D 面盘点与推广队列

| 面 | 现状风险 | 批次 |
|---|---|---|
| core 材质工厂 matGlass/matObject | matGlass transmission 0.95、env 1.2、specular 1；matObject clearcoat 0.35 | HF04 |
| physics circuit-3d / kinematics-3d | 灯泡用 matGlass（白团风险）；运动学三图联动需交互审查 | HF04 |
| tech structure-3d / workflow-3d | workflow 缓冲件 matGlass 0.28；结构受力标签可读性 | HF05 |
| math function-3d / sampling-3d / simpson-3d | 迁移件材质未过 HF03 配方 | HF06 |
| it scenes-3d 25 个 builder | box/ball 助手 clearcoat 0.25/0.3、roughness 0.25–0.35；面板驱动动画舞台，重点材质可读 + 2D/3D 同步 | HF07a 五个课堂标杆，HF07b 其余 20 |
| knn-3d 烟色玻璃 / museum-3d | 烟玻璃 transmission 0.86 残留；museum clearcoat 1.0、roughness 0.05（展陈允许适度光泽，需旋转复查） | HF08 |

交互审查区分两类：可操控 3D（optics/sorter/knn）审拖拽与器材独立性；面板驱动动画舞台（IT 25）审材质可读、2D/3D 同帧一致与课堂断点。多类别分拣等需改内核契约的能力单独立项，不混入材质批次。
