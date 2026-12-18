# 信息技术首批 · 本地验证版

首批固定为 A、E、G、H、Q。其他组件延后。预览是独立测试宿主，导航及主题开关不属于库。所有公开交互组件含未来原子件和 Hub 必须提供交互与演示两种模式。纯函数、资产、内部视图无单独模式。3D 在空间观察有价值时提供漫游。

## 模式契约

|mode|行为|验收|
|---|---|---|
|interactive 交互|默认。改参数从第 1 帧重算，支持步进和拖动定位|改值后图形、数值、执行状态一致|
|demo 演示|进入后等用户或宿主播放，锁定专业参数，可暂停、逐帧、拖动和重播。使用交互模式同一内核|相同参数和帧的领域结果完全一致，到末帧停止，无隐式循环|
|roam 漫游|Q 专用。暂停模拟，拖动环绕、右键平移、滚轮缩放，可复位视角|相机操作不写领域数据，退出后保留进度|

切模式自动暂停并保留参数与帧。无自主时间轴的基础件以后使用可回放的示例输入序列。切换接口 setMode(mode)，宿主传入 input.config.mode 初始化。受控模式以 state 为准，宿主收到 edu:intent 后回写。受控演示等待宿主确认进度后再安排下一步。帧编号从 0 开始，界面从 1 开始。重置回到默认参数或传入输入，视角有独立复位按钮。

## 调用卡

工作区源码需要 TypeScript 构建环境、Lit 3 和 Zod 4。导入 `@edu-kit/it` 调用 `register2D()`。Q 额外安装 three 0.180.0，动态导入 `@edu-kit/it/sorter` 调用 `register3D()`，需要 WebGL2。当前只生成本地候选 tarball，未发布 npm 包。注册后可直接插入对应标签。

|标签|适用场景与参数范围|边界|
|---|---|---|
|edu-signal|A 观察采样、量化、混叠和重建。shape 0 正弦、1 三角、2 方波，hz 1–12、rate 4–64、bits 1–8|固定 1 秒，均匀量化，对量化样点作实傅里叶周期插值，不承诺还原唯一原信号|
|edu-expression|E 编辑表达式、点击节点和回放。a、b、c 为 −10 到 10 的整数|受限语法，见 E01|
|edu-branch|G 阈值判断与短路。x 和 threshold 0–100，scenario 0–2|三种预设分支，条件自定义见表达式组件|
|edu-loop|H 循环调试器。kind 0 为嵌套 for，1 为 while|预设轨迹，参数与保护规则见 H01|
|edu-sorter|Q 光电检测与移载。speed 0–0.8 步长 0.05 m/s，delay 1–3 步长 0.1 s|7 秒，50 个模拟步/秒。原创示意，非实物复刻|

```js
import { register2D } from '@edu-kit/it'
register2D()
const el = document.createElement('edu-signal')
el.input = {version:1, id:'s1', kind:'edu-signal', config:{mode:'demo'}, data:{hz:3,rate:24,bits:3}}
document.body.append(el)
el.play()
```

## 默认风格与拆分

信息技术采用浅色仪表面板、深蓝绘图区、青绿主信号、琥珀对照轨迹。代码逐行显示，当前行用箭头和底色双重标记。使用 `--edu-surface`、`--edu-text`、`--edu-stage`、`--edu-trace`、`--edu-mark`、`--edu-accent`、`--edu-on-accent`、`--edu-radius`、`--edu-font`。Q 的 `belt` 材质槽开放 `--edu-mat-belt-color`、`--edu-mat-belt-roughness`、`--edu-mat-belt-metalness`，修改后调用 `refreshTheme()`；实例的 `materials.belt` 优先于这些变量。预览提供暖色替换样例。

Panel 共享模式、输入与进度控制。循环组件使用 LoopFrame 记录逐步状态。五个计算函数可独立测试。参数与播放控件共用原生滑块和按钮模板；单个样点和执行行按快照统一生成。Q 分离输送、传感、龙门与移载判定，内部机构共享场景坐标和资源，尚未独立注册。波形观察器已可独立注册，尚未发布。

## 本地候选与发布前缺口

8 件候选已有严格输入契约、生成式 JSON Schema、错误路径、快照回写、Q 材质槽、上下文上限和销毁测试。`pnpm pack:it` 生成可被干净宿主安装的本地 tarball，`pnpm test:host` 验证 2D 不引入 Three.js，以及显式安装 three 后的 3D 宿主。真机多触点与长时性能、真实设备参考和物理验证、正式 npm 发布与 Skill 选件评测仍需完成。现阶段验证的是本地候选，不代表满足发布门槛。

