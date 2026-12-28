import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  buildTheaterArchitecture,
  createTheaterStage,
} from "./museum-stage";
import type { TheaterStage, TheaterStageKind } from "./museum-stage";
import { ScienceAvatar } from "./museum-avatar";
import { MuseumSpatialAudio } from "./museum-audio";

import {disposeTree} from "./packages/core/src/dispose-tree.ts";
import {MuseumTick, MuseumExhibit, SUBJECT_COLOR, SUBJECT_LABEL, SUBJECT_CSS, DARK_METAL, getContactShadow, addBox, addRod, FEATURE_CHEM, MUSEUM_EXHIBITS, SmartboardChannel, SMARTBOARD_CHANNELS} from "./museum/exhibits";
export { MUSEUM_EXHIBITS, SMARTBOARD_CHANNELS, type MuseumExhibit, type SmartboardChannel } from "./museum/exhibits";
export interface MuseumNearbyTarget {
  name: string;
  title: string;
  isSmartboard?: boolean;
}

export interface MuseumCallbacks {
  onSelect?: (exhibit: MuseumExhibit | null) => void;
  onTourChange?: (playing: boolean) => void;
  onScreenChange?: (channel: SmartboardChannel, focused: boolean) => void;
  onNearbyChange?: (nearby: MuseumNearbyTarget | null) => void;
}

export type MuseumZone = "center" | "it" | "chemistry" | "physics" | "tech" | "geography";

/** Full-viewport dark science museum with real component exhibits. */
export class ScienceMuseum3D {
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera: T.PerspectiveCamera;
  private ro: ResizeObserver;
  private raycaster = new T.Raycaster();
  private pointer = new T.Vector2();
  private pickables: Array<{ mesh: T.Object3D; exhibit: MuseumExhibit }> = [];
  private ticks: Array<{ exhibit: MuseumExhibit; tick: MuseumTick; sec: number; activity: number }> = [];
  private stages = new Map<MuseumExhibit, TheaterStage>();
  private exhibitRoots = new Map<MuseumExhibit, T.Group>();
  private exhibitLights = new Map<MuseumExhibit, T.SpotLight>();
  private disposers: Array<() => void> = [];
  private keys = new Set<string>();
  private viewMode: "curated" | "roam" = "curated";
  private yaw = 0;
  private pitch = -0.06;
  private pos = new T.Vector3(1.2, 4.6, 19.6);
  private lookAt = new T.Vector3(1.2, 3.22, -3.5);
  private targetPos: T.Vector3 | null = null;
  private targetYaw: number | null = null;
  private targetPitch: number | null = null;
  private orbitCenter = new T.Spherical();
  private dragging = false;
  private dragPointerId: number | null = null;
  private dragMoved = 0;
  private lastX = 0;
  private lastY = 0;
  private lastSec = 0;
  private rafId = 0;
  private covered=false;
  private frameFence: WebGLSync | null = null;
  private pixelLimit=2;
  private slowFrames=0;
  setCovered(covered:boolean) {
    this.covered=covered;
    if(covered)this.keys.clear();
  }
  private disposed = false;
  private pmrem?: T.PMREMGenerator;
  private envRT?: T.WebGLRenderTarget;
  private onSelect?: (exhibit: MuseumExhibit | null) => void;
  private onTourChange?: (playing: boolean) => void;
  private onScreenChange?: (channel: SmartboardChannel, focused: boolean) => void;
  private onNearbyChange?: (nearby: MuseumNearbyTarget | null) => void;
  private nearbyKey = "";
  private floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  private selected: MuseumExhibit | null = null;
  private opticsTick?: MuseumTick;
  private floatingShip: { node: T.Object3D; baseY: number } | null = null;
  private bobPhase = 0;
  private tourPlaying = false;
  private tourElapsed = 0;
  private motionPlaying = true;
  private motionRate = 1;
  private motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  private screenMesh?: T.Mesh;
  private screenCanvas?: HTMLCanvasElement;
  private screenCtx?: CanvasRenderingContext2D;
  private screenTex?: T.CanvasTexture;
  private screenChannelIndex = 0;
  private screenAutoCycle = true;
  private screenCycleElapsed = 0;
  private screenLastDraw = -1;
  private screenFocused = false;
  private avatar: ScienceAvatar;
  private audio = new MuseumSpatialAudio();
  private roamDistance = 3.6;
  private archTick?: (sec: number) => void;

