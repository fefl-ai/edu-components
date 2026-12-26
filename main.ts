/// <reference types="vite/client" />
import { experiments } from "./packages/chemistry/src/kernels";
import itExamples from "./packages/it/examples.json";
import mathExamples from "./packages/math/examples.json";
import techExamples from "./packages/tech/examples.json";
import physicsExamples from "./packages/physics/examples.json";
import scienceExamples from "./packages/science/examples.json";
import geographyExamples from "./packages/geography/examples.json";
import {
  DEFAULT_LINKED_RECORDS,
  DEFAULT_CLUSTER_POINTS,
  DEFAULT_CLUSTER_CENTERS,
  DEFAULT_BASKET_RECORDS,
  DEFAULT_KNN_SAMPLES,
  DEFAULT_KNN_QUERY,
  DEFAULT_CLEAN_RECORDS,
  DEFAULT_STREAM_EVENTS,
  DEFAULT_PATH_NODES,
  DEFAULT_PATH_EDGES,
  DEFAULT_SORT_ARRAY,
} from "./packages/it/src/kernels";
import { art } from "./art";
import { bindLesson } from "./lesson";
import {
  INQUIRY_GUIDES,
  INQUIRY_GRADE_NAMES,
  INQUIRY_SUBJECT_NAMES,
  guidesForComponent,
  inquiryGuide,
  isTrackedInquiryComponent,
  normalizeVisited,
  parseVisited,
  progressFor,
  serializeVisited,
  type InquiryGuide,
} from "./inquiry-guides";
// Keep unrelated Lit panels and their renderers off the museum's startup path.
const subjects = {
  it: async () => (await import("./packages/it/src/index")).register2D(),
  math: async () => (await import("./packages/math/src/index")).registerMath(),
  tech: async () => (await import("./packages/tech/src/index")).registerTech(),
  physics: async () => (await import("./packages/physics/src/index")).registerPhysics(),
  science: async () => (await import("./packages/science/src/index")).registerScience(),
  geography: async () => (await import("./packages/geography/src/index")).registerGeography(),
  chemistry: async () => (await import("./packages/chemistry/src/index")).registerChemistry(),
};
const individualPanels: Partial<Record<string, () => Promise<void>>> = {
  sorter: async () => (await import("./packages/it/src/sorter")).register3D(),
  "math-cone": async () => (await import("./packages/math/src/cone-panel")).registerMathCone(),
  "tech-gears": async () => (await import("./packages/tech/src/gears-panel")).registerTechGears(),
  "phy-pendulum": async () => (await import("./packages/physics/src/pendulum-panel")).registerPhysicsPendulum(),
};

const componentExamples: Partial<Record<string, {
  path: string;
  register: string;
  example: {data: object};
}>> = {
  "geo-climate": { path: "/climate", register: "registerGeographyClimate", example: geographyExamples["edu-geo-climate"] },
  "geo-contour": { path: "/contour", register: "registerGeographyContour", example: geographyExamples["edu-geo-contour"] },
  "geo-graticule": { path: "/graticule", register: "registerGeographyGraticule", example: geographyExamples["edu-geo-graticule"] },
  "geo-plate": { path: "/plate", register: "registerGeographyPlate", example: geographyExamples["edu-geo-plate"] },
  "geo-seasons": { path: "/seasons", register: "registerGeographySeasons", example: geographyExamples["edu-geo-seasons"] },
  "geo-wind": { path: "/wind", register: "registerGeographyWind", example: geographyExamples["edu-geo-wind"] },
  "math-blocks": { path: "/blocks", register: "registerMathBlocks", example: mathExamples["edu-math-blocks"] },
  "math-cone": { path: "/cone", register: "registerMathCone", example: mathExamples["edu-math-cone"] },
  "math-cylinder": { path: "/cylinder", register: "registerMathCylinder", example: mathExamples["edu-math-cylinder"] },
  "math-fraction": { path: "/fraction", register: "registerMathFraction", example: mathExamples["edu-math-fraction"] },
  "math-transform": { path: "/transform", register: "registerMathTransform", example: mathExamples["edu-math-transform"] },
  "phy-buoyancy": { path: "/buoyancy", register: "registerPhysicsBuoyancy", example: physicsExamples["edu-phy-buoyancy"] },
  "phy-forces": { path: "/forces", register: "registerPhysicsForces", example: physicsExamples["edu-phy-forces"] },
  "phy-lever": { path: "/lever", register: "registerPhysicsLever", example: physicsExamples["edu-phy-lever"] },
  "phy-pendulum": { path: "/pendulum", register: "registerPhysicsPendulum", example: physicsExamples["edu-phy-pendulum"] },
  "phy-wave": { path: "/wave", register: "registerPhysicsWave", example: physicsExamples["edu-phy-wave"] },
  "recursion": { path: "/recursion", register: "registerRecursion", example: itExamples["edu-recursion"] },
  "sci-circuit": { path: "/circuit", register: "registerScienceCircuit", example: scienceExamples["edu-sci-circuit"] },
  "sci-foodweb": { path: "/foodweb", register: "registerScienceFoodweb", example: scienceExamples["edu-sci-foodweb"] },
  "sci-heat": { path: "/heat", register: "registerScienceHeat", example: scienceExamples["edu-sci-heat"] },
  "sci-moon": { path: "/moon", register: "registerScienceMoon", example: scienceExamples["edu-sci-moon"] },
  "sci-shadow": { path: "/shadow", register: "registerScienceShadow", example: scienceExamples["edu-sci-shadow"] },
  "tech-control": { path: "/control", register: "registerTechControl", example: techExamples["edu-tech-control"] },
  "tech-gears": { path: "/gears", register: "registerTechGears", example: techExamples["edu-tech-gears"] },
  "tech-system": { path: "/system", register: "registerTechSystem", example: techExamples["edu-tech-system"] },
};

