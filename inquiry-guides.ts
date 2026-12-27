export type InquirySubject =
  | "it"
  | "math"
  | "physics"
  | "tech"
  | "chemistry"
  | "science"
  | "geography";

export type InquiryGrade = "primary" | "junior" | "senior";

export interface InquiryStep {
  component: string;
  title: string;
  action: string;
  evidence: string;
}

export interface InquiryGuide {
  id: string;
  title: string;
  summary: string;
  question: string;
  subjects: readonly InquirySubject[];
  grades: readonly InquiryGrade[];
  steps: readonly InquiryStep[];
  takeaway: string;
}

export interface InquiryProgress {
  completed: number;
  total: number;
  percent: number;
}

export const INQUIRY_SUBJECT_NAMES: Record<InquirySubject, string> = {
  it: "信息科技",
  math: "数学",
  chemistry: "化学",
  physics: "物理",
  tech: "通用技术",
  science: "科学",
  geography: "地理",
};

export const INQUIRY_GRADE_NAMES: Record<InquiryGrade, string> = {
  primary: "小学",
  junior: "初中",
  senior: "高中",
};

export const INQUIRY_GUIDES: readonly InquiryGuide[] = [
  {
    id: "earth-light",
    title: "阳光、昼夜与月相",
    summary:
      "从公转位置到地面影长，再到月面明暗，追踪同一束阳光在不同尺度上的结果。",
    question: "为什么太阳高度、昼夜长短和月相并不是同一回事？",
    subjects: ["geography", "science"],
    grades: ["junior"],
    steps: [
      {
        component: "geo-seasons",
        title: "先固定地轴，再改变公转位置",
        action:
          "保持地轴倾角，分别切到夏至与冬至，读取 40°N 的昼长与正午太阳高度。",
        evidence: "地轴指向不变，昼夜长短仍随公转位置变化。",
      },
      {
        component: "sci-shadow",
        title: "同一天里，太阳高度改变影长",
        action:
          "把太阳高度从 25° 调到 80°，比较同一根标杆的影长，再改变太阳方位。",
        evidence: "太阳越高，影子越短；影子指向与太阳的水平方位相反。",
      },
      {
        component: "sci-moon",
        title: "换到地月系统，判断亮面朝向",
        action:
          "依次停在朔、上弦、望、下弦，同时观察轨道上的受光面和地球看到的月面。",
        evidence:
          "上弦右半亮，下弦左半亮；月相由日、地、月相对位置决定。",
      },
    ],
    takeaway:
      "季节由公转与地轴倾角决定，影长由太阳高度决定，月相由地月相对位置决定。它们共享光源，却不是同一种变化。",
  },
  {
    id: "data-evidence",
    title: "从样本到结论",
    summary:
      "把采样、系统偏差与分组权重放在同一条证据链上，检查一个数字何时可信。",
    question: "样本更多、平均值更漂亮，结论就更可靠吗？",
    subjects: ["it", "math"],
    grades: ["junior", "senior"],
    steps: [
      {
        component: "signal",
        title: "先检查信息有没有在入口丢失",
        action:
          "保持采样率 8 Hz，对比 2 Hz 与 10 Hz 信号的重建结果和码字。",
        evidence:
          "超过采样定理范围的频率会混叠成低频；曲线看似连续不代表信息完整。",
      },
      {
        component: "math-sampling",
        title: "增加样本，能否消除系统偏差",
        action:
          "样本量设为 120，先切换均匀与偏置采样，再增大样本量，对比样本均值和总体均值 60。",
        evidence:
          "个体增多会减小随机波动，但系统性偏置不会随样本量自动消失。",
      },
      {
        component: "math-simpson",
        title: "合并分组，结论为何可能反转",
        action:
          "先分别比较甲、乙两组的 A/B 方案胜率，再比较合并后的总胜率。",
        evidence:
          "组内一致的结论可能在合并后反转，因为两组的样本量权重不同。",
      },
    ],
    takeaway:
      "先确认采样是否无偏，再检查合并口径与权重。更大的样本或更整齐的数字，也可能支持错误结论。",
  },
  {
    id: "circuit-feedback",
    title: "电路、测量与反馈",
    summary:
      "先检查回路，再用电表和导线周围的磁场判断电流变化，最后观察反馈系统对扰动的响应。",
    question: "怎样知道电流变了？测得变化后，系统怎样回到目标？",
    subjects: ["science", "physics", "tech"],
    grades: ["junior", "senior"],
    steps: [
      {
        component: "sci-circuit",
        title: "先确认负载是否有完整回路",
        action:
          "依次接入铜片与橡皮，切换串联、并联，并断开支路 2，最后试一次短接。",
        evidence:
          "绝缘体形成断路，并联支路可独立工作，短接会绕过用电器并触发告警。",
      },
      {
        component: "phy-circuit",
        title: "把电流、电压和功率放回同一回路",
        action:
          "保持电源电动势 12 V 与内阻 4 Ω，改变外电阻，记录电流、路端电压和输出功率。",
        evidence:
          "输出功率在外电阻等于内阻时最大，电流最大时输出功率并不最大。",
      },
      {
        component: "phy-field",
        title: "在导线旁读出电流的方向",
        action: "保持测点位置不动，反转相同大小的电流。再断开电流，比较磁场方向和读数。",
        evidence: "电流反向，导线产生的磁场也反向，大小不变。电流为零时，这部分磁场消失。",
      },
      {
        component: "tech-control",
        title: "加入扰动，比较开环与正负反馈",
        action:
          "保持在 +20 扰动下，在开环、闭环负反馈和正反馈之间切换，观察稳态偏差。",
        evidence:
          "负反馈把输出拉回目标，正反馈会放大偏差，开环无法自动抵消扰动。",
      },
    ],
    takeaway:
      "电表和导线周围的磁场都能反映电流变化。要自动校正偏差，还需要把测量结果反馈给控制器。",
  },
  {
    id: "force-balance",
    title: "力如何让物体保持平衡",
    summary:
      "从杠杆到斜面，再到实际框架，比较力、力臂、摩擦和支撑条件如何共同决定稳定。",
    question: "为什么力更大不一定赢，推得轻也未必不会倒？",
    subjects: ["physics", "tech"],
    grades: ["junior", "senior"],
    steps: [
      {
        component: "phy-lever",
        title: "先看力矩，而不是只比较力",
        action: "先令两侧 F×d 相等，再只增大一侧力臂，观察杠杆往哪边转。",
        evidence: "平衡取决于力矩 F×d，与两侧力的大小是否相等无关。",
      },
      {
        component: "phy-forces",
        title: "斜面上，静摩擦会按需变化",
        action:
          "逐渐增大斜面倾角，对比维持静止所需摩擦与最大静摩擦，找到临界角。",
        evidence:
          "未超过临界角时静摩擦按需取值，超过后静摩擦不足，物体开始滑动。",
      },
      {
        component: "tech-structure",
        title: "把受力放回真实支撑结构",
        action:
          "切换框架类型，改变底座宽度、重心高度与侧推力，比较抗倾覆表现。",
        evidence:
          "三角支撑与更宽的底座提高稳定性，重心越高越容易被侧向推力推倒。",
      },
    ],
    takeaway:
      "判断稳定要同时看力的大小、作用点和支撑结构。只比较谁用力更大，会漏掉关键条件。",
  },
  {
    id: "terrain-climate",
    title: "位置、地形与一方气候",
    summary:
      "用经纬网确定位置，用等高线判断地形，再把海陆差异和地形抬升连到气温降水图。",
    question: "同样的太阳照射下，为什么不同地方会形成截然不同的气候？",
    subjects: ["geography"],
    grades: ["junior", "senior"],
    steps: [
      {
        component: "geo-graticule",
        title: "先用经纬网把位置说清楚",
        action:
          "把标记点放在 179°E，对照 179°W，读取半球和最小经度差，再改变纬度。",
        evidence:
          "跨过 180° 经线时最小经度差是 2° 而非 358°，半球读数随坐标改变。",
      },
      {
        component: "geo-contour",
        title: "把平面等高线还原为坡面",
        action:
          "保持地形不变，把等高距从 100 m 改为 200 m，再沿 A–B 选线切剖面。",
        evidence:
          "等高线疏密与剖面坡度表达同一地形，改变等高距不改变端点高程。",
      },
      {
        component: "geo-wind",
        title: "比较海陆风向与迎风坡降水",
        action:
          "切换冬夏季节观察海陆间风向，再改变山脉高度对比迎风坡与背风坡降水。",
        evidence:
          "海陆热力差异改变季风方向，气流抬升使迎风坡多雨、背风坡形成雨影。",
      },
      {
        component: "geo-climate",
        title: "最后回到气温降水图判读",
        action:
          "对读 1 月与 7 月气温和降水柱，先判断南北半球，再以温定带、以水定型。",
        evidence:
          "南半球地中海气候 7 月低温多雨；判读必须同时看气温与降水的季节组合。",
      },
    ],
    takeaway:
      "位置决定太阳辐射与季节，海陆分布和地形改变水热输送。气候图是这些因素共同作用后的读数。",
  },
  {
    id: "solid-geometry",
    title: "投影、截面与展开",
    summary: "把立体画在纸上有好几种方法。先观察轮廓，再剖切，最后剪开曲面，分辨每张图记录的量。",
    question: "一张平面图能告诉我们立体的哪些信息？",
    subjects: ["math"],
    grades: ["junior", "senior"],
    steps: [
      {
        component: "math-blocks",
        title: "换个方向看积木",
        action: "先观察正视图，再移走一块被完全遮挡的后排积木，最后切换到俯视图。",
        evidence: "一张投影可能隐藏前后关系。相同的正视图可以对应不同的积木搭法。",
      },
      {
        component: "math-section",
        title: "沿切平面数交点",
        action: "找出正六边形的六个顶点分别在哪些棱上。保持切面方向，向正方体的一个顶点平移。",
        evidence: "截面边数取决于平面穿过哪些面。靠近顶点时，正六边形截面可以变成三角形。",
      },
      {
        component: "math-cone",
        title: "把圆锥侧面摊平",
        action: "从完整圆锥逐步拉开侧面，对照展平前的母线长、底面周长和展平后的扇形。",
        evidence: "扇形半径等于母线长，弧长等于底面周长。展平保留了曲面上的这两段长度。",
      },
    ],
    takeaway: "投影记录从某个方向看到的形状，截面记录平面与立体相交的部分，展开图记录表面摊平后的形状。",
  },
  {
    id: "rotary-motion",
    title: "从旋转到往复运动",
    summary: "数一数主动轮转一圈时，齿轮、滑块和摆球各走了多远。再找出决定它们重复运动快慢的条件。",
    question: "每隔相同时间转过相同角度，滑块也会走过相同距离吗？",
    subjects: ["tech", "physics"],
    grades: ["junior", "senior"],
    steps: [
      {
        component: "tech-gears",
        title: "用齿数换算转角",
        action: "把主动轮设成 24 齿、从动轮设成 32 齿。让主动轮依次转过四个 90°。",
        evidence: "每段转角都按同一齿数比传递。主动轮转完一圈，从动轮只转过四分之三圈。",
      },
      {
        component: "tech-crank",
        title: "追踪连杆另一端",
        action: "比较曲柄在 0°、90°、180° 时的滑块位置，再把连杆调长，重复比较。",
        evidence: "滑块受导轨限制。连杆倾斜时水平投影缩短，曲柄转过 90° 时滑块偏离行程中点。",
      },
      {
        component: "phy-pendulum",
        title: "比较另一种往复运动",
        action: "沿时间轴从摆球释放处走到另一侧最高点，再回到起点。改变摆长重做一次。",
        evidence: "摆球和滑块都会在端点换向。自由单摆的周期随摆长改变，滑块的往复周期由曲柄转速决定。",
      },
    ],
    takeaway: "齿轮用固定比例传递转角。连杆把转角变成不均匀的直线位移。观察往复运动时，位置和运动方向一起重复才算完成一周期。",
  },
] as const;

