import { experiments } from "./packages/chemistry/src/kernels";
import { pilotStep } from "./pilot";

const sources: Record<string, string> = {
  signal: "粤教必修1 1.2",
  sorter: "粤教必修1 6.2",
  expression: "粤教必修1 4.1",
  branch: "粤教必修1 4.3",
  loop: "粤教必修1 4.4",
  "linked-analysis": "粤教必修1 5.4",
  clustering: "粤教必修1 5.3",
  association: "高中选修3",
  cleaning: "粤教必修1 5.2",
  "stream-sampling": "粤教必修1 5.1",
  pathfinding: "粤教必修1 3.1",
  sequence: "粤教必修1 4.2",
  flowchart: "粤教必修1 3.2",
  encoding: "初中7 数据与编码",
  binary: "小学4 / 初中7",
  structures: "高中选修1",
  "control-loop": "小学5–6 / 初中8",
  security: "高中必修2 第3章",
  "qa-rules": "粤教必修1 6.1",
  parameter: "课标通用基础件",
  playback: "课标通用基础件",
  "sort-search": "高中选修1 第3章",
  network: "高中必修2 第3章",
  "logic-cpu": "高中必修2 第2章",
  knn: "粤教必修1 5.3",
  waveform: "课标通用基础件",
  scatter: "课标通用基础件",
  "record-table": "课标通用基础件",
  "math-fraction": "数学 · 数与运算",
  "phy-lever": "物理 · 简单机械",
  "math-transform": "数学 · 图形运动",
  "phy-buoyancy": "物理 · 浮力",
  "sci-heat": "科学 · 热传递与热平衡",
  "math-cylinder": "数学 · 圆柱",
  "math-section": "数学 · 立体几何",
  "tech-crank": "通用技术 · 运动转换",
  "phy-field": "物理 · 电流的磁效应",
  "math-cone": "数学",
  "phy-pendulum": "物理",
  "tech-gears": "通用技术",
  "math-blocks": "数学 · 观察物体",
  "geo-contour": "地理 · 地形判读",
  "geo-graticule": "地理 · 经纬网",
  "geo-seasons": "地理 · 地球运动",
  "phy-wave": "物理 · 机械波",
  "phy-forces": "物理 · 相互作用",
  recursion: "高中选修1 · 递归",
  "sci-foodweb": "科学 · 食物网",
  "math-sampling": "数学 · 概率统计",
  "math-simpson": "数学 · 统计决策",
  "math-function": "数学 · 函数与导数",
  "tech-structure": "通用技术 必修2 第1单元",
  "tech-workflow": "通用技术 必修2 第2单元",
  "phy-kinematics": "物理 机械运动 / 必修1",
  "phy-circuit": "物理 欧姆定律 / 必修3",
  "phy-optics": "物理 透镜 / 选修1",
  "sci-circuit": "科学 · 简单电路",
  "sci-moon": "科学 · 地球与宇宙",
  "sci-shadow": "科学 · 光与影",
  "tech-system": "通用技术 · 系统分析",
  "tech-control": "通用技术 · 控制与反馈",
  "geo-climate": "地理 · 气候判读",
  "geo-wind": "地理 · 季风与地形雨",
  "geo-plate": "地理 · 板块运动",
};