const entries = [
  [
    "signal",
    "信号数字化",
    "对照采样点、量化阶梯和重建曲线。",
    "把采样率设为 8 Hz，再把信号从 2 Hz 调到 10 Hz，比较两组码字。",
    "#eae7ff",
    "#6550d9",
  ],
  [
    "sorter",
    "智能分拣",
    "调节输送带速度，观察夹爪能否抓住物体。",
    "点「横移」查看成功夹持，再把夹取时刻改为 2.3 秒对比漏抓。漫游时可拖动旋转、滚轮缩放。",
    "#dcf4f1",
    "#087b79",
  ],
  [
    "expression",
    "表达式求值",
    "编辑算式，沿表达式树追踪求值顺序。",
    "试试给 a + b 加括号，比较 14 和 20 的由来。点击树中节点可跳到对应步骤。",
    "#ffeddb",
    "#b85c22",
  ],
  [
    "branch",
    "条件分支",
    "沿着判断路径，找出实际执行的分支。",
    "试试 and 和 or 短路。输入为 0 时，为什么 10 / x 不会报错？",
    "#e4efff",
    "#366ac1",
  ],
  [
    "loop",
    "循环调试器",
    "追踪嵌套循环与 while 的每一步。",
    "点击格子跳到对应迭代。切换到 while，把步长调为 0，看看循环为什么停不下来。",
    "#ffe6ed",
    "#b6456f",
  ],
  [
    "linked-analysis",
    "联动可视分析台",
    "联动散点刷选、尺度切换、聚合柱与记录表。",
    "在散点图拖拽矩形刷选，切换「对数」展开长尾分布，点击表格行或散点双向定位。",
    "#e6f7f1",
    "#0f7b6c",
  ],
  [
    "clustering",
    "确定性聚类实验台",
    "拖动聚类中心与样本标签，观察质心重算与空簇处理。",
    "点击「执行一步」观察中心移动；拖动中心或改样本簇标签后可点击「回退」恢复。",
    "#fff1e6",
    "#c2560a",
  ],
  [
    "association",
    "关联规则探针",
    "追踪支持度、置信度分母与共现筛选路径。",
    "比较「甲 → 乙」与「乙 → 甲」的置信度分母差异，点击路径按钮回查对应原始记录。",
    "#f2ecff",
    "#673ab7",
  ],
  [
    "knn",
    "分类边界实验台",
    "调节近邻数 k、移动样本与制造样本偏见，观察边界翻转。",
    "在 k=3 与 k=2 之间切换观察平票规则，再点「制造样本偏见」看同一点预测如何翻转。",
    "#e7f5ff",
    "#1864ab",
  ],
  [
    "cleaning",
    "记录清洗与溯源台",
    "缺失填充、去重溯源、字段类型切换与隐私脱敏。",
    "对比编号「文本」与「数值」前导零变化，开启去重与脱敏后查看来源 ID 与导出内容。",
    "#f3f0ff",
    "#5f3dc4",
  ],
  [
    "stream-sampling",
    "数据流与采样偏差台",
    "调节流入速率与处理窗口，对比均匀与偏置采样分布。",
    "在速率大于窗口时切换「偏置采样」，观察保留数 + 丢弃数与采样均值偏移。",
    "#e3fafc",
    "#0c8599",
  ],
  [
    "pathfinding",
    "路径搜索台",
    "编辑边权与断路，单步回溯非负权最短路径。",
    "比较直达 9 与经停 B (3+4=7) 的总代价；尝试将关键边设为断路观察不可达状态。",
    "#edf2ff",
    "#3b5bdb",
  ],
  [
    "sequence",
    "顺序执行台",
    "追踪输入消费、字符串拼接与数值相加，支持逐步回退。",
    "先直接步进观察 \"12\" + \"3\" = \"123\"，再启用 int() 对比 15；回退一步输入与输出同步恢复。",
    "#fff4e6",
    "#d9480f",
  ],
  [
    "flowchart",
    "流程图执行器",
    "校验判断出口、追踪循环变量并在达到上限时保护停止。",
    "点击「模拟缺少否出口」观察节点定位；步进观察 1+2+3 累加，或调低步数上限触发保护停止。",
    "#e6fcf5",
    "#087f5b",
  ],
  [
    "encoding",
    "媒体编码检查器",
    "分别检查 UTF-8 多字节序列、黑白点阵与彩色位图字节布局。",
    "输入「中」观察 3 字节与单字节解码报错；切到像素适配器比较 1-bit 与 24-bit 字节数。",
    "#fff0f6",
    "#a61e4d",
  ],
  [
    "binary",
    "二进制与校验码实验台",
    "8421 位权开关同步十/二/十六进制，验证奇偶校验检错与漏检反例。",
    "点按位权开关观察进制同步；先模拟翻转 1 位报错，再对比同时翻转 2 位的漏检反例。",
    "#f8f0fc",
    "#862e9c",
  ],
  [
    "sort-search",
    "排序与查找步进器",
    "对比冒泡/选择/插入排序与顺序/二分查找的比较和交换次数。",
    "切到有序数组对比插入与选择排序比较次数；切到二分查找观察最多 4 次比较定位。",
    "#e7f5ff",
    "#1971c2",
  ],
  [
    "structures",
    "线性结构与二叉树操作台",
    "演练栈、队列、链表指针重连与二叉树四种遍历序列。",
    "试试连续出栈触发栈空保护；切到链表反例观察先改前驱导致的断链丢节点。",
    "#fff9db",
    "#e67700",
  ],
  [
    "network",
    "网络分包与路由转发台",
    "演练 DNS 分级解析、子网判断、MTU 分包与 TTL 丢包。",
    "将 TTL 设为 1 或断开中间链路 NE2，观察分片在对应跳丢弃与超时提示。",
    "#e7f5ff",
    "#1864ab",
  ],
  [
    "control-loop",
    "过程与控制闭环仿真台",
    "对比开环定时与闭环反馈控制，观察阈值抖动与滞回防抖。",
    "在闭环模式下开关「滞回防抖」，对比执行器切换次数与温度稳定曲线。",
    "#ebfbee",
    "#2b8a3e",
  ],
  [
    "security",
    "密码与数字安全实验台",
    "体验密码强度、凯撒/非对称密钥分离及摘要雪崩防篡改。",
    "点「模拟中间人篡改」观察摘要雪崩变化与验签失败。",
    "#fff5f5",
    "#c92a2a",
  ],
  [
    "qa-rules",
    "领域问答与规则推理",
    "追踪知识规则匹配、反例失效条件与越界拒答。",
    "点击「注入反例」或「测试超范围问句」，观察规则模拟如何拒答。",
    "#f3f0ff",
    "#6741d9",
  ],
  [
    "logic-cpu",
    "逻辑门与指令执行台",
    "演练与/或/非/异或门、半加器进位与取指-译码-执行周期。",
    "半加器输入 A=1、B=1 观察和 0 进位 1；切到指令周期步进观察 PC/IR/R1 变化。",
    "#e6fcf5",
    "#099268",
  ],
  [
    "recursion",
    "递归调用追踪",
    "联动递归树、调用栈与返回轨迹，分清基例和子调用。",
    "切换阶乘与斐波那契，单步观察父调用如何等待并接收返回值。",
    "#e7f0ff",
    "#3b5bdb",
  ],
  [
    "waveform",
    "波形观察器",
    "拖动游标查看采样时刻和幅值。",
    "在波形上拖动，或按方向键逐点测量。按 Esc 可取消拖动。",
    "#e0f4f9",
    "#047d98",
  ],
  [
    "scatter",
    "刷选散点基础件",
    "拖拽矩形框选散点，支持键盘步进与稳定记录定位。",
    "在散点图上拖拽框选多个点，或使用方向键移动高亮记录。",
    "#e6f7f1",
    "#0f7b6c",
  ],
  [
    "record-table",
    "记录表基础件",
    "按稳定记录 ID 行选与高密度字段浏览，支持双向定位。",
    "点击表格行高亮当前记录，可与散点或清洗面板联动。",
    "#f3f0ff",
    "#5f3dc4",
  ],
  [
    "parameter",
    "参数控制器",
    "用滑块调节数值，演示等距步进。",
    "拖动增益，或用键盘方向键按 0.1 步进。演示模式会逐档播放。",
    "#efe7fc",
    "#8451bc",
  ],
  [
    "playback",
    "播放控制器",
    "逐帧定位、暂停、回放和重置。",
    "播放 12 帧序列，拖动进度条定位，试试从末帧重播。",
    "#e4edff",
    "#4462ca",
  ],
  [
    "math-fraction",
    "分数条与等值分数",
    "在相同长度的整体上，比较分数大小和分数单位。",
    "先比较二分之一和四分之一，再把其中一条改成四分之二，看两条的终点。",
    "#e0f6f3",
    "#087b72",
  ],
  [
    "math-sampling",
    "大数定律与抽样偏差",
    "对比均匀抽样收敛与偏置抽样反例。",
    "观察前 5 次小样本波动，再切换「偏置抽样反例」看均值为何系统性偏高。",
    "#e6f7f1",
    "#0f7b6c",
  ],
  [
    "math-simpson",
    "辛普森悖论",
    "两组均胜出却在合并后发生方向反转。",
    "用医院轻症/重症两组治疗案例，直观看到分组都赢、合并却反超的权重陷阱。",
    "#fff1e6",
    "#c2560a",
  ],
  [
    "math-function",
    "函数变换与切线极值",
    "调节参数与切点，联动计算导数与极值。",
    "观察二次函数驻点 x₀=1 处斜率为 0，再切换正弦函数对比振幅与周期。",
    "#edf2ff",
    "#3b5bdb",
  ],
  [
    "tech-structure",
    "结构受力与稳定性",
    "对比四边形剪切变形、三角形桁架与倾倒角。",
    "切换三角形桁架消除剪切变形，再加宽支撑面观察重心垂线回归稳定。",
    "#e3fafc",
    "#0c8599",
  ],
  [
    "tech-workflow",
    "流程优化与关键路径",
    "计算关键路径、总工期与非关键工序时差。",
    "尝试缩短非关键工序 T3，观察总工期为何仍为 19 分钟。",
    "#f3f0ff",
    "#5f3dc4",
  ],
  [
    "phy-kinematics",
    "运动图像与匀变速联动",
    "x-t 与 v-t 图像联动，直击折返点加速度反例。",
    "观察 t=4s 速度为 0 时加速度仍为 -2 m/s²，再到 t=8s 对比位移与路程。",
    "#e7f5ff",
    "#1864ab",
  ],
  [
    "phy-circuit",
    "闭合电路与最大功率",
    "串/并联与闭合电路内阻分压、R=r 最大输出功率。",
    "对比 R1=4Ω 与 R1=20Ω 的输出功率，验证外电阻越大功率未必越大。",
    "#fff1e6",
    "#c2560a",
  ],
  [
    "phy-lever",
    "杠杆平衡与力臂",
    "移动挂点、改变力的大小，观察两侧力矩与平衡条件。",
    "先让两边的力相同，再移动一个挂点。能否用更小的力恢复平衡？",
    "#e5edff",
    "#3456b8",
  ],
  [
    "phy-optics",
    "透镜成像与半透遮挡",
    "薄凸透镜光路联动，击穿半透遮挡成半像错觉。",
    "开启「遮挡下半个透镜」观察像依然完整但亮度减半，再试 u=f 不成像。",
    "#e6fcf5",
    "#099268",
  ],
  [
    "math-transform",
    "方格变换与对应顶点",
    "选择旋转中心与平移向量，追踪对应顶点，验证面积不变。",
    "先绕 (6,5) 逆时针旋转 90°，再把中心换成 (5,5) 比较像顶点。面积始终不变。",
    "#e6fcf5",
    "#099268",
  ],
  [
    "phy-buoyancy",
    "浮力与阿基米德原理",
    "改变浸入深度与液体密度，同标尺对比重力与浮力。",
    "把物体完全浸没后继续下放，浮力条不再增长。再换成盐水看浮力如何变化。",
    "#e7f5ff",
    "#1864ab",
  ],
  [
    "sci-heat",
    "热传递与热平衡",
    "对比不同材料在同一热水中的升温曲线与最终温度。",
    "先预测谁升温快、谁最终温度高，再播放到 30 分钟看三块是否同温。",
    "#fff4e6",
    "#d9480f",
  ],
  [
    "math-cylinder",
    "圆柱展开与表面积",
    "沿母线剪开展平侧面，找出矩形的长和宽。",
    "先翻出两个底面，再拉开橙色切口。改变半径，比较圆周长和侧面展开后的长度。",
    "#112a3c",
    "#47e4d2",
  ],
  [
    "math-cone",
    "圆锥展开与扇形",
    "展开圆锥，比较母线、扇形弧长和底面周长。",
    "固定底面半径，调高圆锥。展开后，扇形的弧长和圆心角分别怎样变化？",
    "#0e2831",
    "#50e1ce",
  ],
  [
    "tech-gears",
    "齿轮传动与转速比",
    "数齿、转动主动轮，比较加装惰轮前后的转向和转速。",
    "把主动轮设为 24 齿，从动轮设为 32 齿。加装惰轮后，哪个轮子的转向发生了改变？",
    "#192334",
    "#81d7ff",
  ],
  [
    "phy-pendulum",
    "单摆周期与能量",
    "改变摆长、质量和振幅，观察单摆的周期与能量转换。",
    "先把摆球质量加倍，再单独改变摆长。比较两次实验的周期和总机械能。",
    "#11223b",
    "#8fd3ff",
  ],
  [
    "math-blocks",
    "积木三视图",
    "搭积木并切换正/侧/俯视图，理解相同正视图的不同搭法。",
    "移走一个被遮挡的后排方块，正视图不变但俯视图改变。",
    "#e6fcf5",
    "#099268",
  ],
  [
    "geo-contour",
    "等高线与地形剖面",
    "切换等高距并沿选线切出剖面，真实坡度保持不变。",
    "把等高距从 100 m 改成 200 m，剖面两端高程与坡度不变。",
    "#e8f4ee",
    "#1f7a4d",
  ],
  [
    "geo-graticule",
    "经纬网定位",
    "在球面定位并读取东西经、南北纬与最小经度差。",
    "标记 179°E、对照 179°W，最小经度差是 2° 而不是 358°。",
    "#e7f0ff",
    "#3b5bdb",
  ],
  [
    "geo-seasons",
    "昼夜长短与季节成因",
    "联动太阳赤纬、地轴方向、太阳高度与南北半球昼长。",
    "对比夏至日南北纬 40°，再切换直立地轴验证季节差消失。",
    "#e8f4ee",
    "#1f7a4d",
  ],
  [
    "phy-wave",
    "机械波与叠加",
    "联动空间波形、观察点振动图与相位叠加。",
    "拖动时间看质点不随波迁移，再切换 180° 相位差观察相消。",
    "#e7f0ff",
    "#3b5bdb",
  ],
  [
    "phy-forces",
    "斜面与摩擦临界",
    "分解重力，比较静摩擦需求与最大静摩擦。",
    "把倾角调到临界角两侧，观察摩擦从按需取值切换为 μkN。",
    "#fff1e6",
    "#c2560a",
  ],
  [
    "sci-foodweb",
    "食物网与能量流向",
    "确认捕食关系连线，追踪多条能量路径与替代食物来源。",
    "移除一条路径后捕食者仍有其他食物来源；移除生产者则路径中断。",
    "#fff4e6",
    "#d9480f",
  ],
  [
    "sci-circuit",
    "简单电路与导体检测",
    "切换串联、并联与短接，接入导体或绝缘体观察灯泡亮暗。",
    "接入橡皮观察断路熄灭，切到并联断开支路2验证互不影响，再试短接告警。",
    "#fff4e6",
    "#d9480f",
  ],
  [
    "sci-moon",
    "月相观察台",
    "从太空和地球同时看月相，比较上弦月与下弦月。",
    "沿轨道拖动月球，找出两次亮面各占一半的位置。它们的亮面朝向有什么区别？",
    "#09182b",
    "#60dded",
  ],
  [
    "sci-shadow",
    "太阳高度与影长变化",
    "改变光源高度角与方位，实时观测地面影长与影向。",
    "将高度角调至 80° 对比 25° 影长，观察正午影子最短且朝向始终与光源相反。",
    "#fff4e6",
    "#d9480f",
  ],
  [
    "tech-system",
    "系统分析与子系统协调",
    "调节供水增益、串联阀门与冗余泵，验证系统整体性与局部过载反例。",
    "把前端供水拉到 120% 触发下游过载，观察整体评分反而下降。",
    "#f3f0ff",
    "#5f3dc4",
  ],
  [
    "tech-control",
    "控制系统干扰与反馈",
    "对比开环、闭环负反馈与正反馈在外部干扰下的稳态偏差。",
    "在 +20 干扰下切换开环与闭环负反馈，再试正反馈观察失控发散。",
    "#f3f0ff",
    "#5f3dc4",
  ],
  [
    "geo-climate",
    "气温曲线与降水柱状图",
    "依据 1/7 月气温判读南北半球，按以温定带、以水定型识别气候。",
    "对比南半球与北半球地中海气候，验证 7 月低温多雨的反例。",
    "#e8f4ee",
    "#1f7a4d",
  ],
  [
    "geo-wind",
    "海陆热力季风与地形雨",
    "比较冬夏海陆气压差、地转偏向力与迎风坡/背风坡降水差异。",
    "切换冬夏季观察风向反转，并对比山脉迎风坡与背风坡雨影区降水量。",
    "#e8f4ee",
    "#1f7a4d",
  ],
  [
    "geo-plate",
    "板块运动与地震火山带",
    "对照挤压造山、张裂成海与板块内部地壳稳定性，推算地质位移。",
    "对比挤压碰撞与张裂拉伸形成的典型地貌，再切换板块内部观察风险变化。",
    "#e8f4ee",
    "#1f7a4d",
  ],
  ...Object.entries(experiments).map(([name,e])=>[name,e.title,e.question,"拖动器材调节参数，拖动背景旋转视角。"+e.question,"#dff7f5","#0c807c"]),
].map(([name, title, desc, hint, bg, color], i) => ({
  name,
  title,
  desc,
  hint,
  bg,
  color,
  tag: "edu-" + name,
  group: i >= 23 && i < 26 ? 2 : 1,
  subject: name.startsWith("chem-") ? "chemistry" : name.startsWith("math-")
    ? "math"
    : name.startsWith("tech-")
      ? "tech"
      : name.startsWith("phy-")
        ? "physics"
        : name.startsWith("sci-")
          ? "science"
          : name.startsWith("geo-")
            ? "geography"
            : "it",
}));
const RETAINED_3D_NAMES = [
  
  "phy-optics",
  "sorter",
  "phy-circuit",
  "phy-kinematics",
  "tech-structure",
  "geo-graticule",
  ...Object.keys(experiments),
] as const;
const RETAINED_3D = new Set<string>(RETAINED_3D_NAMES);
/** 面板内嵌 3D 舞台的新组件（不进美术馆，画廊标记 3D 并按子路径加载）。 */
const EMBEDDED_3D = new Set<string>(["math-cone", "tech-gears", "phy-pendulum", "sci-moon", "math-cylinder", "math-blocks", "geo-contour", "geo-graticule", "geo-seasons", "phy-forces"]);
const retained3DEntries = RETAINED_3D_NAMES.map(
  (name) => entries.find((it) => it.name === name)!,
);
const chemistryPreviews = import.meta.glob<string>("./docs/chemistry/previews/*-panel.png",{eager:true,import:"default",query:"?url"});
function cardArt(name:string){
 const src=chemistryPreviews["./docs/chemistry/previews/"+name+"-panel.png"];
 return src ? '<img loading="lazy" alt="" src="'+src+'">' : art(name);
}
const SUBJECT_NAMES: Record<string, string> = INQUIRY_SUBJECT_NAMES;
const has3D = (name: string) => RETAINED_3D.has(name) || EMBEDDED_3D.has(name);