const guideLookup = new Map(INQUIRY_GUIDES.map((guide) => [guide.id, guide]));
const trackedComponents = new Set(
  INQUIRY_GUIDES.flatMap((guide) => guide.steps.map((step) => step.component)),
);

export function inquiryGuide(id: string): InquiryGuide | undefined {
  return guideLookup.get(id);
}

export function guidesForComponent(component: string): InquiryGuide[] {
  return INQUIRY_GUIDES.filter((guide) =>
    guide.steps.some((step) => step.component === component),
  );
}

export function isTrackedInquiryComponent(component: string): boolean {
  return trackedComponents.has(component);
}

export function normalizeVisited(values: Iterable<string>): Set<string> {
  return new Set(
    Array.from(values).filter((value) => trackedComponents.has(value)),
  );
}

export function parseVisited(raw: string | null): Set<string> {
  if (!raw) return new Set();
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? normalizeVisited(
          parsed.filter((value): value is string => typeof value === "string"),
        )
      : new Set();
  } catch {
    return new Set();
  }
}

export function serializeVisited(values: Iterable<string>): string {
  return JSON.stringify(Array.from(normalizeVisited(values)).sort());
}

export function progressFor(
  guide: InquiryGuide,
  visited: ReadonlySet<string>,
): InquiryProgress {
  const total = guide.steps.length;
  const completed = guide.steps.filter((step) =>
    visited.has(step.component),
  ).length;
  return {
    completed,
    total,
    percent: total ? Math.round((completed / total) * 100) : 0,
  };
}
