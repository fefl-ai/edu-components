// ⚠️ 由 scripts/sync-core.mjs 从 packages/core/src 生成，请勿手改；修改源文件后运行 node scripts/sync-core.mjs
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export type Edu3DTheme = "dark" | "light" | "projector";

export interface Edu3DLabel {
  pos: T.Vector3;
  title: string;
  sub?: string;
  accent?: string;
  alert?: boolean;
}

export interface Edu3DPalette {
  bg: number;
  floor: number;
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
  accentCss: string;
  warnCss: string;
  errCss: string;
  doneCss: string;
}

export const EDU_3D_PALETTES: Record<Edu3DTheme, Edu3DPalette> = {
  dark: {
    bg: 0x060b16,
    floor: 0x0b1324,
    gridMain: 0x1e3a4c,
    gridSub: 0x102232,
    accent: 0x2dd4bf,
    accent2: 0x0ea5e9,
    warn: 0xf59e0b,
    err: 0xef4444,
    done: 0x10b981,
    muted: 0x475569,
    text: 0xf1f5f9,
    labelBg: "rgba(6, 11, 22, 0.84)",
    labelBorder: "rgba(148, 163, 184, 0.28)",
    labelFg: "rgb(241, 245, 249)",
    labelSub: "rgb(148, 163, 184)",
    accentCss: "rgb(45, 212, 191)",
    warnCss: "rgb(245, 158, 11)",
    errCss: "rgb(248, 113, 113)",
    doneCss: "rgb(52, 211, 153)",
  },
  light: {
    bg: 0xf1f5f9,
    floor: 0xe2e8f0,
    gridMain: 0xcbd5e1,
    gridSub: 0xe2e8f0,
    accent: 0x0d9488,
    accent2: 0x0284c7,
    warn: 0xd97706,
    err: 0xdc2626,
    done: 0x059669,
    muted: 0x94a3b8,
    text: 0x0f172a,
    labelBg: "rgba(255, 255, 255, 0.92)",
    labelBorder: "rgba(15, 23, 42, 0.16)",
    labelFg: "rgb(15, 23, 42)",
    labelSub: "rgb(71, 85, 105)",
    accentCss: "rgb(13, 148, 136)",
    warnCss: "rgb(217, 119, 6)",
    errCss: "rgb(220, 38, 38)",
    doneCss: "rgb(5, 150, 105)",
  },
  projector: {
    bg: 0xffffff,
    floor: 0xf8fafc,
    gridMain: 0x94a3b8,
    gridSub: 0xe2e8f0,
    accent: 0x0f766e,
    accent2: 0x0369a1,
    warn: 0xb45309,
    err: 0xb91c1c,
    done: 0x047857,
    muted: 0x64748b,
    text: 0x090d16,
    labelBg: "rgba(255, 255, 255, 0.96)",
    labelBorder: "rgba(15, 23, 42, 0.65)",
    labelFg: "rgb(9, 13, 22)",
    labelSub: "rgb(30, 41, 59)",
    accentCss: "rgb(15, 118, 110)",
    warnCss: "rgb(180, 83, 9)",
    errCss: "rgb(185, 28, 28)",
    doneCss: "rgb(4, 120, 87)",
  },
};

export interface Edu3DOptions {
  theme?: Edu3DTheme;
  cameraPos?: [number, number, number];
  target?: [number, number, number];
  fov?: number;
  floorRadius?: number;
  gridSize?: number;
  onTick?: (sec: number) => void;
}

/**
 * 共享 Three.js 3D 教学舞台底座：
 * - 自动处理 DPR、ResizeObserver、OrbitControls 阻尼、dark/light/projector 三主题；
 * - 提供高清 2D overlay canvas 投影中文标注；
 * - 提供 clearWorld() 与 dispose() 防止显存/事件泄漏。
 */
export class Edu3DStage {
  readonly renderer: T.WebGLRenderer;
  readonly scene = new T.Scene();
  readonly camera: T.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly world = new T.Group();
  theme: Edu3DTheme;
  labels: Edu3DLabel[] = [];

  private overlay: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private ro: ResizeObserver;
  private grid?: T.GridHelper;
  private floorMesh?: T.Mesh;
  private tempVec = new T.Vector3();
  private disposed = false;
  private rafId = 0;
  private defaultPos: [number, number, number];
  private defaultTarget: [number, number, number];
  private floorRadius: number;
  private gridSize: number;
  private onTick?: (sec: number) => void;

  constructor(container: HTMLElement, opts: Edu3DOptions = {}) {
    this.theme = opts.theme ?? "dark";
    this.defaultPos = opts.cameraPos ?? [0, 5.2, 9.8];
    this.defaultTarget = opts.target ?? [0, 1.1, 0];
    this.floorRadius = opts.floorRadius ?? 11;
    this.gridSize = opts.gridSize ?? 20;
    this.onTick = opts.onTick;

    const width = Math.max(120, container.clientWidth || 640);
    const height = Math.max(180, container.clientHeight || 340);

    this.renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    container.appendChild(this.renderer.domElement);

    this.overlay = document.createElement("canvas");
    this.overlay.width = Math.round(width * dpr);
    this.overlay.height = Math.round(height * dpr);
    this.overlay.style.cssText =
      "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;";
    container.appendChild(this.overlay);
    this.ctx = this.overlay.getContext("2d");

    this.camera = new T.PerspectiveCamera(opts.fov ?? 40, width / height, 0.1, 100);
    this.camera.position.set(...this.defaultPos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(...this.defaultTarget);
    this.controls.minDistance = 4;
    this.controls.maxDistance = 24;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.update();

    const hemi = new T.HemisphereLight(0xffffff, 0x1e293b, 1.08);
    const key = new T.DirectionalLight(0xffffff, 1.32);
    key.position.set(6, 11, 7);
    const rim = new T.DirectionalLight(0x2dd4bf, 0.62);
    rim.position.set(-7, 5, -6);
    this.scene.add(hemi, key, rim, this.world);

    this.applyTheme(this.theme);

    this.ro = new ResizeObserver(() => this.resize(container));
    this.ro.observe(container);

    const loop = () => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(loop);
      this.controls.update();
      this.onTick?.(performance.now() * 0.001);
      this.renderer.render(this.scene, this.camera);
      this.drawLabels();
    };
    this.rafId = requestAnimationFrame(loop);
  }