/** 展示层收口：非保留件在详情页/美术馆弹窗中只呈现 2D 实验台。 */
function enforce2DDisplay(component: HTMLElement, name: string) {
  if (!["math-simpson", "math-sampling", "math-function", "tech-workflow"].includes(name)) {
    return;
  }
  type ShadowPanel = HTMLElement & {
    view3d?: boolean;
    webglFailed?: boolean;
    mount3D?: () => void;
    updateComplete?: Promise<unknown>;
  };
  const panel = component as ShadowPanel;
  if ("view3d" in panel) panel.view3d = false;
  if (name === "math-simpson") {
    // Simpson 面板没有 view3d 开关，展示层在挂载前阻止其无条件创建 3D 舞台。
    panel.webglFailed = true;
    panel.mount3D = () => {};
  }
  const hide3D = () => {
    const root = panel.shadowRoot;
    if (!root) return;
    const css = ".stage-3d, .stage-3d-toggle { display: none !important; }";
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    } catch {
      const style = document.createElement("style");
      style.textContent = css;
      root.append(style);
    }
  };
  const settled = panel.updateComplete;
  if (settled) void settled.then(hide3D, hide3D);
  else queueMicrotask(hide3D);
}

const el = (id: string) => document.getElementById(id)!;
el("jump-catalog").textContent = "组件目录";

