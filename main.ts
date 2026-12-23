import { register2D } from "./packages/it/src/index";
import { registerMath } from "./packages/math/src/index";
import { registerTech } from "./packages/tech/src/index";
import { registerPhysics } from "./packages/physics/src/index";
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
import { CORRIDOR_ROOMS, mountCorridor } from "./corridor";
register2D();
registerMath();
registerTech();
registerPhysics();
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
    "waveform",
    "波形观察器",
    "拖动游标查看采样时刻和幅值。",
    "在波形上拖动，或按方向键逐点测量。按 Esc 可取消拖动。",
    "#e0f4f9",
    "#047d98",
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
    "phy-optics",
    "透镜成像与半透遮挡",
    "薄凸透镜光路联动，击穿半透遮挡成半像错觉。",
    "开启「遮挡下半个透镜」观察像依然完整但亮度减半，再试 u=f 不成像。",
    "#e6fcf5",
    "#099268",
  ],
].map(([name, title, desc, hint, bg, color], i) => ({
  name,
  title,
  desc,
  hint,
  bg,
  color,
  tag: "edu-" + name,
  group: i >= 23 && i < 26 ? 2 : 1,
  subject: name.startsWith("math-")
    ? "math"
    : name.startsWith("tech-")
      ? "tech"
      : name.startsWith("phy-")
        ? "physics"
        : "it",
}));
const el = (id: string) => document.getElementById(id)!;
el("lab-count").textContent = String(entries.length);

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

