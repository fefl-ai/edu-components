// ⚠️ 由 scripts/sync-core.mjs 从 packages/core/src 生成，请勿手改；修改源文件后运行 node scripts/sync-core.mjs
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/**
 * 3D 舞台 v2（docs/specs/3d-v2.md）
 * - 两套主题：dark「夜间实验室」（默认，Bloom）/ light「明亮教科书」，另有 projector 高对比变体；
 * - 环境贴图 + 软阴影 + shader 无限网格台面 + 径向渐变背景；
 * - DOM 标签（引线 / 避让 / 级别）、舞台浮层控件（视角预设 / 2D / 全屏 / 复位 / 动画）；
 * - 临界阻尼弹簧 tween、视角飞行、约束拖拽、键盘操作、按需渲染与自动降级。
 */

export type Edu3DTheme = "dark" | "light" | "projector";

export interface Edu3DLabel {
  pos: T.Vector3;
  title: string;
  sub?: string;
  accent?: string;
  alert?: boolean;
  level?: "primary" | "secondary" | "hint";
}

export interface Edu3DPalette {
  bgTop: string;
  bgBottom: string;
  bg: number;
  floor: number;
  gridLine: number;
  gridAlpha: number;
  structure: number;
  object: number;
  signal: number;
  signal2: number;
  focus: number;
  critical: number;
  ok: number;
  /** 信号材质 HDR 倍率（深色 >1 触发 Bloom） */
  signalBoost: number;
  bloom: boolean;
  envIntensity: number;
  shadowOpacity: number;
  // —— 旧键（语义别名，兼容既有场景） ——
  gridMain: number;
  gridSub: number;
  accent: number;
  accent2: number;
  warn: number;
  err: number;
  done: number;
  muted: number;
  text: number;
  labelBg: string;
  labelBorder: string;
  labelFg: string;
  labelSub: string;
  labelShadow: string;
  chromeBg: string;
  chromeFg: string;
  accentCss: string;
  signalCss: string;
  focusCss: string;
  warnCss: string;
  errCss: string;
  doneCss: string;
}

function palette(p: Omit<Edu3DPalette, "gridMain" | "gridSub" | "accent" | "accent2" | "warn" | "err" | "done" | "muted" | "accentCss" | "warnCss" | "errCss" | "doneCss"> & { okCss: string; criticalCss: string }): Edu3DPalette {
  return {
    ...p,
    gridMain: p.gridLine,
    gridSub: p.floor,
    accent: p.signal,
    accent2: p.signal2,
    warn: p.focus,
    err: p.critical,
    done: p.ok,
    muted: p.structure,
    accentCss: p.signalCss,
    warnCss: p.focusCss,
    errCss: p.criticalCss,
    doneCss: p.okCss,
  };
}

export const EDU_3D_PALETTES: Record<Edu3DTheme, Edu3DPalette> = {
  dark: palette({
    bgTop: "#16203a",
    bgBottom: "#05080f",
    bg: 0x070b14,
    floor: 0x0d1524,
    gridLine: 0x6b84a8,
    gridAlpha: 0.16,
    structure: 0x64748b,
    object: 0xcbd5e1,
    signal: 0x38e1c8,
    signal2: 0x60a5fa,
    focus: 0xfbbf24,
    critical: 0xfb7185,
    ok: 0x4ade80,
    signalBoost: 1.45,
    bloom: true,
    envIntensity: 0.55,
    shadowOpacity: 0.42,
    text: 0xf1f5f9,
    labelBg: "rgba(13, 20, 34, 0.72)",
    labelBorder: "rgba(148, 163, 184, 0.22)",
    labelFg: "#e2e8f0",
    labelSub: "#94a3b8",
    labelShadow: "0 6px 20px rgba(0,0,0,.45)",
    chromeBg: "rgba(15, 23, 38, 0.66)",
    chromeFg: "#cbd5e1",
    signalCss: "#38e1c8",
    focusCss: "#fbbf24",
    okCss: "#4ade80",
    criticalCss: "#fb7185",
  }),
  light: palette({
    bgTop: "#fbfcfe",
    bgBottom: "#e3e9f1",
    bg: 0xeef2f7,
    floor: 0xf3f6fa,
    gridLine: 0x94a3b8,
    gridAlpha: 0.22,
    structure: 0xa8b4c4,
    object: 0x475569,
    signal: 0x0f9f8c,
    signal2: 0x2563eb,
    focus: 0xd97706,
    critical: 0xe11d48,
    ok: 0x16a34a,
    signalBoost: 1,
    bloom: false,
    envIntensity: 0.9,
    shadowOpacity: 0.18,
    text: 0x0f172a,
    labelBg: "rgba(255, 255, 255, 0.9)",
    labelBorder: "rgba(15, 23, 42, 0.1)",
    labelFg: "#0f172a",
    labelSub: "#475569",
    labelShadow: "0 4px 14px rgba(15,23,42,.12)",
    chromeBg: "rgba(255, 255, 255, 0.82)",
    chromeFg: "#334155",
    signalCss: "#0f9f8c",
    focusCss: "#d97706",
    okCss: "#16a34a",
    criticalCss: "#e11d48",
  }),
  projector: palette({
    bgTop: "#ffffff",
    bgBottom: "#eef1f5",
    bg: 0xffffff,
    floor: 0xf8fafc,
    gridLine: 0x64748b,
    gridAlpha: 0.3,
    structure: 0x64748b,
    object: 0x1e293b,
    signal: 0x0f766e,
    signal2: 0x1d4ed8,
    focus: 0xb45309,
    critical: 0xbe123c,
    ok: 0x15803d,
    signalBoost: 1,
    bloom: false,
    envIntensity: 0.8,
    shadowOpacity: 0.24,
    text: 0x090d16,
    labelBg: "rgba(255, 255, 255, 0.97)",
    labelBorder: "rgba(15, 23, 42, 0.6)",
    labelFg: "#090d16",
    labelSub: "#1e293b",
    labelShadow: "0 2px 8px rgba(15,23,42,.18)",
    chromeBg: "rgba(255, 255, 255, 0.95)",
    chromeFg: "#0f172a",
    signalCss: "#0f766e",
    focusCss: "#b45309",
    okCss: "#15803d",
    criticalCss: "#be123c",
  }),
};