function initFxCanvas() {
  const canvas = document.getElementById("fx-bg") as HTMLCanvasElement | null;
  if (!canvas || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let w = 0;
  let h = 0;
  const mouse = { x: -9999, y: -9999 };
  const pts = Array.from({ length: 34 }, () => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.00045,
    vy: (Math.random() - 0.5) * 0.00045,
    r: 1.3 + Math.random() * 1.4,
  }));
  const resize = () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  const tick = () => {
    ctx.clearRect(0, 0, w, h);
    for (const p of pts) {
      p.x = (p.x + p.vx + 1) % 1;
      p.y = (p.y + p.vy + 1) % 1;
      const px = p.x * w;
      const py = p.y * h;
      const dm = Math.hypot(px - mouse.x, py - mouse.y);
      if (dm < 170) {
        ctx.strokeStyle = `rgba(45,212,191,${(1 - dm / 170) * 0.45})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(mouse.x, mouse.y);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(45,212,191,0.55)";
      ctx.beginPath();
      ctx.arc(px, py, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const ax = pts[i].x * w;
        const ay = pts[i].y * h;
        const bx = pts[j].x * w;
        const by = pts[j].y * h;
        const d = Math.hypot(ax - bx, ay - by);
        if (d < 130) {
          ctx.strokeStyle = `rgba(14,165,233,${(1 - d / 130) * 0.22})`;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

initFxCanvas();

// 全库目录抽屉：从 3D 科学教室随时检索全部组件。
const indexDrawer = document.getElementById("index-drawer");
const indexBackdrop = document.getElementById("index-backdrop");
const openIndex = () => {
  if (!indexDrawer || !indexBackdrop) return;
  indexBackdrop.hidden = false;
  indexDrawer.hidden = false;
  activeMuseum?.setCovered(true);
};
const closeIndex = () => {
  if (!indexDrawer || !indexBackdrop) return;
  indexBackdrop.hidden = true;
  indexDrawer.hidden = true;
  activeMuseum?.setCovered(false);
};
document.getElementById("jump-catalog")?.addEventListener("click", openIndex);
document.getElementById("close-index")?.addEventListener("click", closeIndex);
indexBackdrop?.addEventListener("click", closeIndex);
document.getElementById("cards")?.addEventListener("click", (e) => {
  if ((e.target as HTMLElement).closest("a")) closeIndex();
});

const INQUIRY_STORAGE_KEY = "edukit.inquiry.visited.v1";
function loadInquiryVisited() {
  try {
    return parseVisited(window.localStorage.getItem(INQUIRY_STORAGE_KEY));
  } catch {
    return new Set<string>();
  }
}
let inquiryVisited = loadInquiryVisited();
let activeGuideId = INQUIRY_GUIDES[0].id;
let activeDetailName = "";
const inquiryDialog = document.getElementById("inquiry-dialog") as HTMLDialogElement | null;
const inquiryTabs = document.getElementById("inquiry-tabs");
const inquiryMain = document.getElementById("inquiry-main");
const inquirySteps = document.getElementById("inquiry-steps");
const inquiryLinks = document.getElementById("inquiry-links");

function renderInquiryTabs() {
  if (!inquiryTabs) return;
  inquiryTabs.innerHTML = INQUIRY_GUIDES.map((guide, index) => {
    const progress = progressFor(guide, inquiryVisited);
    return `<button type="button" class="inquiry-tab" data-guide="${guide.id}" aria-pressed="${guide.id === activeGuideId}" aria-label="${guide.title}，已探索 ${progress.completed} / ${progress.total} 步">
      <span class="inquiry-tab-index">${String(index + 1).padStart(2, "0")}</span>
      <span class="inquiry-tab-copy"><strong>${guide.title}</strong><span>${guide.subjects.map((subject) => SUBJECT_NAMES[subject]).join(" × ")}</span></span>
      <span class="inquiry-tab-progress" aria-hidden="true"><span class="track"><span style="width:${progress.percent}%"></span></span>${progress.completed}/${progress.total}</span>
    </button>`;
  }).join("");
}

function renderInquiryGuide(guide: InquiryGuide) {
  if (inquiryMain) inquiryMain.dataset.guide = guide.id;
  const lead = document.getElementById("inquiry-lead");
  if (lead) {
    lead.textContent = `${guide.subjects.map((subject) => SUBJECT_NAMES[subject]).join(" × ")} · ${guide.grades.map((grade) => INQUIRY_GRADE_NAMES[grade]).join(" / ")}`;
  }
  const question = document.getElementById("inquiry-question");
  if (question) question.textContent = guide.question;
  const summary = document.getElementById("inquiry-summary");
  if (summary) summary.textContent = guide.summary;
  const progress = progressFor(guide, inquiryVisited);
  const progressLabel = document.getElementById("inquiry-progress-label");
  if (progressLabel) progressLabel.textContent = `已探索 ${progress.completed} / ${progress.total} 步`;
  if (inquirySteps) {
    inquirySteps.innerHTML = guide.steps.map((step, index) => {
      const item = entries.find((entry) => entry.name === step.component);
      const subject = item?.subject ?? "science";
      const title = item?.title ?? step.title;
      const visited = inquiryVisited.has(step.component);
      return `<li class="inquiry-step" data-visited="${visited}">
        <span class="inquiry-step-node">${String(index + 1).padStart(2, "0")}</span>
        <div class="inquiry-step-body">
          <div class="inquiry-step-head">
            <h4>${step.title}</h4>
            <span class="inquiry-subject-pill" data-subject="${subject}">${SUBJECT_NAMES[subject] ?? subject}</span>
            <span class="inquiry-mode-pill">${has3D(step.component) ? "3D" : "2D"}</span>
          </div>
          <p class="inquiry-step-action">${step.action}</p>
          <p class="inquiry-evidence"><strong>观察证据</strong><span>${step.evidence}</span></p>
          <div class="inquiry-step-actions">
            <a class="inquiry-step-link" data-inquiry-link href="#${step.component}">打开「${title}」 →</a>
            <span class="inquiry-state">${visited ? "已探索" : "待验证"}</span>
          </div>
        </div>
      </li>`;
    }).join("");
  }
  const takeaway = document.getElementById("inquiry-takeaway");
  if (takeaway) takeaway.textContent = guide.takeaway;
}

function renderInquiry() {
  const guide =
    inquiryGuide(activeGuideId) ?? INQUIRY_GUIDES[0];
  renderInquiryTabs();
  renderInquiryGuide(guide);
}

function closeInquiry() {
  if (inquiryDialog?.open) inquiryDialog.close();
}

function openInquiry(guideId?: string) {
  closeIndex();
  const related = activeDetailName ? guidesForComponent(activeDetailName) : [];
  const selected =
    (guideId ? inquiryGuide(guideId) : undefined) ??
    related[0] ??
    inquiryGuide(activeGuideId) ??
    INQUIRY_GUIDES[0];
  activeGuideId = selected.id;
  renderInquiry();
  if (inquiryDialog && !inquiryDialog.open) inquiryDialog.showModal();
}

function renderInquiryLinks(name: string) {
  if (!inquiryLinks) return;
  const related = guidesForComponent(name);
  inquiryLinks.hidden = !related.length;
  inquiryLinks.innerHTML = related.length
    ? `<span class="inquiry-links-label">关联探究</span>${related.map((guide) => {
        const progress = progressFor(guide, inquiryVisited);
        return `<button type="button" data-guide="${guide.id}">${guide.title}<span>${progress.completed}/${progress.total}</span></button>`;
      }).join("")}`
    : "";
}

function recordInquiryVisit(name: string) {
  if (!isTrackedInquiryComponent(name)) return;
  const next = normalizeVisited([...inquiryVisited, name]);
  if (next.size === inquiryVisited.size) return;
  inquiryVisited = next;
  try {
    window.localStorage.setItem(
      INQUIRY_STORAGE_KEY,
      serializeVisited(inquiryVisited),
    );
  } catch {
    // Storage can be unavailable in hardened embedding hosts; progress stays in memory.
  }
  if (inquiryDialog?.open) renderInquiry();
}

document.getElementById("open-inquiry")?.addEventListener("click", () => openInquiry());
document.getElementById("drawer-inquiry")?.addEventListener("click", () => openInquiry());
document.getElementById("close-inquiry")?.addEventListener("click", closeInquiry);
inquiryDialog?.addEventListener("click", (event) => {
  if (event.target === inquiryDialog) closeInquiry();
});
inquiryTabs?.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-guide]");
  if (!button?.dataset.guide) return;
  activeGuideId = button.dataset.guide;
  renderInquiry();
});
inquirySteps?.addEventListener("click", (event) => {
  if ((event.target as HTMLElement).closest("[data-inquiry-link]")) closeInquiry();
});
inquiryLinks?.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-guide]");
  if (button?.dataset.guide) openInquiry(button.dataset.guide);
});
window.addEventListener("keydown", (e) => {
  if (document.activeElement?.tagName === "INPUT") return;
  if (document.querySelector("dialog[open]")) return;
  if ((e.key === "i" || e.key === "I") && !el("gallery").hidden) {
    if (indexDrawer?.hidden) openIndex();
    else closeIndex();
  } else if (e.key === "Escape" && indexDrawer && !indexDrawer.hidden) {
    closeIndex();
  }
});
document.getElementById("cards")?.addEventListener("pointermove", (e) => {
  const card = (e.target as HTMLElement).closest<HTMLElement>(".card");
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty("--mx", `${e.clientX - r.left}px`);
  card.style.setProperty("--my", `${e.clientY - r.top}px`);
});
const GRADE_MAP: Record<string, string[]> = {
  signal: ["primary", "junior", "senior"],
  sorter: ["primary", "junior", "senior"],
  expression: ["primary", "junior", "senior"],
  branch: ["primary", "junior", "senior"],
  loop: ["junior", "senior"],
  "linked-analysis": ["primary", "junior", "senior"],
  clustering: ["junior", "senior"],
  association: ["senior"],
  knn: ["primary", "junior", "senior"],
  cleaning: ["junior", "senior"],
  "stream-sampling": ["senior"],
  pathfinding: ["primary", "junior", "senior"],
  sequence: ["primary", "junior", "senior"],
  flowchart: ["primary", "junior", "senior"],
  encoding: ["primary", "junior", "senior"],
  binary: ["primary", "junior", "senior"],
  "sort-search": ["primary", "junior", "senior"],
  structures: ["senior"],
  network: ["primary", "junior", "senior"],
  "control-loop": ["primary", "junior"],
  security: ["primary", "junior", "senior"],
  "qa-rules": ["primary", "junior", "senior"],
  "logic-cpu": ["primary", "junior", "senior"],
  waveform: ["primary", "junior", "senior"],
  scatter: ["junior", "senior"],
  "record-table": ["junior", "senior"],
  parameter: ["primary", "junior", "senior"],
  playback: ["primary", "junior", "senior"],
  "math-fraction": ["primary", "junior"],
  "phy-lever": ["junior"],
  "math-transform": ["primary", "junior"],
  "phy-buoyancy": ["junior"],
  "sci-heat": ["primary"],
  "math-cylinder": ["primary", "junior"],
  "math-cone": ["junior", "senior"],
  "tech-gears": ["junior", "senior"],
  "phy-pendulum": ["junior", "senior"],
  "math-blocks": ["primary", "junior"],
  "geo-contour": ["junior"],
  "geo-graticule": ["junior"],
  "geo-seasons": ["junior"],
  "phy-wave": ["senior"],
  "phy-forces": ["junior", "senior"],
  "recursion": ["junior", "senior"],
  "sci-foodweb": ["primary", "junior"],
  "sci-circuit": ["primary"],
  "sci-moon": ["primary", "junior"],
  "sci-shadow": ["primary"],
  "tech-system": ["senior"],
  "tech-control": ["senior"],
  "geo-climate": ["junior"],
  "geo-wind": ["junior", "senior"],
  "geo-plate": ["junior"],
  "math-sampling": ["junior", "senior"],
  "math-simpson": ["senior"],
  "math-function": ["junior", "senior"],
  "tech-structure": ["senior"],
  "tech-workflow": ["senior"],
  "phy-kinematics": ["junior", "senior"],
  "phy-circuit": ["junior", "senior"],
  ...Object.fromEntries(Object.keys(experiments).map(name=>[name,["junior"] as ["junior"]])),
  "phy-optics": ["junior", "senior"],
};

const search = document.querySelector<HTMLInputElement>('input[type="search"]')!;
const filters = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".filters button"),
);
const gradeFilters = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".grade-filters button"),
);
const subjectFilters = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".subject-filters button"),
);
let group = 0;
let grade = "";
let subject = "";
function list() {
  const q = search.value.trim().toLowerCase();
  const items = entries.filter(
    (it) =>
      (!group || it.group === group || (group === 3 && has3D(it.name))) &&
      (!grade || (GRADE_MAP[it.name]?.includes(grade) ?? false)) &&
      (!subject || it.subject === subject) &&
      [it.title, it.desc, it.tag, it.subject==="chemistry"?"3d 化学":has3D(it.name) ? "3d 2d" : "2d"]
        .join(" ")
        .toLowerCase()
        .includes(q),
  );
  const drawerCount = document.getElementById("drawer-count");
  if (drawerCount) drawerCount.textContent = String(entries.length);
  for (const id of ["usage-count", "usage-count-mobile"]) {
    const usageCount = document.getElementById(id);
    if (usageCount) usageCount.textContent = String(entries.length);
  }
  const drawerTitle = document.getElementById("drawer-title");
  if (drawerTitle) {
    drawerTitle.textContent =
      items.length === entries.length
        ? `组件目录 · ${entries.length} 实验台`
        : `组件目录 · ${items.length} / ${entries.length} 实验台`;
  }
  el("cards").innerHTML = items
    .map(
      (it) =>
        `<a class="card" data-subject="${it.subject}" href="#${it.name}"><div class="art" style="background:${it.bg};color:${it.color}">${cardArt(it.name)}<span>${has3D(it.name) ? ((it.name === "sorter" || it.subject==="chemistry" || EMBEDDED_3D.has(it.name)) ? "3D" : "2D+3D") : "2D"}</span></div><div class="copy"><div class="line"><strong>${it.title}</strong><span class="arrow">↗</span></div><p>${it.desc}</p><code title="&lt;${it.tag}&gt;">&lt;${it.tag}&gt;</code></div></a>`,
    )
    .join("");
  el("empty").hidden = !!items.length;
}
filters.forEach((btn, i) =>
  btn.addEventListener("click", () => {
    group = i;
    filters.forEach((b) => b.setAttribute("aria-pressed", String(btn === b)));
    list();
  }),
);
gradeFilters.forEach((btn) =>
  btn.addEventListener("click", () => {
    grade = btn.dataset.grade ?? "";
    gradeFilters.forEach((b) => b.setAttribute("aria-pressed", String(btn === b)));
    list();
  }),
);
subjectFilters.forEach((btn) =>
  btn.addEventListener("click", () => {
    subject = btn.dataset.subject ?? "";
    subjectFilters.forEach((b) => b.setAttribute("aria-pressed", String(btn === b)));
    list();
  }),
);
search.oninput = list;
el("empty").querySelector("button")!.onclick = () => {
  search.value = "";
  grade = "";
  subject = "";
  gradeFilters.forEach((b, idx) => b.setAttribute("aria-pressed", String(idx === 0)));
  subjectFilters.forEach((b, idx) => b.setAttribute("aria-pressed", String(idx === 0)));
  filters[0].click();
};
list();
const usageDialog = el("usage-dialog") as HTMLDialogElement;
el("guide").onclick = () => usageDialog.showModal();
el("close").onclick = () => usageDialog.close();
usageDialog.addEventListener("click", (event) => {
  if (event.target === usageDialog) usageDialog.close();
});
const preview = el("preview");
const applyPreviewTheme = () => {
  const isLight = preview.classList.contains("alt");
  el("theme").setAttribute("aria-pressed", String(isLight));
  const child = preview.firstElementChild as (HTMLElement & { refreshTheme?: () => void }) | null;
  if (child) {
    child.dataset.theme = isLight ? "light" : "dark";
    child.setAttribute("theme", child.dataset.theme);
    child.refreshTheme?.();
  }
};
el("theme").onclick = () => {
  preview.classList.toggle("alt");
  applyPreviewTheme();
};
el("copy").onclick = async () => {
  const code = el("snippet");
  try {
    await navigator.clipboard.writeText(code.textContent ?? "");
    el("copy").textContent = "已复制";
  } catch {
    const r = document.createRange();
    r.selectNodeContents(code);
    const s = getSelection();
    s?.removeAllRanges();
    s?.addRange(r);
    el("copy").textContent = "请手动复制";
  }
};
let lastAiPrompt = "";
let codeSnippets: Record<"esm" | "npm" | "ai", string> = { esm: "", npm: "", ai: "" };
let activeCodeTab: "esm" | "npm" | "ai" = "esm";
const codeTabButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-code-tab]"),
);
function renderCodeTab() {
  codeTabButtons.forEach((btn) =>
    btn.setAttribute("aria-pressed", String(btn.dataset.codeTab === activeCodeTab)),
  );
  el("snippet").textContent = codeSnippets[activeCodeTab] ?? "";
  el("copy").textContent = "复制代码";
}
codeTabButtons.forEach((btn) =>
  btn.addEventListener("click", () => {
    activeCodeTab = (btn.dataset.codeTab as "esm" | "npm" | "ai") ?? "esm";
    renderCodeTab();
  }),
);
const GRADE_LABELS: Record<string, string> = {
  primary: "小学",
  junior: "初中",
  senior: "高中",
};
el("copy-ai").onclick = async () => {
  try {
    await navigator.clipboard.writeText(lastAiPrompt);
    el("copy-ai").textContent = "已复制提示词";
  } catch {
    el("copy-ai").textContent = "请手动复制代码";
  }
};
let disposeLesson: (() => void) | undefined;
let revision = 0;
let scroll = 0;
async function route() {
  disposeLesson?.();
  disposeLesson = undefined;
  const rev = ++revision;
  const i = entries.findIndex((it) => location.hash === "#" + it.name),
    it = entries[i];
  if (!el("gallery").hidden) scroll = window.scrollY;
  const flight = location.hash === "#spacecraft";
  if (it || flight) {
    activeMuseum?.dispose();
    activeMuseum = undefined;
  }
  el("gallery").hidden = !!it || flight;
  el("detail").hidden = !it;
  if (it) {
    activeDetailName = it.name;
    recordInquiryVisit(it.name);
    renderInquiryLinks(it.name);
  } else {
    activeDetailName = "";
    if (inquiryLinks) {
      inquiryLinks.hidden = true;
      inquiryLinks.innerHTML = "";
    }
  }
  document.body.classList.toggle("is-museum", !it);
  const navTheater = document.getElementById("nav-theater");
  if (navTheater) {
    if (it) navTheater.removeAttribute("aria-current");
    else navTheater.setAttribute("aria-current", "page");
  }
  preview.replaceChildren();
  document.title = (it ? it.title : "交互组件库") + " · EduKit";
  if (flight) {
    document.title = "星舟一号 · EduKit";
    closeIndex();
    const { Spacecraft } = await import("./examples/spacecraft");
    if (revision !== rev) return;
    const ship = new Spacecraft();
    document.body.append(ship);
    disposeLesson = () => ship.remove();
    return;
  }
  if (!it) {
    delete document.body.dataset.subject;
    window.scrollTo(0, scroll);
    void openMuseum();
    return;
  }
  window.scrollTo(0, 0);
  document.body.dataset.subject = it.subject;
  el("subject-badge").textContent = SUBJECT_NAMES[it.subject] ?? "信息科技";
  el("tag").textContent = "<" + it.tag + ">";
  el("title").textContent = it.title;
  el("hint").textContent = it.hint;
  const next = entries[(i + 1) % entries.length];
  el("next").textContent = next.title + " →";
  el("next").setAttribute("href", "#" + next.name);
  el("copy").textContent = "复制代码";
  el("copy-ai").textContent = "复制给 AI 的提示词";
  document.querySelector("details")!.open = false;
  const isSorter3D = it.name === "sorter";
  const hasModel3D = has3D(it.name);
  const local = componentExamples[it.name];
  const [path, register] = local ? [local.path, local.register] : it.subject==="chemistry"?["","registerChemistry"]:isSorter3D
    ? ["/sorter", "register3D"]
    : it.name === "parameter"
      ? ["/controls", "registerParameter"]
      : it.name === "playback"
        ? ["/controls", "registerPlayback"]
        : it.name === "waveform"
          ? ["/waveform", "registerWaveform"]
          : it.name === "scatter"
            ? ["/scatter", "registerScatter"]
            : it.name === "record-table"
              ? ["/record-table", "registerRecordTable"]
          : it.name === "linked-analysis"
            ? ["/linked-analysis", "registerLinkedAnalysis"]
            : it.name === "clustering"
              ? ["/clustering", "registerClustering"]
              : it.name === "association"
                ? ["/association", "registerAssociation"]
                : it.name === "knn"
                  ? ["/knn", "registerKnn"]
                  : it.name === "cleaning"
                    ? ["/cleaning", "registerCleaning"]
                    : it.name === "stream-sampling"
                      ? ["/stream", "registerStreamSampling"]
                      : it.name === "pathfinding"
                        ? ["/pathfinding", "registerPathfinding"]
                        : it.name === "sequence"
                          ? ["/sequence", "registerSequence"]
                          : it.name === "flowchart"
                            ? ["/flowchart", "registerFlowchart"]
                            : it.name === "encoding"
                              ? ["/encoding", "registerEncoding"]
                              : it.name === "binary"
                                ? ["/binary", "registerBinary"]
                                : it.name === "sort-search"
                                  ? ["/sort-search", "registerSortSearch"]
                                  : it.name === "structures"
                                    ? ["/structures", "registerStructures"]
                                    : it.name === "network"
                                      ? ["/network", "registerNetwork"]
                                      : it.name === "control-loop"
                                        ? ["/control-loop", "registerControlLoop"]
                                        : it.name === "security"
                                          ? ["/security", "registerSecurity"]
                                          : it.name === "qa-rules"
                                            ? ["/qa-rules", "registerQaRules"]
                                            : it.name === "logic-cpu"
                                              ? ["/logic-cpu", "registerLogicCpu"]
                                              : it.name === "math-sampling"
                                                ? ["/sampling", "registerMathSampling"]
                                                : it.name === "math-simpson"
                                                  ? ["/simpson", "registerMathSimpson"]
                                                  : it.name === "math-function"
                                                    ? ["/function", "registerMathFunction"]
                                                    : it.name === "tech-structure"
                                                      ? ["/structure", "registerTechStructure"]
                                                      : it.name === "tech-workflow"
                                                        ? ["/workflow", "registerTechWorkflow"]
                                                        : it.name === "phy-kinematics"
                                                          ? ["/kinematics", "registerPhysicsKinematics"]
                                                          : it.name === "phy-circuit"
                                                            ? ["/circuit", "registerPhysicsCircuit"]
                                                            : it.name === "phy-optics"
                                                              ? ["/optics", "registerPhysicsOptics"]
                                                              : ["", "register2D"];
  const pkg = it.subject==="chemistry"?"@cleverfengliang/chemistry":
    it.subject === "math"
      ? "@cleverfengliang/math"
      : it.subject === "tech"
        ? "@cleverfengliang/tech"
        : it.subject === "physics"
          ? "@cleverfengliang/physics"
          : it.subject === "science"
            ? "@cleverfengliang/science"
            : it.subject === "geography"
              ? "@cleverfengliang/geography"
              : "@cleverfengliang/it";
  const input = {
    version: 1,
    id: it.name,
    kind: it.tag,
    config:
      it.name === "parameter"
        ? { min: 0, max: 2, step: 0.1, label: "增益" }
        : { mode: it.name === "playback" ? "demo" : "interactive" },
    data: local
      ? (it.name === "phy-optics" ? { ...local.example.data, focalLength } : local.example.data)
      :
      it.name === "parameter"
        ? { value: 1 }
        : it.name === "playback"
          ? { frames: 12 }
          : it.name === "waveform"
            ? {
                samples: Array.from({ length: 32 }, (_, j) =>
                  Number(Math.sin((j * Math.PI) / 8).toFixed(5)),
                ),
                rate: 32,
              }
            : it.name === "scatter"
              ? itExamples["edu-scatter"].data
              : it.name === "record-table"
                ? itExamples["edu-record-table"].data
            : it.name === "linked-analysis"
              ? { records: DEFAULT_LINKED_RECORDS }
              : it.name === "clustering"
                ? {
                    points: DEFAULT_CLUSTER_POINTS,
                    centers: DEFAULT_CLUSTER_CENTERS,
                  }
                : it.name === "association"
                  ? { records: DEFAULT_BASKET_RECORDS }
                  : it.name === "knn"
                    ? { samples: DEFAULT_KNN_SAMPLES, query: DEFAULT_KNN_QUERY, k: 3 }
                    : it.name === "cleaning"
                      ? { records: DEFAULT_CLEAN_RECORDS }
                      : it.name === "stream-sampling"
                        ? { events: DEFAULT_STREAM_EVENTS, rate: 3, capacity: 1, policy: "uniform" }
                        : it.name === "pathfinding"
                          ? { nodes: DEFAULT_PATH_NODES, edges: DEFAULT_PATH_EDGES, startId: "A", goalId: "C" }
                          : it.name === "sequence"
                            ? { first: "12", second: "3", convertInt: false }
                            : it.name === "flowchart"
                              ? { limit: 3, budget: 16, missingFalseBranch: false }
                              : it.name === "encoding"
                                ? { adapter: "utf8", text: "中", width: 4, height: 4, bitDepth: 1 }
                                : it.name === "binary"
                                  ? { bits: [0, 0, 1, 0, 1, 0, 1, 0], flipped: [] }
                                  : it.name === "sort-search"
                                    ? { algo: "bubble", array: DEFAULT_SORT_ARRAY, target: 7 }
                                    : it.name === "structures"
                                      ? { kind: "stack", items: ["A", "B"], wrongOrder: false, treeOrder: "preorder" }
                                      : it.name === "network"
                                        ? { dataBytes: 1500, mtu: 600, ttl: 4, linkBroken: false }
                                        : it.name === "control-loop"
                                          ? { controlMode: "closed", target: 25, hysteresis: 0 }
                                          : it.name === "security"
                                            ? { plaintext: "Hello", shift: 3, tampered: false, password: "Abc@2026" }
                                            : it.name === "qa-rules"
                                              ? { query: "空调不制冷且指示灯闪烁", counterexample: false }
                                              : it.name === "logic-cpu"
                                                ? { tab: "gates", gate: "HALF_ADDER", a: 1, b: 1 }
                                                : it.name === "math-sampling"
                                                  ? { populationMean: 60, biasStrength: 15, sampleSize: 120, seed: 42, policy: "uniform" }
                                                  : it.name === "math-simpson"
                                                    ? {
                                                        groups: [
                                                          { label: "轻症组", aSuccess: 8, aTotal: 10, bSuccess: 75, bTotal: 100 },
                                                          { label: "重症组", aSuccess: 40, aTotal: 100, bSuccess: 3, bTotal: 10 },
                                                        ],
                                                      }
                                                    : it.name === "math-function"
                                                      ? { kind: "quadratic", a: 1, b: -2, c: 1, x0: 1, xMin: -5, xMax: 5 }
                                                      : it.name === "tech-structure"
                                                        ? { frameType: "quad", lateralForce: 40, baseWidth: 40, cgHeight: 40, tiltDeg: 30 }
                                                        : it.name === "tech-workflow"
                                                          ? {
                                                              tasks: [
                                                                { id: "T1", label: "备料", duration: 4, deps: [] },
                                                                { id: "T2", label: "加工底座", duration: 10, deps: ["T1"] },
                                                                { id: "T3", label: "加工支架", duration: 3, deps: ["T1"] },
                                                                { id: "T4", label: "总装调试", duration: 5, deps: ["T2", "T3"] },
                                                              ],
                                                            }
                                                          : it.name === "phy-kinematics"
                                                            ? { v0: 8, a: -2, duration: 10, t: 4 }
                                                            : it.name === "phy-circuit"
                                                              ? physicsExamples["edu-phy-circuit"].data
                                                              : it.name === "phy-optics"
                                                                ? { focalLength: 10, objectDistance: 20, objectHeight: 4, occludedHalf: false }
                                                                : {},
  };
  const availability = local ? "工作区示例，接入前核对所用包版本的导出路径。" : "";
  const esmCode =
    `${availability ? "// " + availability + "\n" : ""}${hasModel3D ? "// 需要 three 0.180.0 和 WebGL2\n" : ""}import { ${register} } from '${pkg}${path}'
${register}()
const component = document.createElement('${it.tag}')
component.input = ${JSON.stringify(input, null, 2)}
document.body.append(component)`;
  const npmCode = hasModel3D
    ? `# 安装组件包与 3D 运行时依赖\nnpm install ${pkg} three@0.180.0\n\n# 或使用 pnpm\npnpm add ${pkg} three@0.180.0`
    : `# 安装零 Three.js 依赖的 2D 组件包\nnpm install ${pkg}\n\n# 或使用 pnpm\npnpm add ${pkg}`;
  lastAiPrompt = `${availability}请使用 ${pkg} 中的 <${it.tag}> 组件（${it.title}）制作一页可交互教学页面：
- ${hasModel3D ? "包含 3D 视图，运行环境需安装 three@0.180.0 并支持 WebGL2" : "为 2D 实验台，不提供 3D 视图"}；
- 先读取 packages/${it.subject}/manifest.json 校验字段范围；
- 校验失败时请检查组件顶部 [data-edu-error] 错误卡和 console.warn 的 hint 字段自修正；
- 最小合法示例 input：
${JSON.stringify(input, null, 2)}`;
  codeSnippets = { esm: esmCode, npm: npmCode, ai: lastAiPrompt };
  activeCodeTab = "esm";
  renderCodeTab();
  const metaPills = document.getElementById("detail-meta-pills");
  if (metaPills) {
    const grades = (GRADE_MAP[it.name] ?? []).map((g) => GRADE_LABELS[g] ?? g).join(" · ");
    const modeLabel = hasModel3D ? "3D · WebGL2" : "2D 零依赖";
    metaPills.innerHTML = [
      grades ? `<span class="meta-pill">${grades}</span>` : "",
      `<span class="meta-pill">${modeLabel}</span>`,
      `<span class="meta-pill">${pkg}</span>`,
    ].join(" ");
  }
  if (!customElements.get(it.tag)) {
    preview.textContent = "正在加载实验台…";
    try {
      const load = individualPanels[it.name] ?? subjects[it.subject as keyof typeof subjects];
      await load();
    } catch (error) {
      if (rev === revision) {
        console.error("实验台加载失败", error);
        preview.textContent = "实验台加载失败，请刷新后重试。";
      }
      return;
    }
  }
  if (rev !== revision) return;
  const component = document.createElement(it.tag);
  Object.assign(component, { input });
  if (!hasModel3D) enforce2DDisplay(component, it.name);
  preview.replaceChildren(component);
  applyPreviewTheme();
  disposeLesson = bindLesson(it.name, it.title, component, input);
}
// 首页为 3D 科学剧场：导演台、章节导航、光学控制与紧凑展品导航。
type ViewMode = "curated" | "roam";
type FocalLength = 10 | 12 | 15;
const FOCAL_LENGTHS: readonly FocalLength[] = [10, 12, 15];
type MuseumHandle = {
  setCovered: (value:boolean)=>void;
  teleportZone: (z: "center" | "it" | "chemistry" | "physics" | "tech" | "geography") => void;
  focusByName: (name: string) => void;
  resetView: () => void;
  zoomBy: (direction: 1 | -1) => void;
  setViewMode: (mode: ViewMode) => void;
  setTourPlaying: (playing: boolean) => void;
  setMotionPlaying: (playing: boolean) => void;
  setMotionRate: (rate: number) => void;
  setFocalLength: (value: number) => void;
  setSoundEnabled?: (enabled: boolean) => void;
  setScreenChannel: (id: string, focus?: boolean) => void;
  focusSmartboard: () => void;
  dispose: () => void;
};
let activeMuseum: MuseumHandle | undefined;
for(const dialog of document.querySelectorAll("dialog")){
  new MutationObserver(()=>activeMuseum?.setCovered(Boolean(!indexDrawer?.hidden || document.querySelector("dialog[open]"))))
    .observe(dialog,{attributes:true,attributeFilter:["open"]});
}

const MUSEUM_HALLS = ["physics", "it", "tech", "chemistry", "geography"] as const;
type Hall = (typeof MUSEUM_HALLS)[number];
const museumCatalog = [{
  name: "spacecraft", tag: "edu-spacecraft", subject: "tech",
  title: "飞船与空间站",
  desc: "观察空间站与星舟一号的对接结构。",
  hint: "切换空间站和载人飞船，拆解舱段、查看部件并收听讲解。",
}, ...retained3DEntries];
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let currentHall: "all" | Hall = "all";
let selectedName = museumCatalog[0].name;
let viewMode: ViewMode = "curated";
let tourPlaying = false;
let motionPlaying = !reducedMotionQuery.matches;
let motionRate = 1;
let focalLength: FocalLength = 12;
let soundEnabled = true;

const rail = el("museum-rail");
const hallButtons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-hall]"));
const modeButtons: Array<[ViewMode, HTMLButtonElement]> = [
  ["curated", el("museum-mode-curated") as HTMLButtonElement],
  ["roam", el("museum-mode-roam") as HTMLButtonElement],
];
const tourButton = el("museum-tour") as HTMLButtonElement;
const motionButton = el("museum-motion") as HTMLButtonElement;
const focalButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-focal-length]"),
);
const motionRateButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-motion-rate]"),
);
const screenChannelButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-screen-ch]"),
);
const screenEnter = document.getElementById("screen-enter") as HTMLAnchorElement | null;
const focusSmartboardNav = document.getElementById("focus-smartboard");
const syncSmartboardUI = (id: string, focused = false) => {
  screenChannelButtons.forEach((btn) =>
    btn.setAttribute("aria-pressed", String(btn.dataset.screenCh === id)),
  );
  if (screenEnter) screenEnter.setAttribute("href", "#" + id);
  focusSmartboardNav?.setAttribute("aria-pressed", String(focused));
};
screenChannelButtons.forEach((btn) =>
  btn.addEventListener("click", () => {
    const id = btn.dataset.screenCh;
    if (!id) return;
    stopTour();
    syncSmartboardUI(id, true);
    activeMuseum?.setScreenChannel?.(id, true);
  }),
);
const jumpToSmartboard = () => {
  stopTour();
  focusSmartboardNav?.setAttribute("aria-pressed", "true");
  activeMuseum?.focusSmartboard?.();
};
focusSmartboardNav?.addEventListener("click", jumpToSmartboard);
document.getElementById("screen-focus-btn")?.addEventListener("click", jumpToSmartboard);
const experimentPanel = el("experiment-panel");
const expOptics = el("exp-optics");
const expMotion = el("exp-motion");
const expNote = el("exp-note");
const theaterCue = document.getElementById("theater-cue");
const dimTheaterCue = () => theaterCue?.classList.add("is-dim");
el("museum-canvas").addEventListener("pointerdown", dimTheaterCue, { once: true });
el("museum-canvas").addEventListener("wheel", dimTheaterCue, { once: true, passive: true });

