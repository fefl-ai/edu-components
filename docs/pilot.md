# EduKit 组件使用卡与本地验证记录

## EDGE02 信息科技按需接入

展示站可从 `#binary`、`#signal` 等地址直接进入实验台。单件按其子路径加载。数据联动分析会同时注册散点与记录表，数据清洗和关联分析会同时注册记录表。已有宿主继续调用 `register2D()` 可以一次注册全部 28 个 2D 标签。

以下四个子路径仅在本次工作区源码和本地打包产物中验证，尚未发布。信号数字化使用 `@cleverfengliang/it/signal` 的 `registerSignal`，表达式求值使用 `/expression` 的 `registerExpression`，条件分支使用 `/branch` 的 `registerBranch`，循环调试使用 `/loop` 的 `registerLoop`。注册可重复调用，不改变输入、快照、交互和演示接口。

```js
// 使用本地打包的 it 与 core，页面保留一个条件分支实验台
import { registerBranch } from "@cleverfengliang/it/branch"
registerBranch()
const panel = document.createElement("edu-branch")
panel.input = {
  version: 1, id: "branch-1", kind: "edu-branch",
  config: { mode: "interactive" },
  data: { x: 60, threshold: 60, scenario: 0 }
}
document.body.append(panel)
```

展示站给使用者复制的这四项示例暂时沿用已发布包的根入口。新版正式发布并核实包导出后，再把注册表中的 `preview` 路径和注册函数转为常规接入字段，更新兼容测试。参见[加载与验收](architecture.md#edge02-入口加载)。

“复制给 AI”包含详情页同一份 ESM 注册与输入示例。独立宿主从包导出的 `@cleverfengliang/<学科>/manifest.json` 读取清单，按 `components[].tag` 查 `schema`。化学在数组中按 `kind` 查 `controls`。候选组件额外标注仓库内的源码清单。校验错误通过组件的 `edu:error` 事件和错误卡定位。浏览器没有剪贴板权限时会自动切到 AI 选件提示词并选中全文，按 Ctrl+C 即可复制。

## ARCH02 展示站接入维护

[架构与门禁](architecture.md)列出新增组件流程、依赖边界、验证方式与预算。非化学组件在 [注册中心](../gallery/registry.json) 维护展示信息、注册函数、路径和学段。化学沿用实验表。探究导览使用组件名引用，门禁检查引用是否有效。

### ARCH01 展示站接入维护

[目录](../gallery/catalog.ts) 由注册中心派生，[接入配置](../gallery/integration.ts) 负责预览和代码示例。默认从对应学科的 `examples.json` 取 data，课堂专用数据写入 `classroomData`，化学实验沿用空对象。预览和复制示例共用当次生成的输入，重新进入详情时复制一份独立数据。

[加载器](../gallery/load-panel.ts) 负责 Vite 动态导入和浏览器注册。化学保留专用入口。运行 `node --experimental-strip-types --test tests/gallery.mjs` 可在无 DOM 环境检查目录、包导出路径、示例一致性和实例隔离。交互、演示与实际挂载仍由浏览器测试覆盖。

## LAB02 空间关系与运动转换

[选题、设计与实拍](lab02/README.md)包含三个工作区候选。启动本地展示站后，用下表入口直达，或在目录中搜索名称。每个组件均可从对应学科包的 `examples.json` 读取输入信封，使用 Three.js 0.180.0 和 WebGL2，缺少 WebGL2 时改为 SVG。

| 标签与入口 | 子路径与注册 | 参数与演示 |
| --- | --- | --- |
| `edu-math-section` · `#math-section` | `@cleverfengliang/math/section` · `registerMathSection()` | 棱长固定为 4 cm。`yaw` 0–360°，`pitch` 0–90°，`offset` −2 至 2 cm。默认正六边形，演示四帧依次为三、四、五、六边形。 |
| `edu-tech-crank` · `#tech-crank` | `@cleverfengliang/tech/crank` · `registerTechCrank()` | `crankRadiusM` 0.06–0.15 m，`rodLengthM` 0.24–0.6 m，`crankAngleDeg` 0–360°，`speedRpm` 10–120。界面将尺寸换算至 cm，演示每帧转过 5°，含两个端点共 73 帧。 |
| `edu-phy-field` · `#phy-field` | `@cleverfengliang/physics/field` · `registerPhysicsField()` | `currentA` 0–10 A，`direction` 取 `up` 或 `down`，`distanceM` 0.5–4 m，`angleDeg` 0–360°，`timeS` 0–4 s。演示每帧 0.05 s，共 81 帧。恢复演示时保留快照中的 `state.demoBase` 起始参数。 |

三者均提供交互、演示、重置、受控回写、课堂提示以及二维回退。组件目录优先展示这三张卡片。首次进入目录时才加载图鉴，既有的直接链接、按学科或学段筛选与复制示例仍可用。工作区候选暂未发布至 npm。

## LAB01 三项 3D 教具

三件均为工作区候选，浏览器使用 Three.js 0.180.0 与 WebGL2，缺少 WebGL2 时保留二维图与参数计算。可从对应包的 `examples.json` 读取完整信封。见[设计、实拍与验证条件](expansion/README.md)。

| 标签与入口 | 子路径与注册 | 输入与演示 |
| --- | --- | --- |
| `edu-math-cone` · `#math-cone` | `@cleverfengliang/math/cone` · `registerMathCone()` | `radius` 1–4 cm、`height` 2–8 cm、`progress` 0–100%。默认 3、4、0。四帧进度 0、30、65、100。 |
| `edu-tech-gears` · `#tech-gears` | `@cleverfengliang/tech/gears` · `registerTechGears()` | 三轮齿数均为 12–48 整数，默认 24、16、32。可关闭惰轮，调节 0–180 r/min 输入转速和 0–360° 主动轮角度。演示使用五个固定预设。 |
| `edu-phy-pendulum` · `#phy-pendulum` | `@cleverfengliang/physics/pendulum` · `registerPhysicsPendulum()` | `lengthM`、`massKg`、`amplitudeDeg`、`gravityMps2`、`timeS` 默认 1、0.5、20、9.8、0。演示以 0.05 s 步长覆盖 0–6 s，回写状态的时间与帧号必须一致。 |

## MOBILE01 移动端浏览

移动端可从本机 Vite 地址或部署站直接访问。320–430 像素竖屏下，顶栏只保留“目录 / 指南”和镜头工具；展品摘要位于顶部，学科导轨与展品坞固定在底部，课堂模式隐藏键盘快捷键提示。点击目录中的“导览”进入跨科问题路径；组件实验台保持纵向滚动，无需横向拖动页面。设计与验收见 [移动端适配](mobile.md)。

## STUDIO01 月相、圆柱展开与 3D 模型精修

### 月相观察台（`edu-sci-moon`）

工作区候选，入口 `#sci-moon`，子路径 `@cleverfengliang/science/moon` 与 `registerScienceMoon()`。`data.angleDeg` 为太阳—地球—月球相对角，取 0–360°；0°、90°、180°、270° 与 360° 分别对应新月、上弦、满月、下弦和下一次新月。演示模式使用 9 帧（0–8），每帧 45°，`state.frame * 45` 必须与 `angleDeg` 一致。

轨道视角支持斜视与俯视，并可与地球视角同时观察。圆轨道、太阳平行光、月球潮汐锁定、月龄 29.53059 天与亮面比例使用同一 `evaluateMoon()` 结果；上弦月为右半亮，下弦月为左半亮。WebGL2 不可用或纹理加载失败时保留 2D 月面与轨道示意图。模型忽略月球轨道倾角、椭圆率、月食与真实星历，暗面适当提亮用于辨认球体，不预报观测日期或天区。

### 圆柱展开与表面积（`edu-math-cylinder`）

工作区候选，入口 `#math-cylinder`，子路径 `@cleverfengliang/math/cylinder` 与 `registerMathCylinder()`。输入 `{ radius: 1–4 cm, height: 2–8 cm, progress: 0–100% }`；演示固定四步 `0 / 30 / 65 / 100%`，分别对应完整圆柱、翻出底面、拉开侧面和完全展平，状态帧必须与展开程度一致。

沿一条橙色母线剪开，两个底面先绕切线翻出，侧面再连续展平为矩形。所有帧共用 `2πr`、`2πrh` 与 `2πrh + 2πr²` 的周长、侧面积和表面积读数。`cylinderNet()`、`sidePoint()` 与 `capPoint()` 可在 `math/kernels` 中直接复核输入域、直母线、弧长、铰接连续性和面积守恒。WebGL 不可用时显示带标注的平面展开图，交互参数与计算结果保持有效。

### 四季、等高线与直流电路精修

- **四季成因** `edu-geo-seasons`：真实地轴模式固定 23.44° 轴向，由同一轨道角计算几何赤纬 `δ = asin(sin ε · cos φ)`，再用纬度、赤纬和时角计算太阳高度与昼长，不再使用独立正弦近似。3D 舞台使用离线地球贴图、程序化太阳材质、黄铜有刻度底座与晨昏线特写；直立地轴作 0° 对照并保持 2D 回退。
- **等高线剖面** `edu-geo-contour`：3D 沙盘从青绿到赭色按真实高程着色，地表边界与底座之间以实测高程封合；橙色 A–B 剖面幕可透视开关，剖线、端点和 2D 剖面共用 `evaluateContour()`。改变等高距只改变线密度，不改变同一地形、端点高程和坡度。
- **直流电路** `edu-phy-circuit`：3D 展示与首页展台复用 `circuitBench()`，区分闭合电路、串联和并联。电流粒子从电源正极沿外电路流向负极，仪表读数由 `evaluateCircuit()` 给出，每个负载的电流与功率由 `circuitLoads()` 单独计算；`r=0` 时明确为无有限最大功率点的理想闭合电路。演示模式分三步对比最大功率、增大外电阻与并联，并支持受控宿主按帧同步回写。2D 视图显示相同拓扑与输出功率曲线。

### 跨科探究导览

顶栏「探究导览」、目录抽屉和组件详情进入同一对话框，包含 7 条路径、23 个步骤。每条步骤给出可操作变量、应观察证据和直达实验台链接；详情页反查当前组件所属路径。进度保存在 `localStorage` 键 `edukit.inquiry.visited.v1`，只记录路径内组件，读取时拒绝未知或已失效值；存储不可用时退化为当前会话内记录。关闭导览保留当前详情页，375 像素宽度下页面与弹层均不得横向溢出。

## HF14 义务教育 C 批与地理包

数学新增积木三视图（`/blocks`，内嵌 3D，three 可选），新建初中地理包 `@cleverfengliang/geography` 交付等高线剖面（`/contour`）与经纬网（`/graticule`），科学新增食物网（`/foodweb`，纯 2D）。画廊增至 51 入口并新增地理学科筛选。见[C 批规格](specs/compulsory-c.md)、[桌面实拍](hf14/README.md)。

## HF13 义务教育 B 批与科学包

数学新增方格变换（`/transform`），物理新增浮力（`/buoyancy`），新建小学科学包 `@cleverfengliang/science` 并交付热传递（`/heat`）。三件均为纯 2D，统一使用包内 `examples.json` 作为画廊和 manifest 数据来源。化学 C01 按 HF12 标杆精修，C04/C05 合批降低绘制调用。见[分批计划](textbooks/compulsory.md)、[科学首件规格](specs/science-v1.md)、[桌面实拍](hf13/README.md)。

## HF12 义务教育扩展与七件化学教具

数学和物理各新增一件 2D 组件，统一使用包内 `examples.json` 作为画廊和 manifest 的数据来源。接入时在对应包的本地构建产物中使用 `/fraction` 或 `/lever` 子路径。分数条用等长整体，杠杆以水平状态比较力矩。化学 C02–C08 保留原标签与输入。见[选题依据与分批计划](textbooks/compulsory.md)、[桌面实拍](hf12/README.md)。

## HF11 三维教具精修

C01 的氨水液位按有效体积变化，酚酞液位固定，杯口与弯月面为示意。光具座以透镜为零位，指针对齐光源出光面、透镜和光屏，超出导轨的物距仍以面板为准。结构实验按旋转包络取景，前后斜撑分层，可切换侧斜视角检查节点。见[桌面与大屏对照](hf11/README.md)。

## HF03 去反光与交互合理性

三件标杆统一改为哑光摄影棚质感：环境反射强度降到 0.25–0.5，金属粗糙度提高，清漆层基本移除，旋转视角不再出现扫过大面积的高光。教学信号（光线、数据点、距离环、状态灯）保持原有亮度与配色。

透镜光具座的光屏是独立器材，不再随物距自动移动。交互模式默认光屏在 20 cm，拖动光源或改物距后屏上像会离焦成弥散光斑，学生拖动光屏（或点「一键找像」）让光斑收拢成清晰的倒立实像；面板给出光屏位置 v′、离焦量与清晰度。虚像与焦平面情形光屏仍在导轨上，但明确标注承接不到像。演示模式与未传 screenDistance 的旧宿主输入保持自动贴像平面。契约新增可选 screenDistance（9–35 cm）。

分拣机在抓取前显示分拣判定（信号就绪时刻、最晚下降时刻、物块位置与取件区），结果状态附带数值原因；改参数不再把时间轴跳回 0 秒。K 近邻展示完整票数、全部近邻距离与编号，演示文案按当前数据实时生成，切换模式保留交互进度。

三轮迭代的决策、根因与单件验收清单见 [3D 复盘与推广方案](retrospective-3d.md)，其余 3D 面推广队列见 [进度](progress.md) 阶段 K。

## HF01 精密教具

[第二轮实拍对照](hf02/README.md)记录透镜光具座、分拣机和 K 近邻实验板的材质、光照与刻度更新。

[实拍及操作说明](hf01/README.md)。首轮以关节臂分拣、K 近邻和跨学科的透镜成像为标杆。只使用本地免费工具和程序生成资产，维持离线使用。分拣按原运动学模型驱动，复位镜头不得重置帧。K 近邻在偏差样例与不同 K 值下必须同步更新三维视图。透镜遮挡仅改变通光与亮度，焦平面不显示有限实像。

首批固定为 A、E、G、H、Q。这里保留首批规格，后续组件见 [进度](progress.md)。预览是独立测试宿主，导航及主题开关不属于库。所有公开交互组件含未来原子件和 Hub 必须提供交互与演示两种模式。纯函数、资产、内部视图无单独模式。3D 仅在生活化器材或空间关系承载知识时提供（保留 5 件：光具座、分拣、电路、运动学、结构），判据与移除清单见 [3D 必要性评估](3d-necessity.md)；保留件提供漫游。

## 画廊课堂操作

当前 72 个画廊实验均接入课堂控制器。整站课堂逐步回归覆盖其中 70 项，散点图与记录表单独验证。进入课堂只暂停实验，选择“载入例题”后会替换当前数据并进入演示。空格控制播放，方向键单步，首次到关键步骤暂停提问。五个标杆可揭晓依据、跳至终局并回到问题，网络停在首次转发，波形停在首个波峰，其他默认示例停在第二步。表单和按钮保留原生键盘行为。退出课堂保留当前实验，离开详情页清理监听。例题为自拟演示，未核对教材原题。全屏依赖宿主授权。

## 模式契约

|mode|行为|验收|
|---|---|---|
|interactive 交互|默认。改参数从第 1 帧重算，支持步进和拖动定位|改值后图形、数值、执行状态一致|
|demo 演示|进入后等用户或宿主播放，锁定专业参数，可暂停、逐帧、拖动和重播。使用交互模式同一内核|相同参数和帧的领域结果完全一致，到末帧停止，无隐式循环|
|roam 漫游|Q 专用。暂停模拟，拖动环绕、右键平移、滚轮缩放，可复位视角|相机操作不写领域数据，退出后保留进度|

切模式自动暂停并保留参数与帧。无自主时间轴的基础件以后使用可回放的示例输入序列。切换接口 setMode(mode)，宿主传入 input.config.mode 初始化。受控模式以 state 为准，宿主收到 edu:intent 后回写。受控演示等待宿主确认进度后再安排下一步。帧编号从 0 开始，界面从 1 开始。重置回到默认参数或传入输入，视角有独立复位按钮。

## 调用卡

工作区源码需要 TypeScript 构建环境、Lit 3 和 Zod 4。安装 `@cleverfengliang/it@0.1.0`（或导入 `@cleverfengliang/it`）调用 `register2D()`。Q 额外安装 `three@0.180.0`，动态导入 `@cleverfengliang/it/sorter` 调用 `register3D()`，需要 WebGL2。注册后可直接插入对应标签。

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

Panel 共享模式、输入与进度控制。循环组件使用 LoopFrame 记录逐步状态。五个计算函数可独立测试。参数与播放控件共用原生滑块和按钮模板；单个样点和执行行按快照统一生成。Q 分离输送、传感、机械臂与移载判定，内部机构共享场景坐标和资源，尚未独立注册。波形观察器已可独立注册，尚未发布。

## 本地候选与发布前缺口

数学、物理、通用技术、化学、科学与地理包的已发布基线由各自契约、示例和 `manifest.json` 校验保护；信息科技包另有 `pnpm pack:it` 生成的本地 tarball 与 `pnpm test:host` 宿主验证，确认 2D 不引入 Three.js，以及显式安装 three 后可启动 3D。当前工作区的 `edu-sci-moon` 与 `edu-math-cylinder` 尚未发布，公开包仍使用上一版本；真机多触点、低端核显长时性能、真实设备参考与物理验证、持续集成中的硬件性能仍需按目标环境补测。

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

## O02 可复用刷选散点与记录表基础件

从 `@edu-kit/it/scatter` 与 `@edu-kit/it/record-table` 分别调用 `registerScatter()` 和 `registerRecordTable()`，也可由 `register2D()` 一次注册。两件共享 [分析内核](specs/o-linked-analysis.md) 的 `LinkedRecord` 数据结构与稳定记录 `id`：

- `edu-scatter`：支持线性/对数坐标映射、矩形拖拽刷选（`pointerId` 隔离、`Esc`/失焦/`pointercancel` 恢复起点、单次刷选仅提交一次事务）、键盘方向键/`Home`/`End` 步进定位与 `activeId` 高亮。
- `edu-record-table`：按稳定 `id` 渲染记录行，支持行点击与键盘上下/`Home`/`End` 选中，空记录集显示可读提示，双实例同页隔离不串扰。

## O03 联动可视分析台 (`edu-linked-analysis`)

在 [本地展示站](http://127.0.0.1:5173/#linked-analysis)（第 9 个独立入口）体验，或从 `@edu-kit/it/linked-analysis` 调用 `registerLinkedAnalysis()` / 通过 `register2D()` 注册。组合 `edu-scatter`、`edu-record-table` 与内部分类聚合柱，共用 `analyzeRecords` 内核。支持交互与 6 步演示模式、线性/对数尺度切换、分类多选、矩形刷选与双向定位；子件 `edu:intent` 由组合件拦截并统一对外发出，支持受控回写、重置、销毁重挂及旧计时器过期丢弃。当前为本地候选，暂不加入发布 Skill。

```js
import { registerLinkedAnalysis } from '@edu-kit/it/linked-analysis'
import { DEFAULT_LINKED_RECORDS } from '@edu-kit/it/kernels'
registerLinkedAnalysis()
const el = document.createElement('edu-linked-analysis')
el.input = { version: 1, id: 'o1', kind: 'edu-linked-analysis',
  config: { mode: 'interactive' }, data: { records: DEFAULT_LINKED_RECORDS } }
document.body.append(el)
```

## M01 确定性聚类实验台 (`edu-clustering`)

在 [本地展示站](http://127.0.0.1:5173/#clustering)（第 10 个独立入口）体验，或从 `@edu-kit/it/clustering` 调用 `registerClustering()` / 通过 `register2D()` 注册。复用 `analysis.ts` 的 `createAxisScale` 坐标缩放与 `edu-scatter` 的指针捕获/取消恢复模式，提供确定性 K-Means 聚类（等距平票取最小簇索引，空簇保留原位）、中心拖拽、样本簇标签编辑、单步迭代与回退栈。

**二次复用接口复查结论**：`edu-scatter` 专注「记录矩形刷选与稳定 ID 选择」契约，而聚类需要可拖拽的质心叠加层（`centers`）与归属连线，强行塞入 `edu-scatter` 会破坏其严格 `Input` 信封边界；因此抽离并复用纯坐标核 `createAxisScale`，保持 `edu-scatter` 接口不变。

## L01 关联规则探针 (`edu-association`)

在 [本地展示站](http://127.0.0.1:5173/#association)（第 11 个独立入口）体验，或从 `@edu-kit/it/association` 调用 `registerAssociation()` / 通过 `register2D()` 注册。复用 `edu-record-table` 展示筛选路径对应的原始记录，始终可见总分母、前件分母、2×2 共现矩阵与支持度/置信度/提升度，支持交互与 4 步演示模式。

## N01 分类边界实验台 (`edu-knn`)

在 [本地展示站](http://127.0.0.1:5173/#knn)（第 12 个独立入口）体验，或从 `@edu-kit/it/knn` 调用 `registerKnn()` / 通过 `register2D()` 注册。复用 `createAxisScale` 与指针捕获交互，支持拖动训练样本与待测点、切换样本标签、调节 `k=1..5`、一键制造样本偏见与可查平票规则（平票取最近邻），预测区与 `k` 近邻距离层同帧同步。

## K01 记录清洗与溯源台 (`edu-cleaning`)

在 [本地展示站](http://127.0.0.1:5173/#cleaning)（第 13 个独立入口）体验，或从 `@edu-kit/it/cleaning` 调用 `registerCleaning()` / 通过 `register2D()` 注册。复用 `edu-record-table` 展示清洗后记录与来源溯源，支持缺失填充、去重合并全部来源 ID、编号文本/数值类型切换（对照前导零丢失）与隐私脱敏导出。**表格二次复用复查结论**：`edu-record-table` 通过将汇总字段映射至 `label/category/x/y` 即可满足 `O`、`L`、`K` 需求，无需破坏现有严格契约。

## I01 数据流与采样偏差台 (`edu-stream-sampling`)

在 [本地展示站](http://127.0.0.1:5173/#stream-sampling)（第 14 个独立入口）体验，或从 `@edu-kit/it/stream` 调用 `registerStreamSampling()` / 通过 `register2D()` 注册。复用 `O` 的聚合柱视图展示各组保留分布，无积压结束时严格满足 `输入总数 = 保留数 + 丢弃数`，支持对比均匀采样与偏置采样的均值偏移。

## C01 路径搜索台 (`edu-pathfinding`)

在 [本地展示站](http://127.0.0.1:5173/#pathfinding)（第 15 个独立入口）体验，或从 `@edu-kit/it/pathfinding` 调用 `registerPathfinding()` / 通过 `register2D()` 注册。沉淀可复用的 [graph-view.ts](../packages/it/src/graph-view.ts) 节点-边图画布候选视图，支持非负权校验（禁止负权）、边权编辑与断路切换、松弛步骤回放与最短路径回溯。

## F01 顺序执行台 (`edu-sequence`)

在 [本地展示站](http://127.0.0.1:5173/#sequence)（第 16 个独立入口）体验，或从 `@edu-kit/it/sequence` 调用 `registerSequence()` / 通过 `register2D()` 注册。支持逐行消费输入流、对比字符串拼接与 `int()` 数值相加及逐步回退（回退恢复输入队列且输出不重复）。

## D01 流程图执行器 (`edu-flowchart`)

在 [本地展示站](http://127.0.0.1:5173/#flowchart)（第 17 个独立入口）体验，或从 `@edu-kit/it/flowchart` 调用 `registerFlowchart()` / 通过 `register2D()` 注册。复用 `C01` 的 `graph-view.ts` 与 `E` 的受限求值器 `evaluateExpression`，支持缺失判断出口定位具体节点、单步回退及循环步数上限保护停止。

## B01 媒体编码检查器 (`edu-encoding`)

在 [本地展示站](http://127.0.0.1:5173/#encoding)（第 18 个独立入口）体验，或从 `@edu-kit/it/encoding` 调用 `registerEncoding()` / 通过 `register2D()` 注册。沉淀 [bit-grid.ts](../packages/it/src/bit-grid.ts) 位格/字节视图，分离 UTF-8 字符适配器与像素位图适配器，支持 1-bit 黑白点阵与 24-bit 彩色位图检查及多字节截断报错。

## R01 二进制与校验码实验台 (`edu-binary`)

在 [本地展示站](http://127.0.0.1:5173/#binary)（第 19 个独立入口）体验，或从 `@edu-kit/it/binary` 调用 `registerBinary()` / 通过 `register2D()` 注册。复用 `B01` 的 `bit-grid.ts` 视图，支持 8421 位权开关、十/二/十六进制同步、偶校验 1 位翻转报错与 2 位翻转漏检反例演示。

## S01 排序与查找步进器 (`edu-sort-search`)

在 [本地展示站](http://127.0.0.1:5173/#sort-search)（第 20 个独立入口）体验，或从 `@edu-kit/it/sort-search` 调用 `registerSortSearch()` / 通过 `register2D()` 注册。沉淀 [slot-strip.ts](../packages/it/src/slot-strip.ts) 元素槽位与游标视图，支持冒泡/选择/插入排序与顺序/二分查找对比，实时统计比较与交换次数。

## T01 线性结构与二叉树操作台 (`edu-structures`)

在 [本地展示站](http://127.0.0.1:5173/#structures)（第 21 个独立入口）体验，或从 `@edu-kit/it/structures` 调用 `registerStructures()` / 通过 `register2D()` 注册。复用 `S01` 的 `slot-strip.ts` 槽位视图，支持栈/队列边界保护、链表指针先改前驱断链反例与二叉树前/中/后/层序遍历。

## U01 网络分包与路由转发台 (`edu-network`)

在 [本地展示站](http://127.0.0.1:5173/#network)（第 22 个独立入口）体验，或从 `@edu-kit/it/network` 调用 `registerNetwork()` / 通过 `register2D()` 注册。复用 `C01` 的 `graph-view.ts` 视图，覆盖 DNS 分级解析、子网掩码同网段判断、MTU 分包、多跳路由转发与 TTL 归零/断链丢包。

## V01 过程与控制闭环仿真台 (`edu-control-loop`)

在 [本地展示站](http://127.0.0.1:5173/#control-loop)（第 23 个独立入口）体验，或从 `@edu-kit/it/control-loop` 调用 `registerControlLoop()` / 通过 `register2D()` 注册。对比开环定时控制与闭环反馈控制，可开关滞回区间观察临界抖动与切换次数变化。

## W01 密码与数字安全实验台 (`edu-security`)

在 [本地展示站](http://127.0.0.1:5173/#security)（第 24 个独立入口）体验，或从 `@edu-kit/it/security` 调用 `registerSecurity()` / 通过 `register2D()` 注册。覆盖密码强度熵估算、凯撒替代、非对称公私钥分离及中间人篡改摘要雪崩验签失败。

## P01 领域问答与规则推理 (`edu-qa-rules`)

在 [本地展示站](http://127.0.0.1:5173/#qa-rules)（第 25 个独立入口）体验，或从 `@edu-kit/it/qa-rules` 调用 `registerQaRules()` / 通过 `register2D()` 注册。展示规则命中证据、反例失效拒答与超范围拒答，并显式标明规则模拟。

## X01 逻辑门与指令执行台 (`edu-logic-cpu`)

在 [本地展示站](http://127.0.0.1:5173/#logic-cpu)（第 26 个独立入口）体验，或从 `@edu-kit/it/logic-cpu` 调用 `registerLogicCpu()` / 通过 `register2D()` 注册。支持与/或/非/异或门真值表、半加器进位（`1+1 → S=0, C=1`）及取指-译码-执行周期步进回退。

## CH01 化学本地原型

新增八个独立 Web Components，参见[目标图、浏览器实拍与教学边界](chemistry-plan.md)。主目录、学段筛选、沙盘、课堂例题均支持化学。展示页已增至 42 件，原美术馆独立展厅保持不变。宿主通过 registerChemistry 注册组件，使用 input 传递配置，snapshot() 读取当前值。传入 state 时只发出 edu:intent，由宿主回填。每个内核的参数、步长与默认值见 packages/chemistry/manifest.json。

## CH02 条件对照与关键器材精修

八个化学实验均支持保留参数、同进度重算、恢复原设置。参见[观察步骤与对照截图](chemistry-plan.md)。天平示数和逸出质量、集气瓶与导管路径、滤液与旁路流量分别增加针对性反例。点击条件后模型按当前进度重算，不模拟反应中途改变条件的历史过程。

## CH03 器材定向拖动

[化学三项器材操作](chemistry-plan.md)支持方向提示、烧瓶在盘与离盘切换、导管深度调整、玻璃棒和杯口靠合。tests/chem-drag.mjs 使用浏览器鼠标拖动校验进度保持、参数变化和反向恢复。视角与模型状态分开管理。

## HF15 递归调用追踪 (`edu-recursion`)

已随 `@cleverfengliang/it@0.3.0` 发布，入口 `#recursion`，子路径 `@cleverfengliang/it/recursion` 与 `registerRecursion()`。输入 `{ algorithm: "factorial" | "fibonacci", n: 0–7 }`，递归树、调用栈、受限伪代码与返回轨迹同步。反例为 `0! = 1`、`fib(4) = 3` 但调用 9 次；不执行任意用户代码。

## HF15 机械波与叠加 (`edu-phy-wave`)

已随 `@cleverfengliang/physics@0.3.0` 发布，入口 `#phy-wave`，子路径 `@cleverfengliang/physics/wave` 与 `registerPhysicsWave()`。纯 2D 空间波形与观察点振动图联动，可调振幅、波长、频率、时间、相位差与双波叠加。固定观察点 x=1 m，反例为质点不随波迁移、同相振幅加倍、反相相消。

## HF15 斜面摩擦与临界角 (`edu-phy-forces`)

已随 `@cleverfengliang/physics@0.3.0` 发布，入口 `#phy-forces`，子路径 `@cleverfengliang/physics/forces` 与 `registerPhysicsForces()`。3D/2D 展示斜面、物块和力矢量。静止时摩擦按下滑分量取值，超过 `atan(μs)` 后使用 `μkN`；要求 `μk ≤ μs`，g=9.8 N/kg，不模拟其他外力或非准静态初始条件。

## HF15 昼夜长短与季节变化 (`edu-geo-seasons`)

已随 `@cleverfengliang/geography@0.3.0` 发布，入口 `#geo-seasons`，子路径 `@cleverfengliang/geography/seasons` 与 `registerGeographySeasons()`。3D/2D 联动均匀公转、固定方向地轴、受光、太阳高度与昼长。真实地轴与直立对照证明季节来自倾斜和公转位置。太阳赤纬由轨道角与 23.44° 地轴倾角按 `δ = asin(sin ε · cos φ)` 计算，2D 面板与 3D 地轴方向使用同一轨道角；该 365 日均匀公转模型不替代星历表。

## SPACE01 星舟一号
首页通用技术展位以暖白、深灰与青绿色呈现正面朝向用户的悬浮 T 字形空间站与停靠飞船组合体，不使用承托架。组合体位于原小孔成像器材所在的中央位置，是通用技术默认展品，缩放为 `0.44` 后约占画面宽度四分之一，并以约 6.6 秒周期缓慢上下悬浮（暂停动态或减少动态效果时静止）；原光学实验台移至右侧，保留演示与聚焦能力。空间站与载人飞船分别具备三组舱段和九组可选部件，点选停靠飞船可切入飞船视图。首页使用合并静态网格，悬浮复用教室帧循环，没有新增常驻动画循环；停靠飞船通过网格拾取切换。

教室陈设同步升级：智慧大屏两侧与右侧墙面布置“感动中国人物”画像卡（张桂梅、袁隆平、屠呦呦、钟南山、黄文秀，含姓名与一句话简介），左侧墙原有空白窗格替换为“天宫空间站 / 嫦娥探月 / 天问一号”三幅航天科普海报，右侧层架改为火箭、机器人、月球车、陀螺、书籍、地球仪、奖杯与盆栽等小摆件，角落绿植改为锥形花盆与多层叶片。原小孔成像展台缩放至 `0.62`，碰撞范围与聚焦机位同步调整。静态陈设合并渲染，最终构建每帧绘制调用 `533`，低于改动前的 `567`。

点击聚焦后进入 `#spacecraft` 的独立教学示例 `<edu-spacecraft>`，提供整船、三舱段和九组部件观察。拖动旋转、右键平移、滚轮缩放；滑杆控制一级间距，二级拆解隔离所选舱段，聚合可中断并反向。课堂演示每项约 15 秒，语音依赖系统中文语音服务，始终提供字幕。可用部件档案和知识面板查看对应讲解。模型采用示意结构，非工程装配、实物比例或分离时序模拟。专项回归在构建后执行 `EDU_BROWSER_CHANNEL=chromium node tests/spacecraft.mjs`。