## A01 测量约定

样点取 [0,1) 秒，量化覆盖 [−1,1] 含端点，正中值向上取整。误差读数为选中点的绝对误差与全体样点的均方根误差。基频折叠显示与最近采样率整数倍的频差绝对值，不代表完整频谱。偶数样点的奈奎斯特项取余弦。紫色虚线可通过 --edu-fit 改色，方波跳变附近可能出现振铃。例：采样率 8 Hz 时切换 2 Hz 与 10 Hz 正弦，比较码字和重建曲线。

## A02 独立波形观察器

适用于等间隔单通道测量序列。只需波形时使用独立入口，register2D() 也会注册。信号实验台与观察器复用 WavePanel 的 SVG 和指针处理，避免嵌套两套进度和重复事件。

```js
import { registerWaveform } from '@edu-kit/it/waveform'
registerWaveform()
const scope = document.createElement('edu-waveform')
const input = { version: 1, id: 'sensor', kind: 'edu-waveform',
  config: {mode: 'interactive'}, data: {samples: [0, 1, 0, -1], rate: 4} }
scope.input = input
document.body.append(scope)
```

samples 为 2–1024 个有限数值的普通数组，rate 为正采样率（Hz）。第 i 点时刻 i/rate 秒，右端标记为采样窗口终点 N/rate。纵向按绝对峰值缩放，折线仅连接样点。无输入时使用 32 点示例。非法序列发 edu:error 并保留有效图形。不适用不等间隔采集或实时流式分析。

点击或拖动按横轴定位，越界钳制。方向键步进，Home/End 跳至两端。拖动期间 Esc、失焦或 pointercancel 恢复起点。操作游标会暂停演示。默认每 220 ms 推进一步，仅用于观察，不代表采集周期。受控接入时将 state: scope.snapshot() 加入初始输入，监听 edu:intent，用 scope.input = {...input, state: event.detail.payload} 回写，保留原始 data。

## UI01 参数控制与播放控制

从工作区入口 @edu-kit/it/controls 分别调用 registerParameter() 和 registerPlayback()，也可用 register2D() 一次注册。独立实例与学科面板共用 control-views.ts 的两个模板，组合时由面板持有状态和计时器，避免子控件重复发送事件。两件均可独立切换交互与演示。预览中的两个实例相互独立。

```js
import { registerParameter, registerPlayback } from '@edu-kit/it/controls'
registerParameter()
registerPlayback()
const gain = document.createElement('edu-parameter')
gain.input = { version: 1, id: 'gain', kind: gain.localName,
  config: { label: '增益', min: 0, max: 2, step: 0.1 }, data: { value: 1 } }
const bar = document.createElement('edu-playback')
bar.input = { version: 1, id: 'steps', kind: bar.localName,
  config: { mode: 'demo' }, data: { frames: 12 } }
document.body.append(gain, bar)
```

- 参数控件适用于等距数值。默认范围 0–100、步长 1。步长为正，范围必须恰好分成 1–100000 步，初值落在刻度上。演示时锁定参数滑块，用播放和进度逐档观察。frame 为从零开始的刻度序号，params.value 为数值。重置回 data.value。
- 播放控件接受正整数 frames，重置回第 0 帧。默认每步 750 ms，播放前可设置元素 interval。定位和步进按钮暂停播放，到末帧自动停止，重播从头开始，移除后重新挂载保持暂停。
- 受控时传 state 并按序将 edu:intent 的 detail.payload 回写到 input.state，保留原数据与配置。自动推进每次只请求一帧，未回写时不重复请求。下一步等待时间从确认后起算，不用于严格实时同步。暂停不会撤销已经发出的意图，异步宿主应丢弃过期响应。

## E01 表达式求值