function visibleExhibits() {
  const list =
    currentHall === "all"
      ? museumCatalog
      : museumCatalog.filter((e) => e.subject === currentHall);
  return [...list].sort(
    (a, b) =>
      Number(b.name === "spacecraft") - Number(a.name === "spacecraft") ||
      MUSEUM_HALLS.indexOf(a.subject as Hall) - MUSEUM_HALLS.indexOf(b.subject as Hall) ||
      museumCatalog.indexOf(a) - museumCatalog.indexOf(b),
  );
}

function updateDock() {
  const e = museumCatalog.find((x) => x.name === selectedName) ?? museumCatalog[0];
  const list = visibleExhibits();
  const index = Math.max(0, list.findIndex((item) => item.name === e.name));
  el("dock-number").textContent =
    `${String(index + 1).padStart(2, "0")} / ${String(list.length).padStart(2, "0")}`;
  const subject = el("dock-subject");
  subject.textContent = e.name === "phy-optics"
    ? "物理 · 几何光学"
    : e.name === "geo-graticule"
      ? "地理 · 地球与经纬网"
      : SUBJECT_NAMES[e.subject] ?? e.subject;
  subject.dataset.subject = e.subject;
  el("dock-title").textContent = e.name === "phy-optics" ? "光与成像" : e.title;
  el("dock-desc").textContent = e.desc;
  el("museum-enter").setAttribute("href", "#" + e.name);
  const isOptics = e.name === "phy-optics";
  experimentPanel.hidden = false;
  expOptics.hidden = !isOptics;
  expMotion.hidden = isOptics;
  if (!isOptics) {
    expNote.textContent = e.hint;
  }
  document.body.dataset.subject = e.subject;
}