export type Vec3 = [number, number, number];
export interface Edu3DView {
  label: string;
  pos: Vec3;
  target: Vec3;
}

export interface Edu3DOptions {
  theme?: Edu3DTheme;
  cameraPos?: Vec3;
  target?: Vec3;
  fov?: number;
  floorRadius?: number;
  gridSize?: number;
  onTick?: (sec: number) => void;
  /** 视角预设（第一个之外追加；默认视角自动命名为「全景」） */
  views?: Edu3DView[];
  /** 挂载时的情境提示 */
  hint?: string;
  /** 宿主提供则浮层显示「2D」按钮 */
  on2D?: () => void;
  /** 是否显示浮层控件，默认 true */
  chrome?: boolean;
  /** 入场飞行，默认 true */
  intro?: boolean;
}

export interface Edu3DDraggable {
  axis: "x" | "y" | "z";
  min: number;
  max: number;
  hint?: string;
  onDrag: (value: number) => void;
  onEnd?: (value: number) => void;
}

interface Spring {
  cur: number[];
  vel: number[];
  tgt: number[];
  apply: (v: number[]) => void;
  live: boolean;
}

const REDUCED = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const ICON = {
  reset: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M10 8.5l5 3.5-5 3.5z"/></svg>',
  full: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  info: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
};

const STYLE = `
.e3d-root{position:absolute;inset:0;pointer-events:none;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;container-type:size}
.e3d-labels{position:absolute;inset:0;overflow:hidden}
.e3d-l{position:absolute;left:0;top:0;will-change:transform;transition:opacity .18s}
.e3d-card{position:absolute;bottom:0;left:0;white-space:nowrap;padding:5px 10px 6px;border-radius:8px;border:1px solid var(--e3d-lb);background:var(--e3d-bg);color:var(--e3d-fg);box-shadow:var(--e3d-sh);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);line-height:1.25}
.e3d-t{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600}
.e3d-t i{width:7px;height:7px;border-radius:50%;background:var(--c);box-shadow:0 0 8px var(--c);flex:none}
.e3d-s{margin-top:2px;font:700 12.5px/1.2 ui-monospace,"SF Mono",Consolas,monospace;font-variant-numeric:tabular-nums;color:var(--e3d-fg)}
.e3d-l[data-level=primary] .e3d-card{border-color:var(--c);box-shadow:var(--e3d-sh),0 0 0 1px var(--c) inset,0 0 18px -6px var(--c)}
.e3d-l[data-level=primary] .e3d-t{font-size:13px}
.e3d-l[data-level=primary] .e3d-s{font-size:14px;color:var(--c)}
.e3d-l[data-level=hint] .e3d-card{padding:3px 8px;opacity:.85}
.e3d-l[data-level=hint] .e3d-t{font-size:11px;font-weight:500;color:var(--e3d-sub)}
.e3d-l[data-alert] .e3d-card{border-color:var(--e3d-err);box-shadow:var(--e3d-sh),0 0 0 1px var(--e3d-err) inset}
.e3d-stem{position:absolute;left:-0.5px;bottom:0;width:1px;background:var(--e3d-sub);opacity:.6}
.e3d-pin{position:absolute;left:-3px;top:-3px;width:6px;height:6px;border-radius:50%;border:1.5px solid var(--c);background:var(--e3d-bg)}
.e3d-bar{position:absolute;display:flex;gap:8px;align-items:center;pointer-events:none}
.e3d-bar>*{pointer-events:auto}
.e3d-tl{left:12px;top:12px}.e3d-tr{right:12px;top:12px}.e3d-bl{left:12px;bottom:12px}.e3d-br{right:12px;bottom:12px}
.e3d-seg{display:inline-flex;padding:3px;gap:2px;border-radius:10px;background:var(--e3d-cbg);border:1px solid var(--e3d-lb);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:var(--e3d-sh)}
.e3d-btn{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:5px;height:28px;min-width:28px;padding:0 10px;border-radius:7px;font-size:12px;font-weight:600;white-space:nowrap;color:var(--e3d-cfg);cursor:pointer;transition:background .15s,color .15s}
.e3d-btn:hover{background:color-mix(in srgb,var(--e3d-cfg) 12%,transparent)}
.e3d-btn:focus-visible{outline:2px solid var(--e3d-acc);outline-offset:1px}
.e3d-btn[aria-pressed=true]{background:color-mix(in srgb,var(--e3d-acc) 18%,transparent);color:var(--e3d-acc)}
.e3d-solo{padding:3px}
.e3d-hint{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:999px;font-size:12px;color:var(--e3d-cfg);background:var(--e3d-cbg);border:1px solid var(--e3d-lb);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);pointer-events:none!important;transition:opacity .35s,transform .35s}
.e3d-hint > svg{width:14px;height:14px;flex:none}
.e3d-hint[data-hidden]{opacity:0;transform:translateY(6px)}
@container (max-width:420px){.e3d-btn span{display:none}.e3d-hint{display:none}}
@media (prefers-reduced-motion:reduce){.e3d-l,.e3d-hint,.e3d-btn{transition:none}}
`;