const examples: Record<string, [string, string, string]> = {
  signal: [
    "先分清连续波形、采样点和量化阶梯。",
    "采样时刻相同，量化后的幅值一定等于原值吗？",
    "比较采样值和量化值，找出误差。",
  ],
  sorter: [
    "观察传送带、传感器和夹爪的位置。",
    "如果传送带加速，夹爪按原时间闭合还抓得住吗？",
    "观察物体经过传感器到夹爪闭合之间的位移。",
  ],
  expression: [
    "先按运算优先级预测表达式的结果。",
    "哪两个操作数会先参与计算？",
    "顺着树向上看，子表达式的值会代入哪一步？",
  ],
  branch: [
    "先给出输入，再判断条件的真假。",
    "条件成立时，另一个分支还会执行吗？",
    "用高亮路径核对预测，区分跳过和执行。",
  ],
  loop: [
    "记录循环开始时的变量。",
    "下一步会改变哪个变量？",
    "找到一次完整迭代，观察何时退出循环。",
  ],
  "linked-analysis": [
    "记下全部记录的数量。",
    "选中一组点后，表格与汇总值应该如何变化？",
    "对照散点、汇总和原始记录，核实选中范围。",
  ],
  clustering: [
    "先标出初始中心与各个样本的距离。",
    "样本按最近中心分组后，中心会向哪里移动？",
    "比较两次分组结果，观察中心是否还会移动。",
  ],
  association: [
    "先找出同时购买甲和乙的记录。",
    "计算甲推出乙的置信度时，分母该选哪些记录？",
    "交换前件与后件，比较分母及置信度。",
  ],
  cleaning: [
    "先检查原始记录，找出空值和重复项。",
    "删掉缺失值会影响哪些记录？",
    "回查来源，确认保留下来的记录和处理理由。",
  ],
  "stream-sampling": [
    "记录输入速度和单位时间的处理能力。",
    "如果输入快于处理，所有数据都能保留吗？",
    "比较不同采样方式保留的数据和统计偏差。",
  ],
  pathfinding: [
    "从 A 出发，起点代价为零。",
    "已知直达 C 的代价为 9，经过 B 会更省吗？",
    "比较新路线和已有代价，只在更小时更新。",
  ],
  sequence: [
    "注意两个输入的类型。",
    "字符串 12 和 3 使用加号会得到 15 吗？",
    "比较字符串拼接和转换为整数后的加法。",
  ],
  flowchart: [
    "从起点沿箭头追踪变量。",
    "循环条件第一次不成立时，应该走哪个出口？",
    "对照累加值和判断条件，定位循环出口。",
  ],
  encoding: [
    "先观察汉字“中”的 UTF-8 字节序列。",
    "一个汉字一定只占一个字节吗？",
    "对照字节数与字符数，解释解码结果。",
  ],
  binary: [
    "观察十进制 42 的各位权值和偶校验位。",
    "传输中翻转一位后，1 的总数还会是偶数吗？",
    "再看两位翻转，为何校验通过也可能有错误？",
  ],
  structures: [
    "先确认栈底和栈顶的位置。",
    "如果再压入一个元素，下次会弹出谁？",
    "对照每步的栈顶位置，核实后进先出的顺序。",
  ],
  "control-loop": [
    "先比较目标温度和传感器读数。",
    "测量值在阈值附近波动，开关会怎样变化？",
    "统计开关次数，思考怎样减少频繁切换。",
  ],
  security: [
    "记录原文对应的摘要和验签结果。",
    "只改一个字符，原来的签名还能通过验证吗？",
    "对照摘要和验签状态，解释数据完整性。",
  ],
  "qa-rules": [
    "圈出问句中的关键条件。",
    "只匹配到部分条件就能给出确定答案吗？",
    "检查命中规则及证据，讨论何时应当拒答。",
  ],
  parameter: [
    "增益范围为 0 到 2，每步增加 0.1。",
    "从零开始，前进几步会到 1？",
    "核对步数和增益，注意端点也算一个取值。",
  ],
  playback: [
    "将 12 帧看作 12 个离散状态。",
    "从第一帧走到最后一帧需要前进几次？",
    "逐步核对帧号，区分状态数与切换次数。",
  ],
  "sort-search": [
    "从左到右观察相邻两项的大小。",
    "比较高亮的两个数。升序排列时，它们需要交换吗？",
    "跟踪较大的数。一轮结束后它会移动到哪里？",
  ],
  network: [
    "先观察域名如何解析为目标 IP。",
    "根据子网判断，分片下一跳应该发给谁？",
    "跟踪分片所在节点，观察每次转发时 TTL 的变化。",
  ],
  "logic-cpu": [
    "取指时，观察 PC 和指令寄存器的变化。",
    "译码后，ALU 将用哪两个数做什么运算？",
    "核对运算结果和写回的寄存器。",
  ],
  knn: [
    "先数一数距离最近的三个样本各属于哪一类。",
    "此时两个近邻各投一票，怎样打破平局？",
    "比较样本分布和待测点位置，解释分类结果的变化。",
  ],
  waveform: [
    "观察第一个采样点的时间和幅值。",
    "每秒采样 32 次，相邻采样点相隔多少秒？",
    "对照游标和时间读数，验证相邻采样点相隔 1/32 秒。",
  ],
  scatter: [
    "在散点图上拖拽框选多个数据点。",
    "观察被选中点的稳定记录 ID 与高亮状态是如何对应的？",
    "用方向键逐步移动焦点，对比框选与单点定位。",
  ],
  "record-table": [
    "浏览表格中的稳定记录 ID 与各字段数值。",
    "点击任意一行后，如何通过稳定记录 ID 追踪选中状态？",
    "对比行选择与联动分析台中的散点定位关系。",
  ],
  "math-fraction": [
    "两条纸带同样长，先找出每条中的一份。",
    "分子都是 1 时，分的份数越多，每份会怎样变化？",
    "让两条涂色部分一样长，写出两种不同的分数。",
  ],
  "phy-lever": [
    "找出支点，读出左右两侧的力和力臂。",
    "保持两边的力相等，只把右侧挂点移远，哪端会下降？",
    "把一侧的力臂加倍，怎样改变该侧的力才能保持原来的力矩？",
  ],
  "math-transform": [
    "观察方格纸上的原图、旋转中心与对应顶点连线。",
    "同样的图形和角度，换一个旋转中心，像的位置会一样吗？",
    "核对旋转和平移前后三个图形的面积，它们始终相等。",
  ],
  "phy-buoyancy": [
    "读出物体重力、排开体积与弹簧测力计示数。",
    "物体完全浸没后继续下放，浮力还会继续增大吗？",
    "换成盐水再比较浮力条，浮力大小由哪些量决定？",
  ],
  "sci-heat": [
    "先预测铜、铝、木三块谁升温快，最终谁温度高。",
    "播放到 1 分钟，铜块领先说明什么？能说明它最终更热吗？",
    "播放到 30 分钟，核对三块温度都趋近同一环境温度。",
  ],
  "math-section": [
    "先数切平面穿过几条棱，在正投影中找到对应顶点。",
    "移动或转动切平面，截面的边数会怎样变化？",
    "观察正六边形截面，找出正方体六个面与截面的交线。",
  ],
  "tech-crank": [
    "找到固定转轴和滑块的两个行程端点。",
    "曲柄转过 90° 时，滑块正好走过一半行程吗？",
    "观察斜连杆沿导轨的投影，比较滑块在两个半程中的位移。",
  ],
  "phy-field": [
    "从导线上方观察电流方向，沿圆形磁感线找到测点。",
    "反转电流，测点的磁场方向和大小各有什么变化？",
    "保持电流不变，让测点远离导线，比较两处磁场强弱。",
  ],
  "math-cone": [
    "量出高、底面半径和母线长，观察剪口的位置。",
    "展平后的扇形半径等于圆锥的高，还是母线长？",
    "核对扇形弧长与底面周长，再用两个面积算出总表面积。",
  ],
  "phy-pendulum": [
    "记下摆长、摆球质量和释放时的高度。",
    "摆球从最高点摆向最低点，动能和重力势能各怎样改变？",
    "找到摆球下次回到同一侧最高点的时刻，比较它与周期读数。",
  ],
  "tech-gears": [
    "读出两轮齿数，找到主动轮上的标记。",
    "主动轮转过四分之一圈，从动轮也会转过四分之一圈吗？",
    "加入惰轮，比较从动轮的转速大小和转向分别发生了什么变化。",
  ],
  "math-cylinder": [
    "找到两个全等的圆和连接它们的侧面。",
    "沿橙色母线剪开，展开后的矩形哪一边等于底面周长？",
    "对照长方形和两个圆，说明为什么总表面积还要加两个底面积。",
  ],
  "math-blocks": [
    "观察积木原物与正、侧、俯三个方向的投影。",
    "移走一个被遮挡的后排方块，正视图会变吗？俯视图呢？",
    "核对三个视图的格数都不超过方块总数。",
  ],
  "geo-contour": [
    "读出剖面两端的高程与真实坡度。",
    "把等高距从 100 m 改成 200 m，真实坡度变了吗？",
    "等高线变密一定代表坡更陡吗？结合等高距判断。",
  ],
  "geo-graticule": [
    "读出标记点与对照点的经纬度和半球。",
    "179°E 与 179°W 的直接差是 358°，最小经度差是多少？",
    "核对最小经度差跨 180° 经线计算为 2°。",
  ],
  "geo-seasons": [
    "比较同一夏至日北纬 40° 与南纬 40° 的昼长。",
    "季节是因为夏天地球离太阳更近吗？南北半球会同时进入夏季吗？",
    "切换直立地轴，核对赤纬为 0 时各纬度昼夜接近 12 小时。",
  ],
  "phy-wave": [
    "固定观察 x=1 m 的质点，拖动时间看它的位置变化。",
    "波形向右传播时，质点也会跟着向右移动吗？",
    "切换 180° 相位差，观察两列波各自存在而合位移为 0 的反相相消。",
  ],
  "phy-forces": [
    "先读出重力沿斜面分量与最大静摩擦。",
    "倾角增大时，静摩擦一直等于 μsN 吗？超过临界角后该用哪个公式？",
    "比较临界角两侧：静止时摩擦等于下滑分量，滑动后改为 μkN。",
  ],
  recursion: [
    "从第一次调用开始，观察递归树和调用栈如何同步增长。",
    "父调用在子调用尚未返回时会先完成吗？基例起到了什么作用？",
    "切换到 fib(4)，核对结果为 3 但总调用数是 9，而不是只调用 3 次。",
  ],
  "sci-foodweb": [
    "数一数从生产者到追踪终点共有几条能量路径。",
    "移除一条捕食关系，捕食者还有其他食物来源吗？",
    "移除一个生产者，依赖它的路径会怎样变化？",
  ],
  "math-sampling": [
    "先观察前 5 次小样本的均值波动区间。",
    "均匀抽样下，样本量增大后累计均值如何逼近总体均值？",
    "切换到偏置抽样反例，观察增大样本量是否仍系统性偏高。",
  ],
  "math-simpson": [
    "先对比甲组和乙组内部方案 A 与方案 B 的胜率。",
    "两组都是 A 更优，为什么加权合并后却变成方案 B 反超？",
    "切换到均衡权重对照，验证权重失衡才是反转根因。",
  ],
  "math-function": [
    "观察二次函数在驻点 x₀=1 处的切线斜率与区间极小值。",
    "拖动切点 x₀ 滑块，导数正负与函数局部单调性有什么对应关系？",
    "切换到正弦函数，观察参数 a/b/c 对振幅与周期的变换。",
  ],
  "tech-structure": [
    "先观察窄底座高重心四边形框架在 30° 倾角下的倾倒与剪切变形。",
    "切换为三角形桁架，对角斜拉杆如何消除了剪切变形？",
    "加宽支撑面至 100 cm，验证重心垂线落回支撑面后恢复稳定。",
  ],
  "tech-workflow": [
    "观察并行流程的总工期与关键路径 T1 → T2 → T4。",
    "把非关键工序 T3 从 3 分钟缩短到 1 分钟，总工期变了吗？",
    "对比串行流程 22 分钟，体会并行优化对缩短工期的决定作用。",
  ],
  "phy-kinematics": [
    "观察初速度 8 m/s、加速度 -2 m/s² 的 x-t 与 v-t 图像联动。",
    "当 t=4 s 速度降为 0 时，加速度也同时变成 0 了吗？",
    "继续走到 t=8 s，比较位移归零与总路程 32 m 的差异。",
  ],
  "phy-circuit": [
    "闭合电路内阻 r=4 Ω 时，观察 R1=4 Ω 对应的输出功率。",
    "如果把外电阻 R1 从 4 Ω 继续增大到 20 Ω，输出功率会变得更大吗？",
    "切换至并联拓扑，验证总电阻严格小于任一支路电阻。",
  ],
  "phy-optics": [
    "观察物距 u=20 cm、焦距 f=10 cm 时的倒立等大实像光路。",
    "如果把下半个凸透镜遮住，光屏上是不是只能看到半个像？",
    "将物距调到 u=f=10 cm，观察出射光平行不成像的临界状态。",
  ],
  "sci-circuit": [
    "观察电池、开关与两条并联支路的连接状态。",
    "断开支路 2 或接入绝缘体时，支路 1 的灯泡还会亮吗？",
    "对比正常闭合与电源短路时的电流路径和灯泡状态。",
  ],
  "sci-moon": [
    "新月时月球在向阳一侧，从地球看，亮面朝向哪里？",
    "月球向前走到上弦时，右边的亮面会变大还是变小？",
    "比较上弦与下弦。两次都只看到一半亮面，亮边方向相反。",
  ],
  "sci-shadow": [
    "观察光源高度角、方位角与标杆影子的关系。",
    "太阳高度角越高时，影长和影子方向分别会怎样变化？",
    "验证影子指向与太阳所在的水平方位相反。",
  ],
  "tech-system": [
    "查看串联节点与各子系统的负载评分。",
    "如果某个串联节点归零或局部严重过载，整体系统会怎样？",
    "对比均衡优化前后系统的整体可靠性变化。",
  ],
  "tech-control": [
    "对比开环控制与闭环负反馈控制的响应曲线。",
    "加入外部干扰时，开环与闭环系统哪一个能回到目标值？",
    "观察正反馈导致发散失控与负反馈收敛的差异。",
  ],
  "geo-climate": [
    "读取气温曲线与降水量柱状图的关键月份数值。",
    "最冷月均温低于 0℃ 且雨热同期时，对应哪类气候？",
    "结合降水季节分配特征完成气候类型判读。",
  ],
  "geo-wind": [
    "观察冬季与夏季海陆气压中心的分布差异。",
    "风从海洋吹向陆地遇到山脉时，迎风坡与背风坡降水有何不同？",
    "对比冬夏风向反转与地形雨雨影区形成机制。",
  ],
  "geo-plate": [
    "观察挤压边界与张裂边界的地壳运动方向。",
    "板块挤压碰撞与张裂拉伸分别会形成哪些典型地貌？",
    "对比板块边界带与板块内部的地震火山风险差异。",
  ],
};