function renderRail() {
  const list = visibleExhibits();
  if (!list.some((e) => e.name === selectedName)) selectedName = list[0].name;
  rail.replaceChildren(
    ...list.map((e, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rail-item";
      btn.dataset.exhibit = e.name;
      btn.dataset.subject = e.subject;
      btn.dataset.label = `${String(idx + 1).padStart(2, "0")} ${e.name === "phy-optics" ? "光与成像" : e.title}`;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-label", e.title);
      btn.title = e.title;
      btn.tabIndex = e.name === selectedName ? 0 : -1;
      const sel = String(e.name === selectedName);
      btn.setAttribute("aria-current", sel);
      btn.setAttribute("aria-selected", sel);
      btn.innerHTML = `<span class="rail-dot"></span><span class="rail-text"><strong>${e.title}</strong><code>&lt;${e.tag}&gt;</code></span>`;
      return btn;
    }),
  );
  updateDock();
  rail
    .querySelector<HTMLButtonElement>('[aria-current="true"]')
    ?.scrollIntoView({ inline: "center", block: "nearest" });
}

function syncHallTabs() {
  hallButtons.forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.hall === currentHall)),
  );
}

function syncModeButtons() {
  modeButtons.forEach(([mode, button]) =>
    button.setAttribute("aria-pressed", String(mode === viewMode)),
  );
}

