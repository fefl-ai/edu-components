import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { html } from "lit";
import { Panel, register } from "./base";
import { transport } from "./kernels";
let live = 0;
export class Sorter extends Panel {
  title = "智能分拣 · 运动学示意";
  roam = true;
  interval = 40;
  fields: Panel["fields"] = [
    ["speed", "带速 · m/s", 0, 0.8, 0.05, 0.5],
    ["delay", "夹取时刻 · s", 1, 3, 0.1, 2.1],
  ];
  get count() {
    return 101;
  }
  get result() {
    return transport(this.data.speed, this.data.delay, this.frame / 25);
  }
  private cleanup?: () => void;
  private draw?: () => void;
  private home?: () => void;
  private failure = "";
  view() {
    return html`<div class="stage">
        <canvas aria-label="输送带和夹爪"></canvas>
      </div>
      <div class="row">
        <output>${this.failure || this.result.status}</output>模拟时间
        ${(this.frame / 25).toFixed(2)} s · 位移 ${this.result.x.toFixed(2)} m
        <button @click=${() => this.home?.()}>复位视角</button>
      </div>
      <small
        >恒速无滑移 · 物体中心进入 1.00–1.10 m 时瞬时夹取 · 无碰撞求解</small
      >`;
  }
  protected firstUpdated() {
    /* ready follows renderer initialization */
  }
  protected updated() {
    if (!this.isConnected) return;
    if (!this.draw && !this.failure) {
      try {
        this.init();
        this.emit("ready", "init", this.snapshot());
      } catch (e) {
        this.dispose();
        this.failure = String(e);
        this.emit("error", "renderer", { message: this.failure });
        this.requestUpdate();
      }
    }
    this.draw?.();
  }
  connectedCallback() {
    super.connectedCallback();
    this.failure = "";
    this.requestUpdate();
  }
  dispose() {
    super.dispose();
    this.cleanup?.();
    this.cleanup = undefined;
    this.draw = undefined;
    this.home = undefined;
  }
  private init() {
    if (live >= 2) throw Error("CONTEXT_LIMIT");
    const canvas = this.renderRoot.querySelector("canvas")!;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true });
    live++;
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(37, 1, 0.01, 50);
    const controls = new OrbitControls(camera, canvas);
    const render = () => renderer.render(scene, camera);
    const size = new ResizeObserver(() => {
      if (!canvas.clientWidth) return;
      camera.aspect = canvas.clientWidth / canvas.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      render();
    });
    this.cleanup = () => {
      size.disconnect();
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          obj.material.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      live--;
      canvas.replaceWith(canvas.cloneNode() as HTMLCanvasElement);
    };
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    scene.background = new T.Color(0x102736);
    camera.position.set(2.25, 1.7, 2.65);
    controls.target.set(0.88, 0.23, 0);
    controls.update();
    controls.saveState();
    controls.minDistance = 0.35;
    controls.maxDistance = 7;
    controls.addEventListener("change", render);
    this.home = () => controls.reset();
    size.observe(canvas);
    const sun = new T.DirectionalLight(0xffffff, 3);
    sun.position.set(2, 4, 3);
    scene.add(sun, new T.HemisphereLight(0xffffff, 0x7595be, 1.9));
    const box = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: number,
    ) => {
      const mesh = new T.Mesh(
        new T.BoxGeometry(w, h, d),
        new T.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.18 }),
      );
      mesh.position.set(x, y, z);
      scene.add(mesh);
      return mesh;
    };
    const belt = box(0.87, -0.05, 0, 2.2, 0.1, 0.45, 0x335562);
    for (const side of [-1, 1]) {
      box(0.87, -0.075, side * 0.24, 2.22, 0.09, 0.035, 0xb1c6d1);
      for (const x of [0, 1.75])
        box(x, -0.24, side * 0.19, 0.07, 0.33, 0.07, 0x7995a6);
      box(1.05, 0.33, side * 0.32, 0.08, 0.86, 0.08, 0x168e80);
    }
    for (let i = 0; i <= 18; i++)
      box(i / 10, 0.002, 0.2, 0.006, 0.005, i % 5 ? 0.035 : 0.08, 0x90ead2);
    box(1.05, 0.76, 0, 0.14, 0.09, 0.75, 0x42cab3);
    const piston = box(1.05, 0.45, 0, 0.05, 0.4, 0.05, 0xbecbd8);
    const head = box(1.05, 0.28, 0, 0.31, 0.05, 0.09, 0x50cfc1);
    const fingers = [-1, 1].map(() =>
      box(1, 0.2, 0, 0.025, 0.16, 0.12, 0xe2e9ee),
    );
    const parcel = box(0, 0.075, 0, 0.15, 0.15, 0.15, 0xff9933);
    this.draw = () => {
      const { x, lift, status } = this.result;
      const t = this.frame / 25 - this.data.delay;
      const offset = 0.32 * Math.min(1, Math.abs(t) * 2);
      const shift = status === "已捕获" ? x - 1.05 : 0;
      head.position.set(1.05 + shift, 0.22 + offset, 0);
      piston.position.y = (0.76 + head.position.y) / 2;
      piston.scale.y = (0.76 - head.position.y) / 0.4;
      fingers.forEach((f, i) =>
        f.position.set(
          head.position.x + (i ? 1 : -1) * (t < 0 ? 0.14 : 0.088),
          0.125 + offset,
          0,
        ),
      );
      parcel.position.set(x, 0.075 + 0.32 * lift, 0);
      controls.enabled = this.mode === "roam";
      belt.material.color.set(
        getComputedStyle(this)
          .getPropertyValue("--edu-mat-belt-color")
          .trim() || "#335562",
      );
      render();
    };
  }
  refreshTheme() {
    this.draw?.();
  }
}
export function register3D() {
  register("edu-sorter", Sorter);
}