const GRID_VS = `
varying vec3 vW;
void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const GRID_FS = `
uniform vec3 uFloor; uniform vec3 uLine; uniform float uLineAlpha; uniform float uRadius;
varying vec3 vW;
float grid(vec2 p, float s){ vec2 c = p / s; vec2 g = abs(fract(c - 0.5) - 0.5) / fwidth(c); return 1.0 - min(min(g.x, g.y), 1.0); }
void main(){
  float d = length(vW.xz);
  float fade = 1.0 - smoothstep(uRadius * 0.35, uRadius, d);
  float l = max(grid(vW.xz, 1.0), grid(vW.xz, 0.25) * 0.4);
  vec3 col = mix(uFloor, uLine, l * uLineAlpha * (0.4 + 0.6 * fade));
  gl_FragColor = vec4(col, fade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * 共享 Three.js 3D 教学舞台底座 v2。子类保留旧用法：在 setData 中 clearWorld() 后向 world 添加物体、向 labels 推标签；
 * 新用法（推荐）：首次构建后只调用 ease()/easeValue() 更新目标值，实现参数变化的连续过渡。
 */
export class Edu3DStage {
  readonly renderer: T.WebGLRenderer;
  readonly scene = new T.Scene();
  readonly camera: T.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly world = new T.Group();
  theme: Edu3DTheme;
  labels: Edu3DLabel[] = [];
  /** 动画（onTick）是否运行 */
  animated: boolean;
  readonly reducedMotion = REDUCED();

  private container: HTMLElement;
  private root: HTMLDivElement;
  private labelLayer: HTMLDivElement;
  private labelPool: HTMLDivElement[] = [];
  private hintEl?: HTMLDivElement;
  private hintTimer = 0;
  private baseHint = "";
  private viewBtns: HTMLButtonElement[] = [];
  private animBtn?: HTMLButtonElement;
  private ro: ResizeObserver;
  private io?: IntersectionObserver;
  private visible = true;
  private grid!: T.Mesh;
  private shadowCatcher!: T.Mesh;
  private hemi: T.HemisphereLight;
  private key: T.DirectionalLight;
  private rim: T.DirectionalLight;
  private pmrem: T.PMREMGenerator;
  private envRT?: T.WebGLRenderTarget;
  private bgTex?: T.CanvasTexture;
  private composer?: EffectComposer;
  private bloomPass?: UnrealBloomPass;
  private quality: "high" | "low" = "high";
  private perfSamples: number[] = [];
  private tempVec = new T.Vector3();
  private disposed = false;
  private rafId = 0;
  private running = false;
  private framesLeft = 0;
  private lastT = 0;
  private views: Edu3DView[];
  private activeView = 0;
  private flight?: { from: [T.Vector3, T.Vector3]; to: [T.Vector3, T.Vector3]; t0: number; ms: number };
  private springs = new Map<string, Spring>();
  private draggables = new Map<T.Object3D, Edu3DDraggable>();
  private hovered?: T.Object3D;
  private drag?: { obj: T.Object3D; opt: Edu3DDraggable; plane: T.Plane; offset: number; pointerId: number; value: number };
  private guide?: T.Line;
  private raycaster = new T.Raycaster();
  private ndc = new T.Vector2();
  private floorRadius: number;
  private onTick?: (sec: number) => void;
  private lastArgs?: unknown[];
  private rebuildFn?: (...a: unknown[]) => unknown;
  private cleanups: (() => void)[] = [];

  constructor(container: HTMLElement, opts: Edu3DOptions = {}) {
    this.container = container;
    this.theme = opts.theme ?? "dark";
    const defPos = opts.cameraPos ?? [0, 5.2, 9.8];
    const defTarget = opts.target ?? [0, 1.1, 0];
    this.views = [{ label: "全景", pos: defPos, target: defTarget }, ...(opts.views ?? [])];
    this.floorRadius = Math.max(opts.floorRadius ?? 11, (opts.gridSize ?? 20) * 0.9);
    this.onTick = opts.onTick;
    this.animated = !!opts.onTick;

    if (getComputedStyle(container).position === "static") container.style.position = "relative";
    const { width, height } = this.size();

    this.renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(this.dpr());
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    const cvs = this.renderer.domElement;
    cvs.style.cssText = "display:block;width:100%;height:100%;outline:none;touch-action:none";
    cvs.tabIndex = 0;
    cvs.setAttribute("role", "application");
    cvs.setAttribute("aria-label", "3D 实验舞台：拖拽旋转，滚轮缩放，方向键旋转，R 复位");
    container.appendChild(cvs);

    // DOM 浮层
    this.root = document.createElement("div");
    this.root.className = "e3d-root";
    const style = document.createElement("style");
    style.textContent = STYLE;
    this.labelLayer = document.createElement("div");
    this.labelLayer.className = "e3d-labels";
    this.root.append(style, this.labelLayer);
    container.appendChild(this.root);

    this.camera = new T.PerspectiveCamera(opts.fov ?? 40, width / height, 0.1, 120);
    this.camera.position.set(...defPos);

    this.controls = new OrbitControls(this.camera, cvs);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(...defTarget);
    this.controls.minDistance = 3.5;
    this.controls.maxDistance = 24;
    this.controls.minPolarAngle = Math.PI * 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.update();
    this.controls.addEventListener("change", () => this.invalidate());
    this.controls.addEventListener("start", () => {
      this.flight = undefined;
      this.setActiveView(-1);
    });

    // 灯光
    this.hemi = new T.HemisphereLight(0xffffff, 0x1e293b, 0.35);
    this.key = new T.DirectionalLight(0xffffff, 2.2);
    this.key.position.set(5, 10, 6);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    const sc = this.key.shadow.camera;
    sc.left = sc.bottom = -9;
    sc.right = sc.top = 9;
    sc.near = 1;
    sc.far = 30;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.radius = 4;
    this.rim = new T.DirectionalLight(0xbcd7ff, 0.9);
    this.rim.position.set(-6, 6, -8);
    this.scene.add(this.hemi, this.key, this.rim, this.world);

    // 环境贴图
    this.pmrem = new T.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.envRT = this.pmrem.fromScene(room, 0.04);
    this.scene.environment = this.envRT.texture;
    room.traverse((o) => {
      const m = o as T.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as T.Material).dispose();
      }
    });

    // 台面
    const r = this.floorRadius * 2.2;
    const gGeo = new T.PlaneGeometry(r * 2, r * 2);
    gGeo.rotateX(-Math.PI / 2);
    this.grid = new T.Mesh(
      gGeo,
      new T.ShaderMaterial({
        vertexShader: GRID_VS,
        fragmentShader: GRID_FS,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uFloor: { value: new T.Color() },
          uLine: { value: new T.Color() },
          uLineAlpha: { value: 0.2 },
          uRadius: { value: r },
        },
      }),
    );
    this.grid.renderOrder = -2;
    const sGeo = new T.PlaneGeometry(r * 2, r * 2);
    sGeo.rotateX(-Math.PI / 2);
    this.shadowCatcher = new T.Mesh(sGeo, new T.ShadowMaterial({ opacity: 0.4, depthWrite: false }));
    this.shadowCatcher.position.y = 0.002;
    this.shadowCatcher.receiveShadow = true;
    this.shadowCatcher.renderOrder = -1;
    this.scene.add(this.grid, this.shadowCatcher);

    this.applyTheme(this.theme);
    if (opts.chrome !== false) this.buildChrome(opts);
    this.bindPointer();
    this.bindKeyboard();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    if (typeof IntersectionObserver === "function") {
      this.io = new IntersectionObserver((es) => {
        this.visible = es.some((e) => e.isIntersecting);
        if (this.visible) this.invalidate();
      });
      this.io.observe(container);
    }

    // 包装子类 setData：自动 invalidate 并记录参数，切主题时用于重建
    const self = this as unknown as Record<string, unknown>;
    const sd = self.setData;
    if (typeof sd === "function") {
      this.rebuildFn = sd as (...a: unknown[]) => unknown;
      self.setData = (...args: unknown[]) => {
        this.lastArgs = args;
        const out = this.rebuildFn!.apply(this, args);
        this.prepareWorld();
        this.invalidate();
        return out;
      };
    }

    // 入场：从高处飞入默认视角
    if (opts.intro !== false && !this.reducedMotion) {
      const v = this.views[0];
      const from = new T.Vector3(...v.pos).sub(new T.Vector3(...v.target)).multiplyScalar(1.45);
      from.y += 3;
      this.camera.position.copy(from.add(new T.Vector3(...v.target)));
      this.controls.update();
      this.flyTo(0, 1100);
    }
    this.invalidate(4);
  }

  // ———————————————————— 基础 ————————————————————

  get palette(): Edu3DPalette {
    return EDU_3D_PALETTES[this.theme];
  }

  /** 是否处于空闲（无渲染循环） */
  get idle() {
    return !this.running;
  }

  private dpr() {
    return Math.min(window.devicePixelRatio || 1, 2);
  }

  private size() {
    return {
      width: Math.max(120, this.container.clientWidth || 640),
      height: Math.max(180, this.container.clientHeight || 340),
    };
  }

  private resize() {
    if (this.disposed) return;
    const { width, height } = this.size();
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.dpr());
    this.renderer.setSize(width, height);
    this.composer?.setPixelRatio(this.dpr());
    this.composer?.setSize(width, height);
    this.invalidate();
  }

  /** 请求渲染若干帧（按需渲染） */
  invalidate(frames = 2) {
    if (this.disposed) return;
    this.framesLeft = Math.max(this.framesLeft, frames);
    if (!this.running) {
      this.running = true;
      this.lastT = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.lastT) / 1000));
    this.lastT = now;
    let busy = false;
    if (this.flight) busy = this.stepFlight(now) || busy;
    if (this.controls.update()) busy = true;
    if (this.stepSprings(dt)) busy = true;
    if (this.animated && this.onTick) {
      this.onTick(now * 0.001);
      busy = true;
    }
    if (this.drag) busy = true;
    const need = busy || this.framesLeft > 0;
    if (need && this.visible) {
      const t0 = performance.now();
      if (this.composer && this.quality === "high") this.composer.render();
      else this.renderer.render(this.scene, this.camera);
      this.drawLabels();
      this.trackPerf(performance.now() - t0, dt);
    }
    if (this.framesLeft > 0) this.framesLeft--;
    if ((busy || this.framesLeft > 0) && this.visible) {
      this.rafId = requestAnimationFrame(this.loop);
    } else {
      this.running = false;
    }
  };

  private trackPerf(cpuMs: number, dt: number) {
    if (this.quality === "low" || this.perfSamples.length >= 60) return;
    this.perfSamples.push(Math.max(cpuMs, dt * 1000));
    if (this.perfSamples.length === 60) {
      const sorted = [...this.perfSamples].sort((a, b) => a - b);
      if (sorted[30] > 24) {
        this.quality = "low";
        this.renderer.shadowMap.enabled = false;
        this.key.castShadow = false;
      }
    }
  }

  setTheme(theme: Edu3DTheme) {
    if (this.theme === theme) return;
    this.theme = theme;
    this.applyTheme(theme);
    if (this.rebuildFn && this.lastArgs) {
      this.springs.clear();
      (this as unknown as { setData: (...a: unknown[]) => void }).setData(...this.lastArgs);
    }
    this.invalidate();
  }

  private applyTheme(theme: Edu3DTheme) {
    const p = EDU_3D_PALETTES[theme];
    // 径向渐变背景
    const c = document.createElement("canvas");
    c.width = 16;
    c.height = 256;
    const g = c.getContext("2d");
    if (g) {
      const grad = g.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, p.bgTop);
      grad.addColorStop(1, p.bgBottom);
      g.fillStyle = grad;
      g.fillRect(0, 0, 16, 256);
    }
    this.bgTex?.dispose();
    this.bgTex = new T.CanvasTexture(c);
    this.bgTex.colorSpace = T.SRGBColorSpace;
    this.scene.background = this.bgTex;
    this.scene.fog = theme === "projector" ? null : new T.Fog(new T.Color(p.bgBottom), 18, 42);
    this.scene.environmentIntensity = p.envIntensity;

    const gm = this.grid.material as T.ShaderMaterial;
    gm.uniforms.uFloor.value.set(p.floor);
    gm.uniforms.uLine.value.set(p.gridLine);
    gm.uniforms.uLineAlpha.value = p.gridAlpha;
    (this.shadowCatcher.material as T.ShadowMaterial).opacity = p.shadowOpacity;

    const dark = theme === "dark";
    this.hemi.color.set(dark ? 0xbcd2ff : 0xffffff);
    this.hemi.groundColor.set(dark ? 0x0b1220 : 0xd8dee8);
    this.hemi.intensity = dark ? 0.35 : 0.7;
    this.key.intensity = dark ? 2.0 : 2.4;
    this.key.color.set(dark ? 0xfff4e6 : 0xffffff);
    this.rim.intensity = dark ? 1.1 : 0.4;

    this.root?.style.setProperty("--e3d-bg", p.labelBg);
    this.root?.style.setProperty("--e3d-lb", p.labelBorder);
    this.root?.style.setProperty("--e3d-fg", p.labelFg);
    this.root?.style.setProperty("--e3d-sub", p.labelSub);
    this.root?.style.setProperty("--e3d-sh", p.labelShadow);
    this.root?.style.setProperty("--e3d-err", p.errCss);
    this.root?.style.setProperty("--e3d-acc", p.signalCss);
    this.root?.style.setProperty("--e3d-cbg", p.chromeBg);
    this.root?.style.setProperty("--e3d-cfg", p.chromeFg);
    this.root?.style.setProperty("font-size", theme === "projector" ? "115%" : "");

    if (p.bloom && !this.composer) {
      const { width, height } = this.size();
      const rt = new T.WebGLRenderTarget(width, height, { type: T.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.setPixelRatio(this.dpr());
      this.composer.setSize(width, height);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      // 低强度窄半径 bloom：只保留信号微光，避免金属高光被放大成白团。
      this.bloomPass = new UnrealBloomPass(new T.Vector2(width, height), 0.12, 0.2, 1.15);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } else if (!p.bloom && this.composer) {
      this.composer.dispose();
      this.bloomPass?.dispose();
      this.composer = undefined;
      this.bloomPass = undefined;
    }
  }

  /** 统一处理新加入物体：阴影投射、旧式全发光材质压暗 */
  private prepareWorld() {
    this.world.traverse((o) => {
      const m = o as T.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const solid = mats.every((x) => !x.transparent || x.opacity > 0.9);
      if (m.userData.noShadow !== true) m.castShadow = solid;
      m.receiveShadow = true;
      for (const mat of mats) {
        const sm = mat as T.MeshStandardMaterial;
        if (sm.isMeshStandardMaterial && !sm.userData.signal && !sm.userData.tamed) {
          sm.userData.tamed = true;
          sm.emissiveIntensity *= 0.35;
        }
      }
    });
  }

  clearWorld() {
    while (this.world.children.length) {
      const child = this.world.children[0];
      this.world.remove(child);
      disposeTree(child);
    }
    this.labels = [];
    this.springs.clear();
    this.draggables.clear();
    this.hovered = undefined;
    this.invalidate();
  }

  // ———————————————————— 材质工具（M1–M4） ————————————————————

  /** M1 结构件：拉丝金属 */
  matStructure(color = this.palette.structure) {
    return new T.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.7, envMapIntensity: 0.4 });
  }

  /** M2 实体对象：清漆哑光 */
  matObject(color = this.palette.object, roughness = 0.42) {
    return new T.MeshPhysicalMaterial({ color, roughness, metalness: 0.05, clearcoat: 0.06, clearcoatRoughness: 0.5, envMapIntensity: 0.35 });
  }

  /** M3 玻璃：半透明无折射，任意视角可读（transmission 在软件 WebGL 下产生白色 smear） */
  matGlass(tint = 0xffffff, opacity = 1) {
    return new T.MeshPhysicalMaterial({
      color: tint,
      roughness: 0.3,
      metalness: 0,
      transparent: true,
      opacity: Math.min(0.35, Math.max(0.18, 0.18 + opacity * 0.15)),
      envMapIntensity: 0.12,
      specularIntensity: 0.1,
      depthWrite: false,
    });
  }

  /** M4 信号：HDR 发光（深色主题触发 Bloom） */
  matSignal(color = this.palette.signal, opacity = 1) {
    const c = new T.Color(color).multiplyScalar(this.palette.signalBoost);
    const m = new T.MeshBasicMaterial({ color: c, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    m.userData.signal = true;
    return m;
  }

  // ———————————————————— 弹簧 tween ————————————————————

  /** 将数值数组平滑过渡到目标；首次调用直接到位（除非提供 from） */
  easeValue(key: string, target: number[], apply: (v: number[]) => void, from?: number[]) {
    let s = this.springs.get(key);
    if (!s) {
      const start = from ?? target;
      s = { cur: [...start], vel: start.map(() => 0), tgt: [...target], apply, live: true };
      this.springs.set(key, s);
      apply(s.cur);
    }
    s.tgt = [...target];
    s.apply = apply;
    if (this.reducedMotion) {
      s.cur = [...target];
      s.vel = target.map(() => 0);
      apply(s.cur);
    }
    s.live = true;
    this.invalidate();
  }

  /** 平滑移动 / 缩放物体 */
  ease(obj: T.Object3D, prop: "position" | "scale", v: T.Vector3 | Vec3, from?: Vec3) {
    const t = Array.isArray(v) ? v : [v.x, v.y, v.z];
    this.easeValue(`${obj.uuid}:${prop}`, t, (a) => obj[prop].set(a[0], a[1], a[2]), from);
  }

  private stepSprings(dt: number) {
    if (!this.springs.size || dt <= 0) return false;
    const w = 16;
    let busy = false;
    for (const s of this.springs.values()) {
      if (!s.live) continue;
      let settled = true;
      const steps = Math.ceil(dt / (1 / 120));
      const h = dt / steps;
      for (let k = 0; k < steps; k++) {
        for (let i = 0; i < s.cur.length; i++) {
          const a = -w * w * (s.cur[i] - s.tgt[i]) - 2 * w * s.vel[i];
          s.vel[i] += a * h;
          s.cur[i] += s.vel[i] * h;
        }
      }
      for (let i = 0; i < s.cur.length; i++) {
        if (Math.abs(s.cur[i] - s.tgt[i]) > 1e-3 || Math.abs(s.vel[i]) > 1e-3) settled = false;
      }
      if (settled) {
        s.cur = [...s.tgt];
        s.vel.fill(0);
        s.live = false;
      } else busy = true;
      s.apply(s.cur);
    }
    return busy;
  }

  // ———————————————————— 视角 ————————————————————

  flyTo(index: number, ms = 800) {
    const v = this.views[index];
    if (!v) return;
    this.setActiveView(index);
    const to: [T.Vector3, T.Vector3] = [new T.Vector3(...v.pos), new T.Vector3(...v.target)];
    if (this.reducedMotion || ms <= 0) {
      this.camera.position.copy(to[0]);
      this.controls.target.copy(to[1]);
      this.controls.update();
      this.invalidate();
      return;
    }
    this.flight = { from: [this.camera.position.clone(), this.controls.target.clone()], to, t0: performance.now(), ms };
    this.invalidate();
  }

  private stepFlight(now: number) {
    const f = this.flight!;
    const k = Math.min(1, (now - f.t0) / f.ms);
    const e = easeInOutCubic(k);
    this.camera.position.lerpVectors(f.from[0], f.to[0], e);
    this.controls.target.lerpVectors(f.from[1], f.to[1], e);
    if (k >= 1) this.flight = undefined;
    return true;
  }

  resetCamera() {
    this.flyTo(0);
  }

  private setActiveView(i: number) {
    this.activeView = i;
    this.viewBtns.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
  }

  // ———————————————————— 浮层控件 ————————————————————

  private button(html: string, label: string, onClick: () => void) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "e3d-btn";
    b.innerHTML = html;
    b.title = label;
    b.setAttribute("aria-label", label);
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      onClick();
    });
    return b;
  }

  private bar(pos: string) {
    const d = document.createElement("div");
    d.className = `e3d-bar e3d-${pos}`;
    this.root.appendChild(d);
    return d;
  }

  private seg(...btns: HTMLButtonElement[]) {
    const s = document.createElement("div");
    s.className = "e3d-seg";
    if (btns.length === 1) s.classList.add("e3d-solo");
    s.append(...btns);
    return s;
  }

  private buildChrome(opts: Edu3DOptions) {
    if (this.views.length > 1) {
      this.viewBtns = this.views.map((v, i) => {
        const b = this.button(v.label, `视角：${v.label}（快捷键 ${i + 1}）`, () => this.flyTo(i));
        b.setAttribute("aria-pressed", String(i === 0));
        return b;
      });
      this.bar("tl").append(this.seg(...this.viewBtns));
    }
    const tr = this.bar("tr");
    if (opts.on2D) {
      const b2 = this.button("2D", "切换到 2D 视图", opts.on2D);
      const b3 = this.button("3D", "3D 视图", () => {});
      b3.setAttribute("aria-pressed", "true");
      tr.append(this.seg(b2, b3));
    }
    tr.append(
      this.seg(
        this.button(ICON.full, "全屏", () => {
          if (document.fullscreenElement) void document.exitFullscreen();
          else void this.container.requestFullscreen?.();
        }),
      ),
    );

    this.hintEl = document.createElement("div");
    this.hintEl.className = "e3d-hint";
    this.bar("bl").append(this.hintEl);
    this.baseHint = opts.hint ?? "拖拽旋转 · 滚轮缩放 · 双击复位";
    this.showHint(this.baseHint, 4000);

    const br = this.bar("br");
    br.append(this.seg(this.button(`${ICON.reset}<span>复位</span>`, "复位视角（R）", () => this.resetCamera())));
    if (this.onTick) {
      this.animBtn = this.button("", "", () => this.setAnimated(!this.animated));
      br.append(this.seg(this.animBtn));
      this.syncAnimBtn();
    }
  }

  private syncAnimBtn() {
    if (!this.animBtn) return;
    this.animBtn.innerHTML = this.animated ? `${ICON.pause}<span>暂停</span>` : `${ICON.play}<span>动画</span>`;
    this.animBtn.setAttribute("aria-label", this.animated ? "暂停动画" : "播放动画");
    this.animBtn.title = this.animBtn.getAttribute("aria-label")!;
  }

  setAnimated(on: boolean) {
    this.animated = on && !!this.onTick;
    this.syncAnimBtn();
    this.invalidate();
  }

  /** 显示情境提示；ms>0 时自动淡出 */
  showHint(text: string, ms = 0) {
    if (!this.hintEl) return;
    clearTimeout(this.hintTimer);
    this.hintEl.innerHTML = `${ICON.info}<span></span>`;
    (this.hintEl.lastChild as HTMLElement).textContent = text;
    this.hintEl.removeAttribute("data-hidden");
    if (ms > 0) this.hintTimer = window.setTimeout(() => this.hintEl?.setAttribute("data-hidden", ""), ms);
  }

  private hideHint() {
    this.hintEl?.setAttribute("data-hidden", "");
  }

  // ———————————————————— 标签 v2 ————————————————————

  private drawLabels() {
    const { width: w, height: h } = this.size();
    const p = this.palette;
    while (this.labelPool.length < this.labels.length) {
      const el = document.createElement("div");
      el.className = "e3d-l";
      el.innerHTML = '<div class="e3d-stem"></div><div class="e3d-pin"></div><div class="e3d-card"><div class="e3d-t"><i></i><b></b></div><div class="e3d-s"></div></div>';
      this.labelLayer.appendChild(el);
      this.labelPool.push(el);
    }
    this.labelPool.forEach((el, i) => {
      if (i >= this.labels.length) el.style.display = "none";
    });

    const order = this.labels
      .map((lb, i) => ({ lb, i, rank: lb.level === "primary" ? 0 : lb.level === "hint" ? 2 : 1 }))
      .sort((a, b) => a.rank - b.rank);
    const placed: { x: number; y: number; w: number; h: number }[] = [];

    for (const { lb, i } of order) {
      const el = this.labelPool[i];
      this.tempVec.copy(lb.pos).project(this.camera);
      const sx = (this.tempVec.x * 0.5 + 0.5) * w;
      const sy = (-this.tempVec.y * 0.5 + 0.5) * h;
      if (this.tempVec.z > 1 || this.tempVec.z < -1 || sx < -20 || sx > w + 20 || sy < 0 || sy > h + 20) {
        el.style.display = "none";
        continue;
      }
      el.style.display = "";
      const card = el.lastElementChild as HTMLElement;
      const key = `${lb.title}|${lb.sub ?? ""}|${lb.level ?? ""}|${lb.accent ?? ""}|${lb.alert ? 1 : 0}|${this.theme}`;
      if (el.dataset.key !== key) {
        el.dataset.key = key;
        (card.querySelector("b") as HTMLElement).textContent = lb.title;
        const sub = card.querySelector(".e3d-s") as HTMLElement;
        sub.textContent = lb.sub ?? "";
        sub.style.display = lb.sub ? "" : "none";
        el.dataset.level = lb.level ?? "secondary";
        if (lb.alert) el.dataset.alert = "";
        else delete el.dataset.alert;
        el.style.setProperty("--c", lb.alert ? p.errCss : lb.accent ?? p.signalCss);
        el.dataset.w = String(card.offsetWidth);
        el.dataset.h = String(card.offsetHeight);
      }
      const cw = Number(el.dataset.w) || 80;
      const ch = Number(el.dataset.h) || 30;
      let stem = lb.level === "hint" ? 10 : 18;
      let cx = Math.max(6, Math.min(w - cw - 6, sx - cw / 2));
      let top = Math.max(6, sy - stem - ch);
      for (let k = 0; k < 6; k++) {
        const hit = placed.find((r) => cx < r.x + r.w + 4 && cx + cw + 4 > r.x && top < r.y + r.h + 4 && top + ch + 4 > r.y);
        if (!hit) break;
        // At the upper edge, use the free side instead of stacking both cards at y=6.
        if (hit.y >= ch + 12) top = hit.y - ch - 6;
        else if (hit.x >= cw + 12) cx = hit.x - cw - 6;
        else if (hit.x + hit.w + cw + 12 <= w) cx = hit.x + hit.w + 6;
        else top = hit.y + hit.h + 6;
      }
      stem = sy - top - ch;
      cx = Math.max(6, Math.min(w - cw - 6, cx));
      placed.push({ x: cx, y: top, w: cw, h: ch });
      el.style.transform = `translate(${sx}px, ${sy}px)`;
      card.style.transform = `translate(${cx - sx}px, ${-stem}px)`;
      const line = el.firstElementChild as HTMLElement;
      const dx = Math.max(cx, Math.min(sx, cx + cw)) - sx;
      const dy = Math.max(top, Math.min(sy, top + ch)) - sy;
      line.style.height = `${Math.hypot(dx, dy)}px`;
      line.style.transformOrigin = "bottom";
      line.style.transform = `rotate(${Math.atan2(dx, -dy)}rad)`;
    }
  }

  // ———————————————————— 直接操控 ————————————————————

  /** 注册可沿单轴拖拽的物体（世界坐标 min/max） */
  addDraggable(obj: T.Object3D, opt: Edu3DDraggable) {
    this.draggables.set(obj, opt);
  }

  private pick(e: PointerEvent): T.Object3D | undefined {
    if (!this.draggables.size) return undefined;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects([...this.draggables.keys()], true);
    for (const h of hits) {
      let o: T.Object3D | null = h.object;
      while (o && !this.draggables.has(o)) o = o.parent;
      if (o) return o;
    }
    return undefined;
  }

  private setHover(obj?: T.Object3D) {
    if (this.hovered === obj) return;
    if (this.hovered) tint(this.hovered, null);
    this.hovered = obj;
    if (obj) tint(obj, this.palette.focus);
    this.renderer.domElement.style.cursor = obj ? "grab" : "";
    const hint = obj ? this.draggables.get(obj)?.hint : undefined;
    if (hint) this.showHint(hint);
    else if (!obj) this.hideHint();
    this.invalidate();
  }

  private bindPointer() {
    const cvs = this.renderer.domElement;
    const move = (e: PointerEvent) => {
      if (this.drag) {
        const d = this.drag;
        const rect = cvs.getBoundingClientRect();
        this.ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
        this.raycaster.setFromCamera(this.ndc, this.camera);
        const pt = this.raycaster.ray.intersectPlane(d.plane, this.tempVec);
        if (pt) {
          const v = Math.max(d.opt.min, Math.min(d.opt.max, pt[d.opt.axis] - d.offset));
          if (Math.abs(v - d.value) > 1e-4) {
            d.value = v;
            d.opt.onDrag(v);
          }
        }
        return;
      }
      if (e.pointerType === "mouse") this.setHover(this.pick(e));
    };
    const down = (e: PointerEvent) => {
      const obj = this.pick(e);
      if (!obj) return;
      const opt = this.draggables.get(obj)!;
      const axis = new T.Vector3(opt.axis === "x" ? 1 : 0, opt.axis === "y" ? 1 : 0, opt.axis === "z" ? 1 : 0);
      const camDir = this.camera.getWorldDirection(new T.Vector3());
      const n = camDir.sub(axis.clone().multiplyScalar(camDir.dot(axis))).normalize();
      const wp = obj.getWorldPosition(new T.Vector3());
      const plane = new T.Plane().setFromNormalAndCoplanarPoint(n, wp);
      const rect = cvs.getBoundingClientRect();
      this.ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      this.raycaster.setFromCamera(this.ndc, this.camera);
      const hit = this.raycaster.ray.intersectPlane(plane, new T.Vector3());
      const cur = obj.position[opt.axis];
      this.drag = { obj, opt, plane, offset: hit ? hit[opt.axis] - cur : 0, pointerId: e.pointerId, value: cur };
      this.controls.enabled = false;
      cvs.setPointerCapture(e.pointerId);
      cvs.style.cursor = "grabbing";
      this.setHover(obj);
      this.showGuide(obj, opt);
      e.preventDefault();
      e.stopImmediatePropagation();
      this.invalidate();
    };
    const up = (e: PointerEvent) => {
      if (!this.drag || e.pointerId !== this.drag.pointerId) return;
      const d = this.drag;
      this.drag = undefined;
      this.controls.enabled = true;
      cvs.releasePointerCapture?.(e.pointerId);
      cvs.style.cursor = this.hovered ? "grab" : "";
      this.hideGuide();
      d.opt.onEnd?.(d.value);
      if (e.pointerType !== "mouse") this.setHover(undefined);
      this.invalidate();
    };
    const leave = () => {
      if (!this.drag) this.setHover(undefined);
    };
    const dbl = (e: MouseEvent) => {
      if (!this.pick(e as PointerEvent)) this.resetCamera();
    };
    cvs.addEventListener("pointermove", move);
    cvs.addEventListener("pointerdown", down, { capture: true });
    cvs.addEventListener("pointerup", up);
    cvs.addEventListener("pointercancel", up);
    cvs.addEventListener("pointerleave", leave);
    cvs.addEventListener("dblclick", dbl);
    this.cleanups.push(() => {
      cvs.removeEventListener("pointermove", move);
      cvs.removeEventListener("pointerdown", down, { capture: true });
      cvs.removeEventListener("pointerup", up);
      cvs.removeEventListener("pointercancel", up);
      cvs.removeEventListener("pointerleave", leave);
      cvs.removeEventListener("dblclick", dbl);
    });
  }

  private showGuide(obj: T.Object3D, opt: Edu3DDraggable) {
    this.hideGuide();
    const wp = obj.getWorldPosition(new T.Vector3());
    const a = wp.clone();
    const b = wp.clone();
    a[opt.axis] = opt.min;
    b[opt.axis] = opt.max;
    if (opt.axis !== "y") a.y = b.y = 0.02;
    const geo = new T.BufferGeometry().setFromPoints([a, b]);
    const mat = new T.LineDashedMaterial({ color: this.palette.focus, dashSize: 0.14, gapSize: 0.1, transparent: true, opacity: 0.9 });
    this.guide = new T.Line(geo, mat);
    this.guide.computeLineDistances();
    this.scene.add(this.guide);
  }

  private hideGuide() {
    if (!this.guide) return;
    this.scene.remove(this.guide);
    disposeTree(this.guide);
    this.guide = undefined;
  }

  private bindKeyboard() {
    const cvs = this.renderer.domElement;
    const key = (e: KeyboardEvent) => {
      const off = this.camera.position.clone().sub(this.controls.target);
      const sph = new T.Spherical().setFromVector3(off);
      let handled = true;
      if (e.key === "ArrowLeft") sph.theta -= 0.12;
      else if (e.key === "ArrowRight") sph.theta += 0.12;
      else if (e.key === "ArrowUp") sph.phi = Math.max(this.controls.minPolarAngle, sph.phi - 0.08);
      else if (e.key === "ArrowDown") sph.phi = Math.min(this.controls.maxPolarAngle, sph.phi + 0.08);
      else if (e.key === "+" || e.key === "=") sph.radius = Math.max(this.controls.minDistance, sph.radius * 0.9);
      else if (e.key === "-" || e.key === "_") sph.radius = Math.min(this.controls.maxDistance, sph.radius * 1.1);
      else if (e.key === "r" || e.key === "R") {
        this.resetCamera();
        e.preventDefault();
        return;
      } else if (/^[1-9]$/.test(e.key) && this.views[Number(e.key) - 1]) {
        this.flyTo(Number(e.key) - 1);
        e.preventDefault();
        return;
      } else handled = false;
      if (!handled) return;
      e.preventDefault();
      this.flight = undefined;
      this.setActiveView(-1);
      this.camera.position.copy(this.controls.target).add(new T.Vector3().setFromSpherical(sph));
      this.controls.update();
      this.invalidate();
    };
    cvs.addEventListener("keydown", key);
    this.cleanups.push(() => cvs.removeEventListener("keydown", key));
  }

  // ———————————————————— 销毁 ————————————————————

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.hintTimer);
    this.ro.disconnect();
    this.io?.disconnect();
    this.cleanups.forEach((f) => f());
    this.clearWorld();
    this.hideGuide();
    disposeTree(this.grid);
    disposeTree(this.shadowCatcher);
    this.bgTex?.dispose();
    this.envRT?.dispose();
    this.pmrem.dispose();
    this.composer?.dispose();
    this.bloomPass?.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.root.remove();
  }
}

function disposeTree(root: T.Object3D) {
  root.traverse((obj) => {
    const m = obj as T.Mesh;
    if (m.isMesh || (obj as T.Line).isLine || (obj as T.Points).isPoints) {
      m.geometry?.dispose();
      const mat = m.material;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    }
  });
}

/** 悬停高亮：对 Standard 材质叠加 focus 色自发光；color=null 恢复 */
function tint(root: T.Object3D, color: number | null) {
  root.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      const sm = mat as T.MeshStandardMaterial;
      if (!sm.isMeshStandardMaterial) continue;
      if (color === null) {
        if (sm.userData.tintSaved) {
          sm.emissive.setHex(sm.userData.tintSaved[0]);
          sm.emissiveIntensity = sm.userData.tintSaved[1];
          delete sm.userData.tintSaved;
        }
      } else {
        sm.userData.tintSaved ??= [sm.emissive.getHex(), sm.emissiveIntensity];
        sm.emissive.setHex(color);
        sm.emissiveIntensity = 0.45;
      }
    }
  });
}

export function themeFromHost(el: HTMLElement): Edu3DTheme {
  const t = el.getAttribute("theme");
  return t === "light" || t === "projector" ? t : "dark";
}