  get palette(): Edu3DPalette {
    return EDU_3D_PALETTES[this.theme];
  }

  private resize(container: HTMLElement) {
    if (this.disposed) return;
    const width = Math.max(120, container.clientWidth || 640);
    const height = Math.max(180, container.clientHeight || 340);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.overlay.width = Math.round(width * dpr);
    this.overlay.height = Math.round(height * dpr);
  }

  setTheme(theme: Edu3DTheme) {
    if (this.theme === theme) return;
    this.theme = theme;
    this.applyTheme(theme);
    this.drawLabels();
  }

  private applyTheme(theme: Edu3DTheme) {
    const p = EDU_3D_PALETTES[theme];
    this.scene.background = new T.Color(p.bg);
    this.scene.fog = new T.Fog(p.bg, 16, 36);

    if (this.grid) {
      this.scene.remove(this.grid);
      this.grid.geometry.dispose();
      (this.grid.material as T.Material).dispose();
    }
    this.grid = new T.GridHelper(this.gridSize, this.gridSize, p.gridMain, p.gridSub);
    this.grid.position.y = 0.01;
    this.scene.add(this.grid);

    if (!this.floorMesh) {
      const geo = new T.CircleGeometry(this.floorRadius, 48);
      geo.rotateX(-Math.PI / 2);
      this.floorMesh = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({ color: p.floor, roughness: 0.92, metalness: 0.04 }),
      );
      this.scene.add(this.floorMesh);
    } else {
      (this.floorMesh.material as T.MeshStandardMaterial).color.setHex(p.floor);
    }
  }

  clearWorld() {
    while (this.world.children.length) {
      const child = this.world.children[0];
      this.world.remove(child);
      child.traverse((obj) => {
        if ((obj as T.Mesh).isMesh) {
          const m = obj as T.Mesh;
          m.geometry?.dispose();
          const mat = m.material;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else mat?.dispose();
        } else if ((obj as T.Line).isLine) {
          const l = obj as T.Line;
          l.geometry?.dispose();
          const mat = l.material;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else mat?.dispose();
        }
      });
    }
    this.labels = [];
  }

  private drawLabels() {
    const ctx = this.ctx;
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.overlay.width / dpr;
    const h = this.overlay.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const p = this.palette;
    for (const lb of this.labels) {
      this.tempVec.copy(lb.pos).project(this.camera);
      if (this.tempVec.z > 1 || this.tempVec.z < -1) continue;
      const sx = (this.tempVec.x * 0.5 + 0.5) * w;
      const sy = (-this.tempVec.y * 0.5 + 0.5) * h;
      if (sx < 8 || sx > w - 8 || sy < 8 || sy > h - 8) continue;

      ctx.font = '700 11.5px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw1 = ctx.measureText(lb.title).width;
      ctx.font = '600 10.5px ui-monospace, Consolas, monospace';
      const tw2 = lb.sub ? ctx.measureText(lb.sub).width : 0;
      const bw = Math.max(tw1, tw2) + 16;
      const bh = lb.sub ? 34 : 22;
      const bx = Math.max(4, Math.min(w - bw - 4, sx - bw / 2));
      const by = Math.max(4, Math.min(h - bh - 4, sy - bh / 2));

      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 7);
      ctx.fillStyle = p.labelBg;
      ctx.fill();
      ctx.lineWidth = lb.alert ? 1.8 : 1;
      ctx.strokeStyle = lb.alert ? p.errCss : p.labelBorder;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '700 11.5px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = lb.accent ?? p.accentCss;
      ctx.fillText(lb.title, bx + bw / 2, lb.sub ? by + 11.5 : by + bh / 2);

      if (lb.sub) {
        ctx.font = '600 10.5px ui-monospace, Consolas, monospace';
        ctx.fillStyle = p.labelFg;
        ctx.fillText(lb.sub, bx + bw / 2, by + 24);
      }
    }
  }

  resetCamera() {
    this.camera.position.set(...this.defaultPos);
    this.controls.target.set(...this.defaultTarget);
    this.controls.update();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.ro.disconnect();
    this.clearWorld();
    if (this.grid) {
      this.grid.geometry.dispose();
      (this.grid.material as T.Material).dispose();
    }
    if (this.floorMesh) {
      this.floorMesh.geometry.dispose();
      (this.floorMesh.material as T.Material).dispose();
    }
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.overlay.remove();
  }
}

export function themeFromHost(el: HTMLElement): Edu3DTheme {
  const t = el.getAttribute("theme");
  return t === "light" || t === "projector" ? t : "dark";
}
