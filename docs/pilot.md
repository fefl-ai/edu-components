# 信息技术首批 · 本地验证版

首批固定为 A、E、G、H、Q。其他组件延后。预览是独立测试宿主，导航及主题开关不属于库。所有公开交互组件含未来原子件和 Hub 必须提供交互与演示两种模式。纯函数、资产、内部视图无单独模式。3D 在空间观察有价值时提供漫游。

## 模式契约

|mode|行为|验收|
|---|---|---|
|interactive 交互|默认。改参数从第 1 帧重算，支持步进和拖动定位|改值后图形、数值、执行状态一致|
|demo 演示|进入后等用户或宿主播放，锁定专业参数，可暂停、逐帧、拖动和重播。使用交互模式同一内核|相同参数和帧的领域结果完全一致，到末帧停止，无隐式循环|
|roam 漫游|Q 专用。暂停模拟，拖动环绕、右键平移、滚轮缩放，可复位视角|相机操作不写领域数据，退出后保留进度|

切模式自动暂停并保留参数与帧。无自主时间轴的基础件以后使用可回放的示例输入序列。切换接口 setMode(mode)，宿主传入 input.config.mode 初始化。受控模式以 state 为准，宿主收到 edu:intent 后回写。演示期间宿主负责及时响应进度意图。帧编号从 0 开始，界面从 1 开始。重置回到默认参数或传入输入，视角有独立复位按钮。

## 调用卡

工作区源码需要 TypeScript 构建环境、Lit 3。导入 @edu-kit/it 调用 register2D()。Q 额外安装 three 0.180.0，动态导入 @edu-kit/it/sorter 调用 register3D()，需要 WebGL2。未发布 npm 包。注册后可直接插入对应标签。

|标签|适用场景与参数范围|边界|
|---|---|---|
|edu-signal|A 观察正弦波采样和码字。hz 1–12、rate 4–64、bits 1–8|固定 1 秒，均匀量化，不进行音频解码或带限重建|
|edu-expression|E 比较 a+b×4 与 (a+b)×4。a、b 为 −10 到 10，group 0 或 1|固定表达式，不含任意函数|
|edu-branch|G 比较大于、等于、低于。x 和 threshold 0–100|单条 if / elif / else 链|
|edu-loop|H 内外层次数 rows、cols 1–6，触发值 stop 0–6，skip 0 退出、1 跳过|固定双层 for，非完整 Python 解释器|
|edu-sorter|Q 时序验证。speed 0–0.8 步长 0.05 m/s，delay 1–3 步长 0.1 s|4 秒、25 个模拟步/秒。程序化示意模型，不含真实传感器、物理碰撞或实物复刻|

```js
import { register2D } from '@edu-kit/it'
register2D()
const el = document.createElement('edu-signal')
el.input = {version:1, id:'s1', kind:'edu-signal', config:{mode:'demo'}, data:{hz:3,rate:24,bits:3}}
document.body.append(el)
el.play()
```

## 默认风格与拆分

信息技术采用浅色仪表面板、深蓝绘图区、青绿主信号、琥珀对照轨迹。代码逐行显示，当前行用箭头和底色双重标记。使用 --edu-surface、--edu-text、--edu-stage、--edu-trace、--edu-mark、--edu-accent、--edu-on-accent、--edu-radius、--edu-font。Q 目前开放 --edu-mat-belt-color，修改后调用 refreshTheme()。预览提供暖色替换样例。

Panel 共享模式、输入与进度控制。Trace 共享程序轨迹视图。五个计算函数可独立测试。当前参数滑块直接复用原生控件；单个样点和执行行按快照统一生成。Q 暂用同一时钟驱动夹爪与输送物体，进入实物建模阶段再按真实机械接口拆出独立机构。当前未独立发布 UI 原子件。

## 发布前缺口

全量 Schema 和错误定位、完整材质槽、独立原子件、真实设备参考和物理验证、多触点真机、核显性能与内存、外部安装和 Skill 选件评测仍需完成。现阶段仅验证代码和本地预览，不代表满足发布门槛。