function syncTourButton() {
  tourButton.dataset.playing = String(tourPlaying);
  el("museum-tour-label").textContent = tourPlaying ? "暂停导览" : "自动导览";
}

function syncMotionButton() {
  motionButton.dataset.playing = String(motionPlaying);
  el("museum-motion-label").textContent = motionPlaying ? "暂停动态" : "继续动态";
}

function syncFocalButtons() {
  focalButtons.forEach((button) =>
    button.setAttribute("aria-pressed", String(Number(button.dataset.focalLength) === focalLength)),
  );
  el("focal-value").textContent = `${focalLength} cm`;
}

function syncMotionRateButtons() {
  motionRateButtons.forEach((button) =>
    button.setAttribute("aria-pressed", String(Number(button.dataset.motionRate) === motionRate)),
  );
  el("motion-rate-value").textContent = `${motionRate.toFixed(1)}×`;
}

function focusRailItem(name: string) {
  const item = rail.querySelector<HTMLButtonElement>(`[data-exhibit="${name}"]`);
  if (!item) return;
  item.scrollIntoView({ inline: "center", block: "nearest" });
  item.focus({ preventScroll: true });
}

function stopTour() {
  tourPlaying = false;
  syncTourButton();
  activeMuseum?.setTourPlaying?.(false);
}