type Player = HTMLElement & {
  mode: string;
  frame: number;
  playing: boolean;
  pause(): void;
  play(): void;
  seek(frame: number): void;
};

export function bindLesson(
  name: string,
  title: string,
  component: HTMLElement,
  input: { data: object; config: object },
) {
  const get = (id: string) => document.getElementById(id)!;
  const teach = get("teach");
  const chemistry=experiments[name as keyof typeof experiments];
  const notes = chemistry ? ["观察实验开始时的装置。",chemistry.question,"改变一个条件，比较实验结果。"] : examples[name];
  teach.hidden = !notes;
  if (!notes) return;
  const player = component as Player;
  const room = get("classroom");
  const lesson = get("lesson");
  const card = get("lesson-card");
  const full = get("lesson-full");
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let running = false;
  let asked = false;
  const siblings = Array.from(room.parentElement!.children).filter(
    (node): node is HTMLElement =>
      node instanceof HTMLElement && node !== room && !node.inert,
  );
  function update() {
    if (lesson.hidden) return;
    if (player.mode !== "demo") running = false;
    const step = running
      ? pilotStep(name, player, player.frame, input.data)
      : undefined;
    const atStop = running && player.frame === (step?.stop ?? 1);
    const question = atStop && !asked;
    get("lesson-track").hidden = get("lesson-review").hidden = !step;
    get("lesson-answer").hidden = true;
    if (step) {
      get("lesson-phase").textContent =
        step.title + "　" + (player.frame + 1) + " / " + step.total;
      Object.assign(get("lesson-progress"), {
        max: step.total,
        value: player.frame + 1,
      });
      get("lesson-result").querySelector("strong")!.textContent = step.result;
      get("lesson-result").querySelector("span")!.textContent = step.caption;
      get("lesson-answer").textContent = step.answer;
      get("lesson-reveal").hidden = !atStop;
      get("lesson-back").hidden = atStop;
      get("lesson-end").hidden = player.frame === step.total - 1;
    }
    if (question) {
      player.pause();
      asked = true;
    }
    card.toggleAttribute("data-question", atStop);
    card.textContent = running
      ? step
        ? atStop
          ? step.question
          : notes[player.frame < step.stop ? 0 : 2]
        : "第 " +
          (player.frame + 1) +
          " 步 · " +
          notes[Math.min(player.frame, 2)]
      : "载入例题将重置当前实验。播放到关键步骤时会暂停提问。";
  }
  get("lesson-reveal").addEventListener(
    "click",
    () => {
      player.pause();
      get("lesson-answer").hidden = false;
      get("lesson-reveal").hidden = true;
      room.focus();
    },
    options,
  );
  for (const id of ["lesson-back", "lesson-end"]) {
    get(id).addEventListener(
      "click",
      () => {
        const step = pilotStep(name, player, player.frame, input.data);
        if (!step) return;
        player.pause();
        player.seek(id === "lesson-back" ? step.stop : step.total - 1);
        room.focus();
      },
      options,
    );
  }
  function start() {
    player.pause();
    running = false;
    const data =
      name === "logic-cpu" ? { ...input.data, tab: "cpu" } : input.data;
    Object.assign(player, {
      input: { ...input, data, config: { ...input.config, mode: "demo" } },
    });
    player.seek(0);
    running = true;
    asked = false;
    update();
    room.focus();
  }
  function close() {
    if (lesson.hidden) return;
    player.pause();
    if (document.fullscreenElement === room) void document.exitFullscreen();
    room.classList.remove("active");
    player.removeAttribute("data-classroom");
    siblings.forEach((node) => (node.inert = false));
    lesson.hidden = true;
    teach.focus();
  }
  teach.addEventListener(
    "click",
    () => {
      player.pause();
      running = false;
      siblings.forEach((node) => (node.inert = true));
      room.classList.add("active");
      player.toggleAttribute("data-classroom", true);
      lesson.hidden = false;
      get("lesson-title").textContent = sources[name]
        ? `${title} · ${sources[name]}`
        : title;
      full.hidden = !document.fullscreenEnabled;
      update();
      room.focus();
      room.scrollTop = 0;
    },
    options,
  );
  get("lesson-start").addEventListener("click", start, options);
  get("lesson-close").addEventListener("click", close, options);
  full.addEventListener(
    "click",
    async () => {
      try {
        if (document.fullscreenElement === room)
          await document.exitFullscreen();
        else await room.requestFullscreen();
      } catch {
        full.textContent = "全屏不可用";
      }
      if (!lesson.hidden) room.focus();
    },
    options,
  );
  document.addEventListener(
    "fullscreenchange",
    () => {
      full.textContent =
        document.fullscreenElement === room ? "退出全屏" : "全屏";
    },
    options,
  );
  player.addEventListener("edu:change", update, options);
  room.addEventListener(
    "keydown",
    (e) => {
      if (
        lesson.hidden ||
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.isComposing
      )
        return;
      if (e.key === "Escape" && !document.fullscreenElement) return close();
      if (
        e
          .composedPath()
          .some(
            (x) =>
              x instanceof HTMLElement &&
              x.matches(
                "input,select,textarea,button,a,[contenteditable],[role=slider]",
              ),
          )
      )
        return;
      if (!running || ![" ", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      if (e.key === " ") {
        if (!e.repeat) {
          if (player.playing) player.pause();
          else player.play();
        }
      } else {
        player.pause();
        player.seek(player.frame + (e.key === "ArrowLeft" ? -1 : 1));
      }
    },
    options,
  );
  return () => {
    close();
    controller.abort();
    teach.hidden = true;
  };
}
