import { register2D } from "./packages/it/src/index";
import { art, cover } from "./art";
register2D();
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
    "切到演示并播放，再把夹取时刻改为 2.3 秒试试。漫游时拖动旋转，滚轮缩放。当前为运动学示意。",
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
].map(([name, title, desc, hint, bg, color], i) => ({
  name,
  title,
  desc,
  hint,
  bg,
  color,
  tag: "edu-" + name,
  group: i < 5 ? 1 : 2,
}));
const el = (id: string) => document.getElementById(id)!;
el("cover").innerHTML = cover();
const search = document.querySelector("input")!;
const filters = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".filters button"),
);
let group = 0;
function list() {
  const q = search.value.trim().toLowerCase();
  const items = entries.filter(
    (it) =>
      (!group || it.group === group || (group === 3 && it.name === "sorter")) &&
      [it.title, it.desc, it.tag, it.name === "sorter" ? "3d" : "2d"]
        .join(" ")
        .toLowerCase()
        .includes(q),
  );
  el("cards").innerHTML = items
    .map(
      (it) =>
        `<a class="card" href="#${it.name}"><div class="art" style="background:${it.bg};color:${it.color}">${art(it.name)}<span>${it.name === "sorter" ? "3D" : "2D"}</span></div><div class="copy"><div class="line"><strong>${it.title}</strong><span class="arrow">↗</span></div><p>${it.desc}</p><code>&lt;${it.tag}&gt;</code></div></a>`,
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
search.oninput = list;
el("empty").querySelector("button")!.onclick = () => {
  search.value = "";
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
let revision = 0;
let scroll = 0;
async function route() {
  const rev = ++revision;
  const i = entries.findIndex((it) => location.hash === "#" + it.name),
    it = entries[i];
  if (!el("gallery").hidden) scroll = window.scrollY;
  el("gallery").hidden = !!it;
  el("detail").hidden = !it;
  preview.replaceChildren();
  document.title = (it ? it.title : "交互组件库") + " · EduKit";
  if (!it) {
    window.scrollTo(0, scroll);
    return;
  }
  window.scrollTo(0, 0);
  el("tag").textContent = "<" + it.tag + ">";
  el("title").textContent = it.title;
  el("hint").textContent = it.hint;
  const next = entries[(i + 1) % entries.length];
  el("next").textContent = next.title + " →";
  el("next").setAttribute("href", "#" + next.name);
  el("copy").textContent = "复制代码";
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
          : ["", "register2D"];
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
            : {},
  };
  el("snippet").textContent =
    `${is3D ? "// 需要 three 0.180.0 和 WebGL2\n" : ""}import { ${register} } from '@edu-kit/it${path}'
${register}()
const component = document.createElement('${it.tag}')
component.input = ${JSON.stringify(input, null, 2)}
document.body.append(component)`;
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
}
window.addEventListener("hashchange", route);
void route();