在 [本地展示站](http://127.0.0.1:5173/#expression) 输入 a + b * (c - 2)，点击解析或按 Enter。默认 a=2、b=3、c=6。单击树节点或聚焦后按 Enter、空格可暂停并跳转。方向步进通过底部进度控件操作。当前节点、原式列号和中间值按同一快照回放。树与面板共用内部布局函数，节点依赖本次解析的列号与轨迹，暂不作为独立控件。

```js
import { register2D } from '@edu-kit/it'
register2D()
const el = document.createElement('edu-expression')
el.input = {version:1, id:'calc', kind:'edu-expression',
  config:{formula:'a + b * (c - 2)',mode:'interactive'}, data:{a:2,b:3,c:6}}
document.body.append(el)
```

初始算式可通过 config.formula 设置。省略时兼容 data.group 为 0 或 1 的两个旧示例。state.formula 保存本次算式，编辑产生 formula 动作。受控宿主应保留初始 config 与 data，回传完整 state。求值步骤包含操作数读取，旧版帧号不能直接复用。

工作区 @edu-kit/it/kernels 导出 evaluateExpression(source, bindings)。返回 root、steps、value 或 error。每步 values 按源码零基 UTF-16 偏移记录已计算节点，面板列号从 1 开始。先左后右，乘除优先于加减，同级左结合，支持一元正负号。数字采用 JS 有限双精度，字符串限无转义单引号或双引号，两个字符串可用 + 拼接。输入最多 120 个 UTF-16 单元、31 个节点。语法无效保留上次有效树，类型错误、未知变量、除零或数值超限在对应节点停止。不支持函数调用、属性访问、赋值或任意脚本。

## G01 条件判断与短路

[分支演示](http://127.0.0.1:5173/#branch) 使用 data.scenario 选择案例。0 为阈值判断，1 为 x != 0 and 10 / x > 2，2 为 x == 0 or 10 / x > 2。交互从阈值切换到短路时将 x 置零，短路之间切换保留 x，返回阈值时取相等值。演示时锁定案例。进入短路后，划线表示未求值。paths 记录每条路径状态，skipped 记录跳过节点的源码偏移。旧版帧号不适用。

E01 与 G01 共享受限内核。可在表达式组件自行输入条件。先完整检查语法，再按需计算。支持 True、False、==、!=、数字大小比较、not、and、or。比较先于 not，not 先于 and，and 先于 or。and 和 or 返回决定结果的操作数，等值判断使用严格相等。连续比较请拆成两个比较式用 and 连接。未实现完整 Python 类型转换和任意分支脚本。

## H01 循环调试器

[打开循环调试器](http://127.0.0.1:5173/#loop)。原标签与输入继续可用，新增帧后旧帧号不适合直接复用。data.kind 决定循环类型，与外层 kind 的组件标签不同。

- data.kind=0（默认）。rows、cols 各 1–6，stop 为 0–6，skip 为 0 时 break，为 1 时 continue。stop 大于等于 cols 则不触发。外层更新 i 时保留上次 j，但不标记新的内层格子。点击格子定位输出或控制指令，被 break 阻断的格子不可选。
- data.kind=1。i 从 0 开始，条件 i < limit，输出后递增 increment。limit 为 0–20，increment 为 0–5，budget 为 1–20，均为整数。每轮先判断条件，仅在条件仍真且已用完次数时保护停止。上限按循环体执行次数计，不按展示帧计。保护停止不代表已证明死循环。
- 面板和内核使用相同快照。loop 与 whileLoop 返回每步行号、变量、输出、副本矩阵和状态 running、done 或 limited。矩阵与代码共享同一帧索引，暂不单独注册。使用工作区 @edu-kit/it/kernels 可直接获取轨迹。

```js
import { register2D } from '@edu-kit/it'
register2D()
const el = document.createElement('edu-loop')
el.input = {version:1,id:'counter',kind:'edu-loop',config:{mode:'demo'},
  data:{kind:1,limit:5,increment:0,budget:8}}
document.body.append(el)
el.play()
```

## Q01 时序与移载

[打开智能分拣](http://127.0.0.1:5173/#sorter)。新增 data.sensor（0.15–1 m，默认 0.25）和 data.latency（0–1 s，默认 0.1），均步进 0.05。delay 为闭合完成的绝对时刻。旧版 25 Hz 帧号乘二保持模拟时间。检测按钮向上取整至首个触发帧；其他按钮定位计划时刻，失败时不会强制抓取。默认点横移能看到箱体悬空，delay 改为 2.3 后漏抓，复位再将 sensor 调至 1 则信号过晚。

工作区 @edu-kit/it/sorting 导出 sortingCycle(speed,delay,time,sensor,latency)、beam、contact，无渲染依赖。说明与限制见[高保真规范](fidelity.md)。旧版 kernels.transport 仅用于初始回归。