const corridorCanvas = document.getElementById("corridor-canvas");
const corridorWrap = document.getElementById("corridor-exhibition");
if (corridorCanvas && corridorWrap) {
  const hudRoom = document.getElementById("hud-room-name");
  const hudCounter = document.getElementById("hud-counter");
  const hudTitle = document.getElementById("hud-work-title");
  const hudDesc = document.getElementById("hud-work-desc");
  const hudFill = document.getElementById("hud-fill");
  const hudTicks = Array.from(document.querySelectorAll<HTMLButtonElement>("#hud-ticks button"));

  const corridor = mountCorridor({
    container: corridorCanvas,
    entries,
    onSelect: (entry) => {
      location.hash = "#" + entry.name;
    },
    onFocusChange: ({ index, entry, room, progress }) => {
      if (hudRoom) hudRoom.innerHTML = `<span>${room.numeral}</span> · ${room.label}`;
      if (hudCounter) {
        hudCounter.innerHTML = `${String(index + 1).padStart(2, "0")} <span>/ ${entries.length}</span>`;
      }
      if (hudTitle) hudTitle.textContent = entry.title;
      if (hudDesc) hudDesc.textContent = entry.desc;
      if (hudFill) hudFill.style.width = `${(progress * 100).toFixed(2)}%`;
      const rIdx = CORRIDOR_ROOMS.indexOf(room);
      hudTicks.forEach((b, idx) => b.classList.toggle("is-active", idx === rIdx));
    },
    onFallback: () => {
      corridorWrap.hidden = true;
    },
  });

  hudTicks.forEach((b) =>
    b.addEventListener("click", () => {
      corridor?.jumpToRoom(Number(b.dataset.room));
    }),
  );

  const indexDrawer = document.getElementById("index-drawer");
  const indexBackdrop = document.getElementById("index-backdrop");
  const openIndex = () => {
    if (!indexDrawer || !indexBackdrop) return;
    indexBackdrop.hidden = false;
    indexDrawer.hidden = false;
  };
  const closeIndex = () => {
    if (!indexDrawer || !indexBackdrop) return;
    indexBackdrop.hidden = true;
    indexDrawer.hidden = true;
  };
  document.getElementById("jump-catalog")?.addEventListener("click", openIndex);
  document.getElementById("close-index")?.addEventListener("click", closeIndex);
  indexBackdrop?.addEventListener("click", closeIndex);
  document.getElementById("cards")?.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("a")) closeIndex();
  });
  window.addEventListener("keydown", (e) => {
    if (document.activeElement?.tagName === "INPUT") return;
    if ((e.key === "i" || e.key === "I") && !el("gallery").hidden) {
      if (indexDrawer?.hidden) openIndex();
      else closeIndex();
    } else if (e.key === "Escape" && indexDrawer && !indexDrawer.hidden) {
      closeIndex();
    }
  });
}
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
  parameter: ["primary", "junior", "senior"],
  playback: ["primary", "junior", "senior"],
  "math-sampling": ["junior", "senior"],
  "math-simpson": ["senior"],
  "math-function": ["junior", "senior"],
  "tech-structure": ["senior"],
  "tech-workflow": ["senior"],
  "phy-kinematics": ["junior", "senior"],
  "phy-circuit": ["junior", "senior"],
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
  const has3D = (it: (typeof entries)[number]) =>
    it.name !== "playback" && it.name !== "parameter";
  const items = entries.filter(
    (it) =>
      (!group || it.group === group || (group === 3 && has3D(it))) &&
      (!grade || (GRADE_MAP[it.name]?.includes(grade) ?? false)) &&
      (!subject || it.subject === subject) &&
      [it.title, it.desc, it.tag, has3D(it) ? "3d 2d" : "2d"]
        .join(" ")
        .toLowerCase()
        .includes(q),
  );
  el("cards").innerHTML = items
    .map(
      (it) =>
        `<a class="card" data-subject="${it.subject}" href="#${it.name}"><div class="art" style="background:${it.bg};color:${it.color}">${art(it.name)}<span>${it.name === "sorter" ? "3D" : "2D+3D"}</span></div><div class="copy"><div class="line"><strong>${it.title}</strong><span class="arrow">↗</span></div><p>${it.desc}</p><code>&lt;${it.tag}&gt;</code></div></a>`,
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
const dialog = document.querySelector("dialog")!;
el("guide").onclick = () => dialog.showModal();
el("close").onclick = () => dialog.close();
const preview = el("preview");
el("theme").onclick = () => {
  el("theme").setAttribute(
    "aria-pressed",
    String(preview.classList.toggle("alt")),
  );
  (
    preview.firstElementChild as HTMLElement & { refreshTheme?: () => void }
  )?.refreshTheme?.();
  refreshIt3DTheme?.();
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
el("copy-ai").onclick = async () => {
  try {
    await navigator.clipboard.writeText(lastAiPrompt);
    el("copy-ai").textContent = "已复制提示词";
  } catch {
    el("copy-ai").textContent = "请手动复制代码";
  }
};
let disposeLesson: (() => void) | undefined;
let currentHomeMode: "museum" | "corridor" | "sandbox" = "museum";
let disposeIt3D: (() => void) | undefined;
let refreshIt3DTheme: (() => void) | undefined;
let revision = 0;
let scroll = 0;
async function route() {
  disposeLesson?.();
  disposeLesson = undefined;
  disposeIt3D?.();
  disposeIt3D = undefined;
  refreshIt3DTheme = undefined;
  const rev = ++revision;
  const i = entries.findIndex((it) => location.hash === "#" + it.name),
    it = entries[i];
  if (!el("gallery").hidden) scroll = window.scrollY;
  if (it) {
    closeMuseumModal();
    activeMuseum?.dispose();
    activeMuseum = undefined;
    museumPlaque.hidden = true;
    disposeHomeSandbox?.();
    disposeHomeSandbox = undefined;
  }
  el("gallery").hidden = !!it;
  el("detail").hidden = !it;
  document.body.classList.toggle("is-corridor", !it);
  preview.replaceChildren();
  document.title = (it ? it.title : "交互组件库") + " · EduKit";
  if (!it) {
    delete document.body.dataset.subject;
    window.scrollTo(0, scroll);
    if (currentHomeMode === "museum") void openMuseum();
    return;
  }
  window.scrollTo(0, 0);
  const subjectNames: Record<string, string> = {
    it: "信息科技",
    math: "数学",
    physics: "物理",
    tech: "通用技术",
  };
  document.body.dataset.subject = it.subject;
  el("subject-badge").textContent = subjectNames[it.subject] ?? "信息科技";
  el("tag").textContent = "<" + it.tag + ">";
  el("title").textContent = it.title;
  el("hint").textContent = it.hint;
  const next = entries[(i + 1) % entries.length];
  el("next").textContent = next.title + " →";
  el("next").setAttribute("href", "#" + next.name);
  el("copy").textContent = "复制代码";
  el("copy-ai").textContent = "复制给 AI 的提示词";
  document.querySelector("details")!.open = false;
  const is3D = it.name === "sorter";
  const [path, register] = is3D
    ? ["/sorter", "register3D"]
    : it.name === "parameter"
      ? ["/controls", "registerParameter"]
      : it.name === "playback"
        ? ["/controls", "registerPlayback"]
        : it.name === "waveform"
          ? ["/waveform", "registerWaveform"]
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
  const pkg =
    it.subject === "math"
      ? "@cleverfengliang/math"
      : it.subject === "tech"
        ? "@cleverfengliang/tech"
        : it.subject === "physics"
          ? "@cleverfengliang/physics"
          : "@cleverfengliang/it";
  const input = {
    version: 1,
    id: it.name,
    kind: it.tag,
    config:
      it.name === "parameter"
        ? { min: 0, max: 2, step: 0.1, label: "增益" }
        : { mode: it.name === "playback" ? "demo" : "interactive" },
    data:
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
                                                              ? { topology: "closed", emf: 12, internalR: 4, r1: 4, r2: 10 }
                                                              : it.name === "phy-optics"
                                                                ? { focalLength: 10, objectDistance: 20, objectHeight: 4, occludedHalf: false }
                                                                : {},
  };
  el("snippet").textContent =
    `${is3D ? "// 需要 three 0.180.0 和 WebGL2\n" : ""}import { ${register} } from '${pkg}${path}'
${register}()
const component = document.createElement('${it.tag}')
component.input = ${JSON.stringify(input, null, 2)}
document.body.append(component)`;
  lastAiPrompt = `请使用 ${pkg} 中的 <${it.tag}> 组件（${it.title}）制作一页可交互教学页面：
- 可选 3D 视图需安装 three@0.180.0${it.subject === "it" && !is3D ? "，并通过 @cleverfengliang/it/scenes-3d 按需加载 3D 舞台" : ""}；
- 先读取 packages/${it.subject}/manifest.json 校验字段范围；
- 校验失败时请检查组件顶部 [data-edu-error] 错误卡和 console.warn 的 hint 字段自修正；
- 最小合法示例 input：
${JSON.stringify(input, null, 2)}`;
  if (is3D) {
    preview.textContent = "正在加载三维场景…";
    try {
      (await import("./packages/it/src/sorter")).register3D();
    } catch {
      if (rev === revision)
        preview.textContent = "三维模块加载失败，请刷新后重试。";
      return;
    }
  }
  if (rev !== revision) return;
  const component = document.createElement(it.tag);
  Object.assign(component, { input });
  preview.replaceChildren(component);
  disposeLesson = bindLesson(it.name, it.title, component, input);

  // 为信息科技全部 25 件 2D 组件提供「左右分屏 / 2D 实验台 / 3D 全景」真实布局切换（按需动态加载 Three.js）
  const hasIt3D =
    it.subject === "it" &&
    !is3D &&
    it.name !== "playback" &&
    it.name !== "parameter";
  if (hasIt3D) {
    const saved = localStorage.getItem("edu-it-layout");
    let layout: "split" | "2d" | "3d" =
      saved === "2d" || saved === "3d" || saved === "split" ? saved : "split";

    const layoutBar = document.createElement("div");
    layoutBar.className = "it-layout-bar";
    const tabs = document.createElement("div");
    tabs.className = "it-layout-tabs";
    const tabButtons = (
      [
        ["split", "左右分屏"],
        ["2d", "2D 实验台"],
        ["3d", "3D 全景"],
      ] as const
    ).map(([mode, label]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.setAttribute("aria-pressed", String(mode === layout));
      b.onclick = () => {
        layout = mode;
        localStorage.setItem("edu-it-layout", mode);
        grid.dataset.layout = mode;
        tabButtons.forEach(([m, btn]) =>
          btn.setAttribute("aria-pressed", String(m === mode)),
        );
        resetBtn.style.display = mode === "2d" ? "none" : "inline-block";
      };
      tabs.append(b);
      return [mode, b] as const;
    });

    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.textContent = "复位 3D 视角";
    resetBtn.style.cssText =
      "padding:4px 10px;border-radius:8px;border:1px solid rgba(45,212,191,.35);background:transparent;color:#e2e8f0;font-size:12px;cursor:pointer;";
    resetBtn.style.display = layout === "2d" ? "none" : "inline-block";
    layoutBar.append(tabs, resetBtn);

    const grid = document.createElement("div");
    grid.className = "it-split-grid";
    grid.dataset.layout = layout;

    const wrap = document.createElement("div");
    wrap.className = "it-3d-wrap";
    const bar = document.createElement("div");
    bar.style.cssText =
      "display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 12px;border-bottom:1px solid rgba(45,212,191,.18);font-size:12px;color:#94a3b8;";
    bar.innerHTML =
      '<strong style="color:#5eead4">3D 实时舞台 · 拖拽旋转 · 滚轮缩放</strong>';
    const stageBox = document.createElement("div");
    stageBox.className = "it-3d-stage";
    stageBox.style.cssText = "position:relative;height:clamp(300px,38vw,420px);width:100%;border-radius:16px;overflow:hidden;";
    wrap.append(stageBox);

    grid.append(component, wrap);
    preview.replaceChildren(layoutBar, grid);

    try {
      const { mountIt3DStage } = await import("./packages/it/src/scenes-3d.ts");
      if (rev !== revision) {
        layoutBar.remove();
        wrap.remove();
        return;
      }
      const themeNow = () => (preview.classList.contains("alt") ? "light" : "dark");
      const stage =
        it.name === "knn"
          ? mountIt3DStage(stageBox, it.tag, themeNow(), component)
          : mountIt3DStage(stageBox, it.tag, themeNow());
      if (!stage) {
        layoutBar.remove();
        wrap.remove();
      } else {
        resetBtn.onclick = () => stage.resetCamera();
        refreshIt3DTheme = () => stage.setTheme(themeNow());
        disposeIt3D = () => {
          stage.dispose();
          layoutBar.remove();
          wrap.remove();
        };
      }
    } catch {
      layoutBar.remove();
      wrap.remove();
    }
  }
}
document.querySelectorAll<HTMLButtonElement>("[data-hero-subject]").forEach((btn) => {
  btn.addEventListener("mouseenter", () => {
    const subj = btn.dataset.heroSubject;
    if (subj && el("detail").hidden) document.body.dataset.subject = subj;
  });
  btn.addEventListener("click", () => {
    const subj = btn.dataset.heroSubject;
    const room = btn.dataset.heroRoom;
    if (subj) document.body.dataset.subject = subj;
    if (room) {
      const tick = document.querySelector<HTMLButtonElement>(`#hud-ticks button[data-room="${room}"]`);
      tick?.click();
    }
  });
});
// 首页：3D 美术馆 / 3D 长廊 / 实时 3D 沙盘 三模式切换
let disposeHomeSandbox: (() => void) | undefined;
let activeMuseum: { teleportZone: (z: "center" | "it" | "math" | "physics" | "tech") => void; dispose: () => void } | undefined;
const modeMuseum = el("mode-museum");
const modeCorridor = el("mode-corridor");
const modeSandbox = el("mode-sandbox");
const museumHome = el("museum-home");
const sandboxHome = el("sandbox-home");
const corridorSection = el("corridor-exhibition");
const museumPlaque = el("museum-plaque");
const museumModal = el("museum-modal");
const mmBody = el("mm-body");
let disposeModalContent: (() => void) | undefined;
let modalSeq = 0;

function closeMuseumModal() {
  modalSeq++;
  disposeModalContent?.();
  disposeModalContent = undefined;
  mmBody.replaceChildren();
  museumModal.hidden = true;
}

async function openMuseumModal(
  ex: { name: string; tag: string; title: string; desc: string; subject: "it" | "math" | "physics" | "tech" },
  label: string,
  color: string,
) {
  closeMuseumModal();
  const seq = modalSeq;
  el("mm-card").style.setProperty("--mm-c", color);
  el("mm-badge").textContent = `${label} · <${ex.tag}>`;
  el("mm-title").textContent = ex.title;
  el("mm-enter").setAttribute("href", "#" + ex.name);
  museumModal.hidden = false;
  museumPlaque.hidden = true;

  if (ex.subject === "math" || ex.subject === "physics" || ex.subject === "tech") {
    const comp = document.createElement(ex.tag);
    mmBody.replaceChildren(comp);
    disposeModalContent = () => {
      (comp as HTMLElement & { dispose?: () => void }).dispose?.();
    };
    return;
  }

  if (ex.name === "sorter") {
    mmBody.textContent = "正在加载三维分拣站…";
    try {
      (await import("./packages/it/src/sorter")).register3D();
      if (seq !== modalSeq || museumModal.hidden) return;
      const comp = document.createElement("edu-sorter");
      mmBody.replaceChildren(comp);
      disposeModalContent = () => {
        (comp as HTMLElement & { dispose?: () => void }).dispose?.();
      };
    } catch {
      if (seq === modalSeq) mmBody.textContent = "三维分拣站加载失败。";
    }
    return;
  }

  const box = document.createElement("div");
  box.className = "mm-3d-box";
  const desc = document.createElement("p");
  desc.className = "mm-desc";
  desc.textContent = `${ex.desc}（支持鼠标拖拽旋转、滚轮缩放；点击右上角「打开完整实验台」可联动 2D 参数面板。）`;
  mmBody.replaceChildren(box, desc);
  try {
    const { mountIt3DStage } = await import("./packages/it/src/scenes-3d.ts");
    if (seq !== modalSeq || museumModal.hidden) return;
    const stage = mountIt3DStage(box, ex.tag, "dark");
    if (stage) disposeModalContent = () => stage.dispose();
  } catch {
    if (seq === modalSeq) box.textContent = "3D 预览需要 WebGL 支持。";
  }
}

el("mm-close").addEventListener("click", closeMuseumModal);
museumModal.addEventListener("click", (e) => {
  if (e.target === museumModal) closeMuseumModal();
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !museumModal.hidden) closeMuseumModal();
});

function setHomeMode(mode: "museum" | "corridor" | "sandbox") {
  currentHomeMode = mode;
  modeMuseum.setAttribute("aria-pressed", String(mode === "museum"));
  modeCorridor.setAttribute("aria-pressed", String(mode === "corridor"));
  modeSandbox.setAttribute("aria-pressed", String(mode === "sandbox"));
  museumHome.hidden = mode !== "museum";
  corridorSection.hidden = mode !== "corridor";
  sandboxHome.hidden = mode !== "sandbox";
  document.body.classList.toggle("is-sandbox", mode === "sandbox");
  if (mode !== "sandbox") {
    disposeHomeSandbox?.();
    disposeHomeSandbox = undefined;
  }
  if (mode !== "museum") {
    closeMuseumModal();
    activeMuseum?.dispose();
    activeMuseum = undefined;
    museumPlaque.hidden = true;
  }
}

async function openMuseum() {
  setHomeMode("museum");
  if (activeMuseum) return;
  const host = el("museum-canvas");
  host.replaceChildren();
  try {
    const { ScienceMuseum3D, SUBJECT_LABEL, SUBJECT_CSS } = await import("./museum-3d.ts");
    if (!el("detail").hidden || currentHomeMode !== "museum" || activeMuseum) return;
    activeMuseum = new ScienceMuseum3D(host, {
      onSelect: (ex) => {
        if (!ex) {
          museumPlaque.hidden = true;
          return;
        }
        void openMuseumModal(ex, SUBJECT_LABEL[ex.subject], SUBJECT_CSS[ex.subject]);
      },
    });
  } catch {
    host.textContent = "3D 美术馆需要 WebGL 支持。";
  }
}

modeMuseum.addEventListener("click", () => {
  void openMuseum();
});
el("mp-close").addEventListener("click", () => {
  museumPlaque.hidden = true;
});
document.querySelectorAll<HTMLButtonElement>("[data-museum-zone]").forEach((btn) =>
  btn.addEventListener("click", () => {
    const z = btn.dataset.museumZone as "center" | "it" | "math" | "physics" | "tech";
    activeMuseum?.teleportZone(z);
  }),
);
const SANDBOX_INFO: Record<string, { title: string; desc: string; tag: string }> = {
  network: {
    title: "路由器星型拓扑",
    desc: "数据包从终端发往中心路由器再转发到目标节点，支持拖拽旋转与滚轮缩放。",
    tag: "edu-network",
  },
  clustering: {
    title: "K-Means 聚类空间",
    desc: "三个发光质心星环与所属样本球云，直观呈现簇群划分与中心位置。",
    tag: "edu-clustering",
  },
  pathfinding: {
    title: "最短路径避障光带",
    desc: "立体障碍墙体与高亮绿色最短路径，从起点绕过墙体抵达目标。",
    tag: "edu-pathfinding",
  },
  "control-loop": {
    title: "闭环控制反馈环",
    desc: "脉冲光球沿传感器 → 控制器 → 执行器闭环持续循环流动。",
    tag: "edu-control-loop",
  },
  binary: {
    title: "8 位二进制 LED 灯塔",
    desc: "高亮点亮代表 1、低暗熄灭代表 0，一眼建立位权与字节直觉。",
    tag: "edu-binary",
  },
};

async function mountHomeSandbox(name: string) {
  disposeHomeSandbox?.();
  disposeHomeSandbox = undefined;
  const info = SANDBOX_INFO[name] ?? SANDBOX_INFO.network;
  el("sandbox-title").textContent = info.title;
  el("sandbox-desc").textContent = info.desc;
  el("sandbox-enter").setAttribute("href", "#" + name);
  document.querySelectorAll<HTMLButtonElement>("#sandbox-picks button").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.sandbox === name)),
  );
  const host = el("sandbox-canvas");
  host.replaceChildren();
  try {
    const { mountIt3DStage } = await import("./packages/it/src/scenes-3d.ts");
    const stage = mountIt3DStage(host, info.tag, "dark");
    if (stage) disposeHomeSandbox = () => stage.dispose();
  } catch {
    host.textContent = "3D 沙盘需要 WebGL 支持。";
  }
}

modeCorridor.addEventListener("click", () => {
  setHomeMode("corridor");
});
modeSandbox.addEventListener("click", () => {
  setHomeMode("sandbox");
  void mountHomeSandbox("network");
});
document.querySelectorAll<HTMLButtonElement>("#sandbox-picks button").forEach((b) =>
  b.addEventListener("click", () => {
    void mountHomeSandbox(b.dataset.sandbox ?? "network");
  }),
);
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