function selectExhibit(name: string, focusScene: boolean, focusRail = false) {
  const e = museumCatalog.find((x) => x.name === name);
  if (!e) return;
  if (currentHall !== "all" && e.subject !== currentHall) {
    currentHall = "all";
    syncHallTabs();
  }
  selectedName = name;
  renderRail();
  if (focusScene) activeMuseum?.focusByName(name);
  if (focusRail) focusRailItem(name);
}

function stepExhibit(dir: number) {
  stopTour();
  const list = visibleExhibits();
  const idx = list.findIndex((e) => e.name === selectedName);
  const next = list[(idx + dir + list.length) % list.length];
  selectExhibit(next.name, true);
}

function changeViewMode(mode: ViewMode) {
  stopTour();
  viewMode = mode;
  syncModeButtons();
  activeMuseum?.setViewMode?.(mode);
}

function changeTourPlaying(playing: boolean) {
  if (playing && viewMode !== "curated") {
    viewMode = "curated";
    syncModeButtons();
    activeMuseum?.setViewMode?.("curated");
  }
  tourPlaying = playing;
  syncTourButton();
  activeMuseum?.setTourPlaying?.(playing);
}

function changeMotionPlaying(playing: boolean) {
  motionPlaying = playing;
  syncMotionButton();
  activeMuseum?.setMotionPlaying?.(playing);
}

function changeFocalLength(value: number) {
  if (!FOCAL_LENGTHS.includes(value as FocalLength)) return;
  stopTour();
  focalLength = value as FocalLength;
  syncFocalButtons();
  activeMuseum?.setFocalLength?.(focalLength);
}

function changeMotionRate(rate: number) {
  if (!Number.isFinite(rate)) return;
  motionRate = rate;
  syncMotionRateButtons();
  activeMuseum?.setMotionRate?.(motionRate);
}

hallButtons.forEach((btn) =>
  btn.addEventListener("click", () => {
    stopTour();
    currentHall = (btn.dataset.hall ?? "all") as "all" | Hall;
    syncHallTabs();
    renderRail();
    activeMuseum?.teleportZone(currentHall === "all" ? "center" : currentHall);
  }),
);
rail.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-exhibit]");
  if (!btn?.dataset.exhibit) return;
  stopTour();
  selectExhibit(btn.dataset.exhibit, true, true);
});
rail.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const target = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-exhibit]");
  if (!target?.dataset.exhibit) return;
  const list = visibleExhibits();
  const index = list.findIndex((item) => item.name === target.dataset.exhibit);
  if (index < 0) return;
  let nextIndex = index;
  if (event.key === "ArrowLeft") nextIndex = (index - 1 + list.length) % list.length;
  else if (event.key === "ArrowRight") nextIndex = (index + 1) % list.length;
  else if (event.key === "Home") nextIndex = 0;
  else if (event.key === "End") nextIndex = list.length - 1;
  else return;
  event.preventDefault();
  stopTour();
  selectExhibit(list[nextIndex].name, true, true);
});
el("museum-next").addEventListener("click", () => stepExhibit(1));
el("museum-prev").addEventListener("click", () => stepExhibit(-1));
el("museum-reset").addEventListener("click", () => {
  stopTour();
  currentHall = "all";
  syncHallTabs();
  selectedName = museumCatalog[0].name;
  renderRail();
  activeMuseum?.resetView();
});
el("museum-zoom-in").addEventListener("click", () => {
  stopTour();
  activeMuseum?.zoomBy(1);
});
el("museum-zoom-out").addEventListener("click", () => {
  stopTour();
  activeMuseum?.zoomBy(-1);
});
modeButtons.forEach(([mode, button]) =>
  button.addEventListener("click", () => changeViewMode(mode)),
);
tourButton.addEventListener("click", () => changeTourPlaying(!tourPlaying));
motionButton.addEventListener("click", () => changeMotionPlaying(!motionPlaying));
focalButtons.forEach((button) =>
  button.addEventListener("click", () =>
    changeFocalLength(Number(button.dataset.focalLength)),
  ),
);
motionRateButtons.forEach((button) =>
  button.addEventListener("click", () =>
    changeMotionRate(Number(button.dataset.motionRate)),
  ),
);
el("museum-sound")?.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  const btn = el("museum-sound");
  btn.setAttribute("aria-pressed", String(soundEnabled));
  btn.style.opacity = soundEnabled ? "1" : "0.45";
  activeMuseum?.setSoundEnabled?.(soundEnabled);
});
el("museum-fullscreen").addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    // Fullscreen can be denied by an embedded host; the museum remains usable inline.
  }
});
document.addEventListener("fullscreenchange", () => {
  el("museum-fullscreen").setAttribute("aria-pressed", String(!!document.fullscreenElement));
  el("museum-fullscreen").title = document.fullscreenElement ? "退出全屏" : "全屏";
  el("museum-fullscreen").setAttribute("aria-label", document.fullscreenElement ? "退出全屏" : "全屏");
});
reducedMotionQuery.addEventListener("change", (event) => {
  if (event.matches && motionPlaying) changeMotionPlaying(false);
});

async function openMuseum() {
  if (activeMuseum) return;
  const host = el("museum-canvas");
  host.replaceChildren();
  try {
    const { ScienceMuseum3D } = await import("./museum-3d.ts");
    if (el("gallery").hidden || activeMuseum) return;
    activeMuseum = new ScienceMuseum3D(host, {
      onSelect: (ex) => {
        focusSmartboardNav?.setAttribute("aria-pressed", "false");
        if (ex) selectExhibit(ex.name, false);
      },
      onTourChange: (playing) => {
        tourPlaying = playing;
        syncTourButton();
      },
      onScreenChange: (ch, focused) => {
        syncSmartboardUI(ch.id, focused);
      },
      onNearbyChange: (nearby) => {
        const prompt = document.getElementById("roam-prompt");
        if (!prompt) return;
        if (nearby) {
          prompt.textContent = `按 E 聚焦：${nearby.title}（Shift 快走 · 滚轮可切第一人称）`;
          prompt.hidden = false;
        } else {
          prompt.hidden = true;
        }
      },
    });
    activeMuseum.setCovered(Boolean(!indexDrawer?.hidden || document.querySelector('dialog[open]')));
    const restoreName = selectedName;
    if (currentHall !== "all") activeMuseum.teleportZone(currentHall);
    if (restoreName === museumCatalog[0].name && currentHall === "all") {
      activeMuseum.resetView();
    } else {
      activeMuseum.focusByName(restoreName);
    }
    activeMuseum?.setViewMode?.(viewMode);
    activeMuseum?.setTourPlaying?.(tourPlaying);
    activeMuseum?.setMotionPlaying?.(motionPlaying);
    activeMuseum?.setMotionRate?.(motionRate);
    activeMuseum?.setFocalLength?.(focalLength);
    activeMuseum?.setSoundEnabled?.(soundEnabled);
  } catch {
    host.textContent = "3D 科学剧场需要 WebGL 支持。";
  }
}

syncHallTabs();
syncModeButtons();
syncTourButton();
syncMotionButton();
syncMotionRateButtons();
syncFocalButtons();
renderRail();
void route();

const navigateWithTransition = () => {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void | Promise<void>) => {
      ready?: Promise<unknown>;
      finished?: Promise<unknown>;
    };
  };
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (doc.startViewTransition && !reduced) {
    const vt = doc.startViewTransition(() => route());
    vt?.ready?.catch(() => {});
    vt?.finished?.catch(() => {});
  } else {
    void route();
  }
};
window.addEventListener("hashchange", navigateWithTransition);