  constructor(container: HTMLElement, cb: MuseumCallbacks = {}) {
    this.onSelect = cb.onSelect;
    this.onTourChange = cb.onTourChange;
    this.onScreenChange = cb.onScreenChange;
    this.onNearbyChange = cb.onNearbyChange;
    const width = Math.max(300, container.clientWidth || 960);
    const height = Math.max(300, container.clientHeight || 600);
    const compact = Math.min(width, height) <= 520;
    this.pixelLimit = compact ? 1.25 : 2;
    this.scene.background = new T.Color(0x161f24);
    this.scene.fog = new T.FogExp2(0x161f24, 0.011);

    this.renderer = new T.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelLimit));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.shadowMap.enabled = !compact;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.domElement.style.cssText = "display:block;width:100%;height:100%;cursor:grab;touch-action:none;";
    this.renderer.domElement.dataset.museumScene = "dark-tech";
    this.renderer.domElement.dataset.exhibits = String(MUSEUM_EXHIBITS.length);
    this.renderer.domElement.dataset.viewMode = this.viewMode;
    this.renderer.domElement.dataset.tourPlaying = "false";
    this.renderer.domElement.dataset.motionPlaying = "true";
    this.renderer.domElement.dataset.focalLength = "12";
    this.renderer.domElement.dataset.imageDistance = "20";
    container.appendChild(this.renderer.domElement);

    this.pmrem = new T.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.envRT = this.pmrem.fromScene(room, 0.04);
    disposeTree(room);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.68;

    this.camera = new T.PerspectiveCamera(this.cameraFov(width, height), width / height, 0.1, 120);
    this.buildArchitecture();
    this.buildSmartboard();
    this.buildExhibits();
    this.avatar = new ScienceAvatar();
    this.scene.add(this.avatar.root);
    this.selected = MUSEUM_EXHIBITS[0];
    this.updateSelection();
    this.moveTo(this.pos, this.lookAt);

    this.ro = new ResizeObserver(() => this.resize(container));
    this.ro.observe(container);
    this.bindEvents(this.renderer.domElement);
    this.motionQuery.addEventListener("change", this.onMotionChange);

    // Keep input responsive on projection PCs. Never queue another costly museum
    // frame while the GPU is still drawing the last one.
    const gl=this.renderer.getContext() as WebGL2RenderingContext;
    this.renderer.transmissionResolutionScale=.5;
    let previous=0;
    const loop = () => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(loop);
      if(this.covered || document.hidden){ previous=0;return; }
      if(this.frameFence){
        if(gl.clientWaitSync(this.frameFence,0,0)===gl.TIMEOUT_EXPIRED)return;
        gl.deleteSync(this.frameFence);
        this.frameFence=null;
      }
      const now=performance.now();
      if(previous && now-previous>120 && this.pixelLimit>.65){
        if(++this.slowFrames>=3){
          this.pixelLimit=Math.max(.65,Math.min(window.devicePixelRatio||1,this.pixelLimit)*.7);
          this.renderer.setPixelRatio(this.pixelLimit);
          this.slowFrames=0;
        }
      }else this.slowFrames=0;
      previous=now;
      this.step(now*.001);
      this.renderer.render(this.scene, this.camera);
      this.frameFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      gl.flush();
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private buildArchitecture() {
    this.archTick = buildTheaterArchitecture(this.scene);
  }

  private buildSmartboard() {
    const group = new T.Group();
    group.name = "classroom-smartboard";
    group.position.set(0.4, 4.18, -14.34);

    // Sleek dark anodized aluminum bezel
    const bezelMat = new T.MeshStandardMaterial({
      color: 0x161d22,
      roughness: 0.32,
      metalness: 0.78,
    });
    const trimMat = new T.MeshStandardMaterial({
      color: 0x7c8d94,
      roughness: 0.28,
      metalness: 0.85,
    });
    const bezel = new T.Mesh(new T.BoxGeometry(9.64, 5.04, 0.14), bezelMat);
    bezel.position.z = -0.05;
    group.add(bezel);

    // Bottom pen & eraser ledge
    const tray = new T.Mesh(new T.BoxGeometry(9.64, 0.1, 0.24), trimMat);
    tray.position.set(0, -2.54, 0.06);
    group.add(tray);
    for (const [sx, col] of [[-1.6, 0x2dd4bf], [-1.15, 0xf59e0b]] as const) {
      const pen = new T.Mesh(
        new T.CylinderGeometry(0.028, 0.028, 0.32, 10),
        new T.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.4 }),
      );
      pen.rotation.z = Math.PI / 2;
      pen.position.set(sx, -2.47, 0.12);
      group.add(pen);
    }
    // Top classroom camera bar
    const camBar = new T.Mesh(new T.BoxGeometry(0.9, 0.12, 0.16), bezelMat);
    camBar.position.set(0, 2.58, 0.04);
    group.add(camBar);

    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 540;
    const ctx = canvas.getContext("2d")!;
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;

    const screenMat = new T.MeshBasicMaterial({ map: tex });
    const screen = new T.Mesh(new T.PlaneGeometry(9.36, 4.78), screenMat);
    screen.position.z = 0.03;
    screen.name = "smartboard-screen";
    group.add(screen);

    this.scene.add(group);
    this.screenMesh = screen;
    this.screenCanvas = canvas;
    this.screenCtx = ctx;
    this.screenTex = tex;
    this.drawSmartboard(0);
  }

  private drawSmartboard(sec: number) {
    const c = this.screenCtx;
    const cv = this.screenCanvas;
    if (!c || !cv || !this.screenTex) return;
    const W = cv.width;
    const H = cv.height;
    const ch = SMARTBOARD_CHANNELS[this.screenChannelIndex] ?? SMARTBOARD_CHANNELS[0];

    // Deep crisp classroom smartboard background
    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0b1419");
    bg.addColorStop(1, "#0f1c22");
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // Subtle coordinate grid
    c.strokeStyle = "rgba(180, 215, 220, 0.06)";
    c.lineWidth = 1;
    for (let x = 48; x < W; x += 48) {
      c.beginPath();
      c.moveTo(x, 78);
      c.lineTo(x, H - 54);
      c.stroke();
    }
    for (let y = 96; y < H - 54; y += 48) {
      c.beginPath();
      c.moveTo(36, y);
      c.lineTo(W - 36, y);
      c.stroke();
    }

    // Header bar
    c.fillStyle = "rgba(255,255,255,0.04)";
    c.fillRect(0, 0, W, 68);
    c.fillStyle = ch.accent;
    c.fillRect(0, 66, W, 2);

    // Subject pill
    c.fillStyle = ch.accent;
    c.globalAlpha = 0.18;
    c.fillRect(28, 18, 96, 32);
    c.globalAlpha = 1;
    c.fillStyle = ch.accent;
    c.font = "700 17px system-ui, sans-serif";
    c.fillText(ch.subject, 44, 40);

    // Component title & tag
    c.fillStyle = "#f2f7f6";
    c.font = "700 24px system-ui, sans-serif";
    c.fillText(ch.title, 142, 42);
    c.fillStyle = "rgba(200,224,228,0.65)";
    c.font = "600 16px Consolas, monospace";
    c.fillText(`<${ch.tag}>`, 450, 41);
    c.fillStyle = ch.accent;
    c.font = "600 15px Consolas, monospace";
    c.fillText("EduKit 2D 智慧大屏 · LIVE", W - 248, 41);

    // Main live 2D visualization area
    const px = 48;
    const py = 96;
    const pw = W - 96;
    const ph = H - 170;

    if (ch.id === "signal") {
      // Live sine wave + quantization staircase + sample dots
      const midY = py + ph * 0.52;
      const amp = ph * 0.36;
      const samples = 16;
      c.strokeStyle = "rgba(148, 163, 184, 0.25)";
      c.beginPath();
      c.moveTo(px, midY);
      c.lineTo(px + pw, midY);
      c.stroke();

      // Continuous wave
      c.strokeStyle = "#38bdf8";
      c.lineWidth = 3.5;
      c.beginPath();
      for (let i = 0; i <= 160; i++) {
        const u = i / 160;
        const x = px + u * pw;
        const y = midY - Math.sin(u * Math.PI * 4 + sec * 1.4) * amp;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      // Quantized staircase + sample points
      c.strokeStyle = "#f59e0b";
      c.lineWidth = 3;
      c.beginPath();
      for (let i = 0; i < samples; i++) {
        const u = i / samples;
        const nextU = (i + 1) / samples;
        const val = Math.sin(u * Math.PI * 4 + sec * 1.4);
        const q = Math.round(val * 3.5) / 3.5;
        const x0 = px + u * pw;
        const x1 = px + nextU * pw;
        const yq = midY - q * amp;
        if (i === 0) c.moveTo(x0, yq);
        else c.lineTo(x0, yq);
        c.lineTo(x1, yq);
      }
      c.stroke();

      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const x = px + u * pw;
        const y = midY - Math.sin(u * Math.PI * 4 + sec * 1.4) * amp;
        c.fillStyle = "#2dd4bf";
        c.beginPath();
        c.arc(x, y, 6, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = "#9fd8d2";
      c.font = "600 18px Consolas, monospace";
      c.fillText("采样率 16 Hz · 3-bit 量化 · 实时码字: 101 110 111 100 010", px, py + ph + 16);
    } else if (ch.id === "math-function") {
      // Parabola + moving tangent line
      const cx = px + pw * 0.5;
      const cy = py + ph * 0.72;
      c.strokeStyle = "rgba(180,210,220,0.3)";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(px, cy);
      c.lineTo(px + pw, cy);
      c.moveTo(cx, py);
      c.lineTo(cx, py + ph);
      c.stroke();

      const toX = (v: number) => cx + v * 95;
      const toY = (v: number) => cy - v * 42;
      c.strokeStyle = "#818cf8";
      c.lineWidth = 4;
      c.beginPath();
      for (let i = -40; i <= 40; i++) {
        const xv = i * 0.1;
        const yv = 0.55 * xv * xv - 0.6;
        if (i === -40) c.moveTo(toX(xv), toY(yv));
        else c.lineTo(toX(xv), toY(yv));
      }
      c.stroke();

      const x0 = Math.sin(sec * 0.85) * 2.2;
      const y0 = 0.55 * x0 * x0 - 0.6;
      const slope = 1.1 * x0;
      c.strokeStyle = "#f59e0b";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(toX(x0 - 1.6), toY(y0 - slope * 1.6));
      c.lineTo(toX(x0 + 1.6), toY(y0 + slope * 1.6));
      c.stroke();

      c.fillStyle = "#f59e0b";
      c.beginPath();
      c.arc(toX(x0), toY(y0), 8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#c7d2fe";
      c.font = "600 18px Consolas, monospace";
      c.fillText(`f(x) = 0.55x² - 0.6   |   x₀ = ${x0.toFixed(2)}   f'(x₀) = ${slope.toFixed(2)}`, px, py + ph + 16);
    } else if (ch.id === "sort-search") {
      // Animated sorting height bars
      const vals = [38, 72, 26, 88, 54, 66, 18, 94, 46, 78, 32, 62];
      const active = Math.floor(sec * 2.2) % (vals.length - 1);
      const barW = (pw - 24) / vals.length;
      vals.forEach((v, i) => {
        const h = (v / 100) * (ph - 30);
        const x = px + 12 + i * barW;
        const y = py + ph - h - 10;
        const isHi = i === active || i === active + 1;
        c.fillStyle = isHi ? "#f59e0b" : "#38bdf8";
        c.globalAlpha = isHi ? 1 : 0.72;
        c.fillRect(x + 6, y, barW - 14, h);
        c.globalAlpha = 1;
        c.fillStyle = "#e2f1f8";
        c.font = "600 15px Consolas, monospace";
        c.fillText(String(v), x + 16, y - 8);
      });
      c.fillStyle = "#7dd3fc";
      c.font = "600 18px Consolas, monospace";
      c.fillText(`冒泡排序步进对比 · 当前比较索引 [${active}, ${active + 1}]`, px, py + ph + 16);
    } else if (ch.id === "math-simpson") {
      // Simpson's paradox grouped vs merged bars
      const groups = [
        { label: "轻症组", a: 0.8, b: 0.75 },
        { label: "重症组", a: 0.4, b: 0.3 },
        { label: "合并总计 (反转!)", a: 0.44, b: 0.71 },
      ];
      const pulse = 0.8 + 0.2 * Math.sin(sec * 3);
      groups.forEach((g, idx) => {
        const gx = px + 36 + idx * 305;
        const ha = g.a * (ph - 60);
        const hb = g.b * (ph - 60);
        c.fillStyle = idx === 2 ? `rgba(245, 158, 11, ${pulse})` : "#2dd4bf";
        c.fillRect(gx, py + ph - 30 - ha, 82, ha);
        c.fillStyle = idx === 2 ? "#fb7185" : "#64748b";
        c.fillRect(gx + 98, py + ph - 30 - hb, 82, hb);
        c.fillStyle = "#f1f5f9";
        c.font = "700 17px system-ui, sans-serif";
        c.fillText(g.label, gx + 14, py + ph - 4);
        c.font = "700 16px Consolas, monospace";
        c.fillText(`${Math.round(g.a * 100)}%`, gx + 18, py + ph - 38 - ha);
        c.fillText(`${Math.round(g.b * 100)}%`, gx + 116, py + ph - 38 - hb);
      });
      c.fillStyle = "#fde68a";
      c.font = "600 18px system-ui, sans-serif";
      c.fillText("分组均是方案 A 胜出，但样本权重差异导致合并后方案 B 反超", px, py + ph + 20);
    } else if (ch.id === "sci-heat") {
      // 3 exponential heating curves converging to 80°C
      const mats = [
        { name: "铜块 (升温最快)", k: 0.22, col: "#fb7185" },
        { name: "铝块 (次之)", k: 0.13, col: "#38bdf8" },
        { name: "木块 (最慢)", k: 0.055, col: "#fbbf24" },
      ];
      const prog = ((sec * 0.18) % 1) * 0.85 + 0.15;
      c.strokeStyle = "rgba(255,255,255,0.28)";
      c.setLineDash([8, 6]);
      c.beginPath();
      c.moveTo(px, py + 36);
      c.lineTo(px + pw, py + 36);
      c.stroke();
      c.setLineDash([]);
      mats.forEach((m, idx) => {
        c.strokeStyle = m.col;
        c.lineWidth = 4;
        c.beginPath();
        for (let i = 0; i <= 80; i++) {
          const u = (i / 80) * prog;
          const t = u * 30;
          const temp = 20 + 60 * (1 - Math.exp(-m.k * t));
          const x = px + u * pw;
          const y = py + ph - 20 - ((temp - 20) / 60) * (ph - 56);
          if (i === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.stroke();
        c.fillStyle = m.col;
        c.font = "600 16px system-ui, sans-serif";
        c.fillText(m.name, px + 18 + idx * 210, py + 24);
      });
      c.fillStyle = "#fda4af";
      c.font = "600 18px system-ui, sans-serif";
      c.fillText("不同导热材料升温快慢不同，但充分长时间后都趋近同一环境温度 80°C", px, py + ph + 16);
    } else {
      // Climate chart: 12 monthly precipitation bars + red temperature curve
      const rain = [25, 32, 48, 72, 120, 185, 220, 195, 110, 62, 38, 22];
      const temp = [4, 6, 11, 17, 22, 26, 29, 28, 23, 17, 11, 6];
      const step = pw / 12;
      const hiMonth = Math.floor(sec * 1.4) % 12;
      rain.forEach((r, i) => {
        const h = (r / 240) * (ph - 40);
        const x = px + i * step + 14;
        c.fillStyle = i === hiMonth ? "#4ade80" : "rgba(56, 189, 248, 0.55)";
        c.fillRect(x, py + ph - 26 - h, step - 28, h);
        c.fillStyle = "#94a3b8";
        c.font = "600 14px Consolas, monospace";
        c.fillText(`${i + 1}月`, x + 6, py + ph - 4);
      });
      c.strokeStyle = "#fb7185";
      c.lineWidth = 4;
      c.beginPath();
      temp.forEach((t, i) => {
        const x = px + i * step + step * 0.5;
        const y = py + ph - 30 - (t / 34) * (ph - 50);
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      });
      c.stroke();
      c.fillStyle = "#86efac";
      c.font = "600 18px system-ui, sans-serif";
      c.fillText(`当前月: ${hiMonth + 1}月 · 气温 ${temp[hiMonth]}°C · 降水 ${rain[hiMonth]} mm`, px, py + ph + 16);
    }

    // Bottom channel indicator bar
    c.fillStyle = "rgba(255,255,255,0.04)";
    c.fillRect(0, H - 44, W, 44);
    const shortLabels = ["信号数字化", "函数与切线", "排序与查找", "辛普森悖论", "热平衡曲线", "气温降水图"];
    SMARTBOARD_CHANNELS.forEach((item, idx) => {
      const active = idx === this.screenChannelIndex;
      const ix = 28 + idx * 162;
      c.fillStyle = active ? item.accent : "rgba(180,210,215,0.48)";
      c.font = active ? "700 14px system-ui, sans-serif" : "500 14px system-ui, sans-serif";
      c.fillText(`${idx + 1}. ${shortLabels[idx] ?? item.title}`, ix, H - 17);
    });

    this.screenTex.needsUpdate = true;
  }

  setScreenChannel(id: string, focus = false) {
    const idx = SMARTBOARD_CHANNELS.findIndex((c) => c.id === id);
    if (idx < 0) return;
    this.screenChannelIndex = idx;
    this.screenAutoCycle = false;
    this.screenCycleElapsed = 0;
    this.drawSmartboard(this.lastSec);
    if (focus) this.focusSmartboard();
    else this.onScreenChange?.(SMARTBOARD_CHANNELS[idx], this.screenFocused);
  }

  focusSmartboard() {
    if (this.disposed) return;
    this.setTourPlaying(false);
    this.viewMode = "curated";
    this.renderer.domElement.dataset.viewMode = this.viewMode;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    this.screenFocused = true;
    this.avatar.walkTo(-3.4, -10.2, 0.4, -14.34);
    this.audio.playFocus(0.4, -14.34);
    this.moveTo(new T.Vector3(0.4, 4.1, -2.2), new T.Vector3(0.4, 4.12, -14.34));
    this.onScreenChange?.(SMARTBOARD_CHANNELS[this.screenChannelIndex], true);
  }

  private addExhibitLight(root: T.Group, color: number, hero: boolean, exhibit: MuseumExhibit) {
    const spot = new T.SpotLight(0xf2eee5, hero ? 150 : 85, 13, 0.55, 0.72, 2);
    spot.userData.baseIntensity = spot.intensity;
    this.exhibitLights.set(exhibit, spot);
    spot.position.set(0, 6.75, 1.3);
    spot.target.position.set(0, 0.6, 0);
    spot.castShadow = hero;
    if (hero) {
      spot.shadow.mapSize.set(512, 512);
      spot.shadow.bias = -0.0002;
      spot.shadow.normalBias = 0.025;
    }
    root.add(spot, spot.target);
    addRod(root, new T.Vector3(0, 7.35, 1.3), new T.Vector3(0, 6.9, 1.3), DARK_METAL, 0.035);
    addBox(root, 0.28, 0.16, 0.28, DARK_METAL, 0, 6.9, 1.3);
    addBox(root, 0.18, 0.025, 0.18, color, 0, 6.8, 1.3, 0.65);
  }

  private stageKind(exhibit: MuseumExhibit): TheaterStageKind {
    if (exhibit.name === "phy-optics") return "optics";
    if (exhibit.name === "sorter") return "sorter";
    if (exhibit.name === "tech-structure") return "truss";
    if (exhibit.name === "geo-graticule") return "globe";
    if (exhibit.name === "phy-circuit") return "circuit";
    if (exhibit.name === "phy-kinematics") return "kinematics";
    return "chemistry";
  }

  private buildExhibits() {
    for (const ex of MUSEUM_EXHIBITS) {
      const color = SUBJECT_COLOR[ex.subject];
      const root = new T.Group();
      root.name = `exhibit:${ex.name}`;
      this.exhibitRoots.set(ex, root);
      root.position.set(ex.pos[0], 0, ex.pos[1]);
      if (ex.display === "floating") {
        // Pick the actual silhouette so the board remains clickable through the gaps.
        ex.build(root, color);
        root.traverse((mesh) => {
          if (mesh instanceof T.Mesh) this.pickables.push({ mesh, exhibit: ex });
        });
        const ship = root.getObjectByName("floating-spacecraft");
        if (ship) this.floatingShip = { node: ship, baseY: ship.position.y };
        this.scene.add(root);
        continue;
      }
      root.lookAt(0, 0, 11);
      const hero = ex.display === "hero";
      if (hero) root.rotation.y = 0;
      const radius = ex.radius ?? 1.4;
      const theaterStage = createTheaterStage(this.stageKind(ex), color);
      root.add(theaterStage.root);
      this.stages.set(ex, theaterStage);

      const contact = new T.Mesh(
        new T.PlaneGeometry(radius * 2.65, radius * 2.65),
        new T.MeshBasicMaterial({
          map: getContactShadow(),
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        }),
      );
      contact.rotation.x = -Math.PI / 2;
      contact.position.y = 0.006;
      if (hero) contact.scale.y = 0.5;
      root.add(contact);

      const stage = new T.Group();
      stage.position.y = theaterStage.surfaceY + 0.02;
      stage.scale.setScalar(ex.scale ?? 1);
      root.add(stage);
      const tick = ex.build(stage, color);
      if (tick) {
        this.ticks.push({ exhibit: ex, tick, sec: 0, activity: 0.18 });
        if (tick.dispose) this.disposers.push(tick.dispose);
        if (ex.name === "phy-optics") this.opticsTick = tick;
      }
      stage.traverse((object) => {
        const mesh = object as T.Mesh;
        if (!mesh.isMesh) return;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const transparent = materials.some((material) => material.transparent);
        const isBgChem = ex.subject === "chemistry" && ex.name !== FEATURE_CHEM;
        mesh.castShadow = !isBgChem && !transparent && !mesh.userData.noShadow;
        mesh.receiveShadow = !transparent;
      });

      if (hero || (ex.radius ?? 0) >= 1.8) this.addExhibitLight(root, color, hero, ex);
      this.scene.add(root);
      for (const mesh of theaterStage.pickMeshes) this.pickables.push({ mesh, exhibit: ex });
      const pick = new T.Mesh(
        new T.CylinderGeometry(radius, radius, hero ? 3.2 : 3.8, 24),
        new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      pick.position.y = theaterStage.surfaceY + 1.35;
      if (hero) pick.scale.z = 0.35;
      root.add(pick);
      this.pickables.push({ mesh: pick, exhibit: ex });
    }
  }

  private updateSelection() {
    if (this.selected) this.renderer.domElement.dataset.selectedExhibit = this.selected.name;
    for (const [exhibit, stage] of this.stages) {
      const root = this.exhibitRoots.get(exhibit);
      if (root) {
        root.visible =
          exhibit.subject !== "chemistry" ||
          exhibit.name === FEATURE_CHEM ||
          this.selected?.subject === "chemistry";
      }
      stage.setSelected(exhibit === this.selected);
      const light = this.exhibitLights.get(exhibit);
      if (light) {
        light.intensity = Number(light.userData.baseIntensity) * (exhibit === this.selected ? 1 : 0.38);
      }
    }
  }

  private resize(container: HTMLElement) {
    if (this.disposed) return;
    const width = Math.max(200, container.clientWidth || 960);
    const height = Math.max(200, container.clientHeight || 600);
    this.camera.fov = this.cameraFov(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelLimit));
    this.renderer.setSize(width, height);
  }

  private cameraFov(width: number, height: number) {
    return width <= 720 && height > width ? 64 : 54;
  }

  private clearCameraTarget() {
    this.targetPos = null;
    this.targetYaw = null;
    this.targetPitch = null;
  }

  private syncCameraAngles(position: T.Vector3, lookAt: T.Vector3) {
    this.yaw = Math.atan2(position.x - lookAt.x, position.z - lookAt.z);
    this.pitch = -Math.atan2(
      position.y - lookAt.y,
      Math.hypot(position.x - lookAt.x, position.z - lookAt.z),
    );
  }

  private moveTo(position: T.Vector3, lookAt: T.Vector3) {
    this.lookAt.copy(lookAt);
    this.targetPos = position.clone();
    this.targetYaw = Math.atan2(position.x - lookAt.x, position.z - lookAt.z);
    this.targetPitch = -Math.atan2(
      position.y - lookAt.y,
      Math.hypot(position.x - lookAt.x, position.z - lookAt.z),
    );
  }

  private endPointerDrag() {
    const dom = this.renderer.domElement;
    if (this.dragPointerId !== null && dom.hasPointerCapture?.(this.dragPointerId)) {
      dom.releasePointerCapture(this.dragPointerId);
    }
    this.dragging = false;
    this.dragPointerId = null;
    this.dragMoved = 0;
    dom.style.cursor = "grab";
  }

  private onKeyDown = (event: KeyboardEvent) => {
    this.audio.unlock();
    if (this.disposed || event.defaultPrevented || this.viewMode !== "roam") {
      this.keys.clear();
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    const editing = target?.closest("input, textarea, select, [contenteditable='true']");
    const dialogOpen = document.querySelector('[role="dialog"][aria-modal="true"]:not([hidden])');
    if (editing || dialogOpen) {
      this.keys.clear();
      return;
    }
    const key = event.key.toLowerCase();
    if (key === "e" && this.viewMode === "roam" && this.nearbyKey) {
      event.preventDefault();
      if (this.nearbyKey === "__smartboard__") {
        this.focusSmartboard();
      } else {
        const target = MUSEUM_EXHIBITS.find((ex) => ex.name === this.nearbyKey);
        if (target) this.focusExhibit(target);
      }
      return;
    }
    if (!["w", "a", "s", "d", "shift", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) return;
    event.preventDefault();
    this.setTourPlaying(false);
    this.clearCameraTarget();
    this.keys.add(key);
  };

  private onKeyUp = (event: KeyboardEvent) => this.keys.delete(event.key.toLowerCase());
  private onWindowBlur = () => {
    this.keys.clear();
    this.endPointerDrag();
  };
  private onVisibilityChange = () => {
    if (document.hidden) {
      this.onWindowBlur();
      this.setTourPlaying(false);
    }
  };
  private onMotionChange = () => {
    this.lastSec = 0;
  };

  private onPointerDown = (event: PointerEvent) => {
    this.audio.unlock();
    if (this.disposed || this.dragging || (event.pointerType === "mouse" && event.button !== 0)) return;
    this.setTourPlaying(false);
    this.clearCameraTarget();
    this.orbitCenter.setFromVector3(this.pos.clone().sub(this.lookAt));
    this.dragging = true;
    this.dragPointerId = event.pointerId;
    this.dragMoved = 0;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    this.renderer.domElement.setPointerCapture?.(event.pointerId);
    this.renderer.domElement.style.cursor = "grabbing";
  };

  private onPointerMove = (event: PointerEvent) => {
    if (this.disposed) return;
    if (!this.dragging || event.pointerId !== this.dragPointerId) {
      if (event.target === this.renderer.domElement && event.pointerType === "mouse") {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.pointer.set(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          -((event.clientY - rect.top) / rect.height) * 2 + 1,
        );
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const targets = [
          ...this.pickables.map((item) => item.mesh),
          ...(this.screenMesh ? [this.screenMesh] : []),
          ...this.avatar.pickMeshes,
        ];
        const hit = this.raycaster.intersectObjects(targets, false)[0];
        this.renderer.domElement.style.cursor = hit ? "pointer" : "grab";
      }
      return;
    }
    const dx = event.clientX - this.lastX;
    const dy = event.clientY - this.lastY;
    this.dragMoved += Math.abs(dx) + Math.abs(dy);
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    if (this.viewMode === "curated") {
      const orbit = new T.Spherical().setFromVector3(this.pos.clone().sub(this.lookAt));
      orbit.theta = T.MathUtils.clamp(
        orbit.theta - dx * 0.0032,
        this.orbitCenter.theta - 0.48,
        this.orbitCenter.theta + 0.48,
      );
      orbit.phi = T.MathUtils.clamp(orbit.phi - dy * 0.0024, 0.55, 1.45);
      this.pos.copy(new T.Vector3().setFromSpherical(orbit).add(this.lookAt));
      this.syncCameraAngles(this.pos, this.lookAt);
    } else {
      this.yaw = Math.atan2(Math.sin(this.yaw - dx * 0.0045), Math.cos(this.yaw - dx * 0.0045));
      this.pitch = Math.max(-0.65, Math.min(0.45, this.pitch - dy * 0.0035));
    }
  };

  private onPointerUp = (event: PointerEvent) => {
    if (!this.dragging || event.pointerId !== this.dragPointerId) return;
    const dom = this.renderer.domElement;
    const rect = dom.getBoundingClientRect();
    const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    const shouldPick = this.dragMoved < 6 && inside;
    this.endPointerDrag();
    if (!shouldPick) return;
    this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = [
      ...this.pickables.map((item) => item.mesh),
      ...(this.screenMesh ? [this.screenMesh] : []),
      ...this.avatar.pickMeshes,
    ];
    const hit = this.raycaster.intersectObjects(targets, false)[0];
    if (hit && this.avatar.pickMeshes.includes(hit.object)) {
      this.avatar.triggerWave();
      return;
    }
    if (hit && hit.object === this.screenMesh) {
      this.focusSmartboard();
      return;
    }
    const found = hit && this.pickables.find((item) => item.mesh === hit.object);
    if (found) {
      this.focusExhibit(found.exhibit);
      return;
    }
    if (this.viewMode === "roam") {
      const pt = new T.Vector3();
      if (this.raycaster.ray.intersectPlane(this.floorPlane, pt)) {
        this.avatar.walkTo(pt.x, pt.z, pt.x, pt.z);
      }
    }
  };

  private onPointerCancel = (event: PointerEvent) => {
    if (this.dragging && event.pointerId === this.dragPointerId) this.endPointerDrag();
  };

  private onWheel = (event: WheelEvent) => {
    if (this.disposed) return;
    event.preventDefault();
    this.setTourPlaying(false);
    this.clearCameraTarget();
    if (this.viewMode === "curated") {
      const offset = this.pos.clone().sub(this.lookAt);
      const distance = T.MathUtils.clamp(offset.length() * (1 + event.deltaY * 0.001), 2.2, 24);
      this.pos.copy(this.lookAt).add(offset.normalize().multiplyScalar(distance));
      this.syncCameraAngles(this.pos, this.lookAt);
    } else {
      this.roamDistance = T.MathUtils.clamp(this.roamDistance * (1 + event.deltaY * 0.0008), 0.15, 7.5);
    }
  };

  private onWindowUnlockAudio = () => {
    this.audio.unlock();
  };

  private bindEvents(dom: HTMLCanvasElement) {
    window.addEventListener("pointerdown", this.onWindowUnlockAudio, { once: true });
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onWindowBlur);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerCancel);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    dom.addEventListener("pointerdown", this.onPointerDown);
    dom.addEventListener("wheel", this.onWheel, { passive: false });
  }

  private clampPos() {
    const radius = Math.hypot(this.pos.x, this.pos.z);
    if (radius > 16.2) {
      this.pos.x *= 16.2 / radius;
      this.pos.z *= 16.2 / radius;
    }
    this.pos.y = Math.max(1.9, Math.min(5.4, this.pos.y));
  }

  setViewMode(mode: "curated" | "roam") {
    if (this.disposed || mode === this.viewMode) return;
    this.setTourPlaying(false);
    this.viewMode = mode;
    this.renderer.domElement.dataset.viewMode = mode;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    if (mode === "roam") {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      this.yaw = 0.12;
      this.pitch = -0.16;
      this.avatar.triggerWave();
    } else {
      this.avatar.endManual();
      this.avatar.root.visible = true;
      if (this.nearbyKey) {
        this.nearbyKey = "";
        delete this.renderer.domElement.dataset.nearbyExhibit;
        this.onNearbyChange?.(null);
      }
      if (this.selected) this.presentExhibit(this.selected);
    }
  }

  setTourPlaying(playing: boolean) {
    if (this.disposed || playing === this.tourPlaying) return;
    if (playing) this.audio.unlock();
    if (playing && this.viewMode !== "curated") this.setViewMode("curated");
    this.tourPlaying = playing;
    this.tourElapsed = 0;
    this.renderer.domElement.dataset.tourPlaying = String(playing);
    this.onTourChange?.(playing);
    if (playing) {
      this.clearCameraTarget();
      this.avatar.endManual();
      this.avatar.root.visible = false;
    } else if (this.viewMode !== "roam" || this.roamDistance >= 0.85) {
      this.avatar.root.visible = true;
    }
  }

  setMotionPlaying(playing: boolean) {
    if (this.disposed) return;
    this.motionPlaying = playing;
    this.renderer.domElement.dataset.motionPlaying = String(playing);
  }

  setMotionRate(rate: number) {
    if (this.disposed || !Number.isFinite(rate)) return;
    this.motionRate = T.MathUtils.clamp(rate, 0.25, 3);
    this.renderer.domElement.dataset.motionRate = String(this.motionRate);
  }

  setSoundEnabled(enabled: boolean) {
    if (this.disposed) return;
    this.audio.setEnabled(enabled);
    this.renderer.domElement.dataset.soundEnabled = String(enabled);
  }

  setFocalLength(value: number) {
    if (this.disposed || !this.opticsTick) return;
    this.opticsTick.setFocalLength?.(value);
    this.audio.playOpticsClick();
    this.renderer.shadowMap.needsUpdate = true;
    const focalLength = this.opticsTick.getFocalLength?.() ?? 12;
    this.renderer.domElement.dataset.focalLength = String(focalLength);
    this.renderer.domElement.dataset.imageDistance = String(
      this.opticsTick.getImageDistance?.() ?? 20,
    );
  }

  teleportZone(zone: MuseumZone) {
    if (this.disposed) return;
    this.setTourPlaying(false);
    this.viewMode = "curated";
    this.renderer.domElement.dataset.viewMode = this.viewMode;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    if (zone !== "center") {
      const target = MUSEUM_EXHIBITS.find((exhibit) => exhibit.subject === zone);
      if (target) {
        this.presentExhibit(target);
        return;
      }
    }
    this.screenFocused = false;
    this.onSelect?.(this.selected);
    this.moveTo(new T.Vector3(1.2, 4.6, 19.6), new T.Vector3(1.2, 3.22, -3.5));
  }

  resetView() {
    this.setTourPlaying(false);
    this.viewMode = "curated";
    this.renderer.domElement.dataset.viewMode = this.viewMode;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    this.screenFocused = false;
    this.moveTo(new T.Vector3(1.2, 4.6, 19.6), new T.Vector3(1.2, 3.22, -3.5));
    this.selected = MUSEUM_EXHIBITS[0];
    this.updateSelection();
    this.onSelect?.(this.selected);
  }

  zoomBy(direction: 1 | -1) {
    if (this.disposed) return;
    this.setTourPlaying(false);
    if (this.viewMode === "curated") {
      const offset = this.pos.clone().sub(this.lookAt);
      const factor = direction === 1 ? 0.84 : 1.19;
      const distance = T.MathUtils.clamp(offset.length() * factor, 2.2, 24);
      const next = this.lookAt.clone().add(offset.normalize().multiplyScalar(distance));
      this.moveTo(next, this.lookAt);
    } else {
      const forward = new T.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const next = this.pos.clone().addScaledVector(forward, direction * 1.5);
      const radius = Math.hypot(next.x, next.z);
      if (radius > 16.2) next.multiplyScalar(16.2 / radius);
      this.targetPos = next;
      this.targetYaw = this.yaw;
      this.targetPitch = this.pitch;
    }
  }

  focusByName(name: string) {
    const exhibit = MUSEUM_EXHIBITS.find((item) => item.name === name);
    if (exhibit) this.focusExhibit(exhibit);
  }

  focusExhibit(exhibit: MuseumExhibit) {
    if (this.disposed) return;
    this.setTourPlaying(false);
    this.viewMode = "curated";
    this.renderer.domElement.dataset.viewMode = this.viewMode;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    this.presentExhibit(exhibit);
  }

  private presentExhibit(exhibit: MuseumExhibit) {
    this.tourElapsed = 0;
    this.screenFocused = false;
    this.audio.playFocus(exhibit.pos[0], exhibit.pos[1]);
    const [x, z] = exhibit.pos;
    const offsets: Record<string, [number, number, number]> = {
      "phy-optics": [-0.4, 2.05, 4.4],
      spacecraft: [0.18, 4.02, 8.4],
      sorter: [2.85, 2.15, 4.45],
      "tech-structure": [2.85, 2.0, 4.25],
      "geo-graticule": [-1.75, 1.85, 3.05],
      "chem-filtration": [-2.45, 1.95, 3.85],
    };
    const offset = offsets[exhibit.name];
    const position = offset
      ? new T.Vector3(x + offset[0], offset[1], z + offset[2])
      : new T.Vector3(x - 1.95, 2.35, z + 3.75);
    this.moveTo(
      position,
      new T.Vector3(x, exhibit.name === "spacecraft" ? 2.95 : exhibit.name === "geo-graticule" ? 1.65 : 1.15, z),
    );
    this.selected = exhibit;
    this.updateSelection();
    this.onSelect?.(exhibit);
  }

  private step(sec: number) {
    const dt = this.lastSec ? Math.min(0.05, sec - this.lastSec) : 1 / 60;
    this.lastSec = sec;
    if (this.floatingShip) {
      const reduced = this.motionQuery.matches;
      if (this.motionPlaying && !reduced) this.bobPhase += dt * 0.95;
      this.floatingShip.node.position.y =
        this.floatingShip.baseY + (reduced ? 0 : Math.sin(this.bobPhase) * 0.12);
    }
    const activityEase = 1 - Math.exp(-3 * dt);
    for (const state of this.ticks) {
      if (this.exhibitRoots.get(state.exhibit)?.visible === false) continue;
      const targetActivity = state.exhibit === this.selected ? 1 : 0.16;
      state.activity += (targetActivity - state.activity) * activityEase;
      if (this.motionPlaying && !this.motionQuery.matches) state.sec += dt * state.activity * this.motionRate;
      state.tick(state.sec);
    }

    if (this.motionPlaying && !this.motionQuery.matches) {
      if (this.screenAutoCycle) {
        this.screenCycleElapsed += dt;
        if (this.screenCycleElapsed >= 8) {
          this.screenCycleElapsed = 0;
          this.screenChannelIndex = (this.screenChannelIndex + 1) % SMARTBOARD_CHANNELS.length;
          this.onScreenChange?.(SMARTBOARD_CHANNELS[this.screenChannelIndex], this.screenFocused);
        }
      }
      if (sec - this.screenLastDraw >= 0.05) {
        this.screenLastDraw = sec;
        this.drawSmartboard(sec * this.motionRate);
      } else {
        this.archTick?.(sec * this.motionRate);
      }
    }

    const speed = (this.keys.has("shift") ? 5.2 : 2.8) * dt;
    const forward = new T.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new T.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    if (this.viewMode === "roam") {
      let mx = 0;
      let mz = 0;
      if (this.keys.has("w") || this.keys.has("arrowup")) { mx += forward.x * speed; mz += forward.z * speed; }
      if (this.keys.has("s") || this.keys.has("arrowdown")) { mx -= forward.x * speed; mz -= forward.z * speed; }
      if (this.keys.has("a") || this.keys.has("arrowleft")) { mx -= right.x * speed; mz -= right.z * speed; }
      if (this.keys.has("d") || this.keys.has("arrowright")) { mx += right.x * speed; mz += right.z * speed; }
      this.avatar.moveManual(mx, mz, dt);
      this.avatar.update(dt, this.motionPlaying && !this.motionQuery.matches);
      const ap = this.avatar.getPosition();
      const firstPerson = this.roamDistance < 0.85;
      this.avatar.root.visible = !firstPerson;
      const desiredCam = firstPerson
        ? new T.Vector3(ap.x, 1.68, ap.z)
        : new T.Vector3(
            ap.x + Math.sin(this.yaw) * this.roamDistance,
            1.95 - this.pitch * 1.35,
            ap.z + Math.cos(this.yaw) * this.roamDistance,
          );
      desiredCam.x = T.MathUtils.clamp(desiredCam.x, -20.5, 20.5);
      desiredCam.z = T.MathUtils.clamp(desiredCam.z, -13.2, 14.5);
      desiredCam.y = T.MathUtils.clamp(desiredCam.y, 1.45, 5.6);
      const ease = this.motionQuery.matches ? 1 : 1 - Math.exp(-8 * dt);
      this.pos.lerp(desiredCam, ease);

      // Proximity check for nearby exhibit or smartboard (press E to focus)
      let nextNearby: MuseumNearbyTarget | null = null;
      let bestDist = Infinity;
      const boardDist = Math.hypot(ap.x - 0.4, ap.z - -13.0);
      if (boardDist <= 4.6) {
        bestDist = boardDist;
        nextNearby = { name: "__smartboard__", title: "2D 智慧大屏", isSmartboard: true };
      }
      for (const ex of MUSEUM_EXHIBITS) {
        if (this.exhibitRoots.get(ex)?.visible === false) continue;
        const d = Math.hypot(ap.x - ex.pos[0], ap.z - ex.pos[1]);
        if (d <= 3.8 && d < bestDist) {
          bestDist = d;
          nextNearby = { name: ex.name, title: ex.title };
        }
      }
      const nextKey = nextNearby ? nextNearby.name : "";
      if (nextKey !== this.nearbyKey) {
        this.nearbyKey = nextKey;
        if (nextKey) this.renderer.domElement.dataset.nearbyExhibit = nextKey;
        else delete this.renderer.domElement.dataset.nearbyExhibit;
        this.onNearbyChange?.(nextNearby);
      }
    } else if (this.tourPlaying) {
      this.avatar.update(dt * this.motionRate, this.motionPlaying && !this.motionQuery.matches);
      const ap = this.avatar.getPosition();
      const eyePos = new T.Vector3(ap.x, 1.48, ap.z);
      const posEase = this.motionQuery.matches ? 1 : 1 - Math.exp(-4.2 * dt);
      const rotEase = this.motionQuery.matches ? 1 : 1 - Math.exp(-3.0 * dt);
      this.pos.lerp(eyePos, posEase);
      const desiredYaw = this.avatar.getFacing() + Math.PI;
      const yawDelta = Math.atan2(Math.sin(desiredYaw - this.yaw), Math.cos(desiredYaw - this.yaw));
      this.yaw = Math.atan2(Math.sin(this.yaw + yawDelta * rotEase), Math.cos(this.yaw + yawDelta * rotEase));
      this.pitch += (-0.05 - this.pitch) * rotEase;
      if (this.avatar.isPausedAtStop()) {
        const [lx, lz] = this.avatar.getCurrentLookAt();
        const target = MUSEUM_EXHIBITS.find(
          (ex) => this.exhibitRoots.get(ex)?.visible !== false && Math.hypot(ex.pos[0] - lx, ex.pos[1] - lz) < 2.5,
        );
        if (target && target !== this.selected) {
          this.selected = target;
          this.updateSelection();
          this.onSelect?.(target);
          this.audio.playFocus(target.pos[0], target.pos[1]);
          this.avatar.triggerSpeak(3.4);
          this.audio.speakCue(`${target.title}。${target.desc}`);
        }
      }
    } else {
      this.avatar.update(dt * this.motionRate, this.motionPlaying && !this.motionQuery.matches);
      if (this.targetPos) {
        const ease = this.motionQuery.matches ? 1 : 1 - Math.exp(-7 * dt);
        this.pos.lerp(this.targetPos, ease);
        const yawDelta = this.targetYaw === null ? null : Math.atan2(Math.sin(this.targetYaw - this.yaw), Math.cos(this.targetYaw - this.yaw));
        const pitchDelta = this.targetPitch === null ? null : this.targetPitch - this.pitch;
        if (yawDelta !== null) this.yaw = Math.atan2(Math.sin(this.yaw + yawDelta * ease), Math.cos(this.yaw + yawDelta * ease));
        if (pitchDelta !== null) this.pitch += pitchDelta * ease;
        if (this.pos.distanceTo(this.targetPos) < 0.035 && (yawDelta === null || Math.abs(yawDelta) < 0.008) && (pitchDelta === null || Math.abs(pitchDelta) < 0.008)) this.clearCameraTarget();
      }
    }

    this.camera.position.copy(this.pos);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = 0;
    this.audio.updateListener(this.pos.x, this.pos.y, this.pos.z, this.yaw);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if(this.frameFence)(this.renderer.getContext() as WebGL2RenderingContext).deleteSync(this.frameFence);
    this.ro.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.onPointerDown);
    dom.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("pointerdown", this.onWindowUnlockAudio);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerCancel);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onWindowBlur);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.motionQuery.removeEventListener("change", this.onMotionChange);
    this.keys.clear();
    disposeTree(this.scene);
    this.audio.dispose();
    this.envRT?.dispose();
    this.pmrem?.dispose();
    this.disposers.forEach((dispose) => dispose());
    this.disposers.length = 0;
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    dom.remove();
    this.ticks.length = 0;
    this.pickables.length = 0;
    this.stages.clear();
    this.exhibitRoots.clear();
    this.exhibitLights.clear();
    this.onSelect = undefined;
    this.onTourChange = undefined;
  }
}

export { SUBJECT_LABEL, SUBJECT_CSS };
