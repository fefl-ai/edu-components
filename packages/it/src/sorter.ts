import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { html } from "lit";
import { Panel, register } from "./base";
import { sortingCycle } from "./sorting";
import { machine } from "./machine";
let live = 0;
export class Sorter extends Panel {
  title = "智能分拣 · 运动学示意";
  roam = true;
  interval = 20;
  fields: Panel["fields"] = [
    ["sensor", "光束位置 · m", 0.15, 1, 0.05, 0.25],
    ["latency", "处理延迟 · s", 0, 1, 0.05, 0.1],
    ["speed", "带速 · m/s", 0, 0.8, 0.05, 0.5],
    ["delay", "夹取时刻 · s", 1, 3, 0.1, 2.1],
  ];
  get count() {
    return 351;
  }
  get result() {
    const { speed, delay, sensor, latency } = this.data;
    return sortingCycle(speed, delay, this.frame / 50, sensor, latency);
  }
  private cleanup?: () => void;
  private draw?: () => void;
  private home?: () => void;
  private failure = "";
  view() {
    const state = this.result;
    const marks: [string, number][] = [
      ["检测", state.trigger ?? Infinity],
      ["夹取", this.data.delay],
      ["横移", this.data.delay + 1.5],
      ["落料", this.data.delay + 3.04],
      ["结束", 7],
    ];
    return html`<div class="stage">
        <canvas
          style="height:clamp(320px,44vh,500px)"
          aria-label="光电传感器、龙门夹爪与接料托盘"
        ></canvas>
      </div>
      <div class="row" style="margin:14px 0">
        <output aria-live="polite">${this.failure || state.phase}</output>
        <span>模拟时间 ${(this.frame / 50).toFixed(2)} s</span>
        <span>光束${state.blocked ? "遮挡" : "通畅"}</span>
        <span>开口 ${Math.round(state.gap * 1000)} mm</span>
        <span>箱底高度 ${Math.round(state.bottom * 1000)} mm</span>
      </div>
      <div class="row">
        ${marks.map(
          ([label, t]) =>
            html`<button
              ?disabled=${this.mode === "roam" || t > 7}
              @click=${() => {
                this.pause();
                this.seek(Math.ceil(t * 50 - 1e-8));
              }}
            >
              ${label}
            </button>`,
        )}
        <button @click=${() => this.home?.()}>复位视角</button>
      </div>
      <small style="margin-top:12px"
        >信号就绪
        ${state.ready === null ? "—" : state.ready.toFixed(3) + " s"}　·　下降指令最晚
        ${(this.data.delay - 1).toFixed(2)} s　·　夹取窗口
        ${this.data.speed ? `${(1 / this.data.speed).toFixed(3)}–${(1.1 / this.data.speed).toFixed(3)} s` : "停带"}</small
      >
      <small
        >教学示意 ·
        采用刚性夹持、恒速无滑移与垂直落料模型，未模拟夹紧力和摩擦。</small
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
      camera.fov =
        2 *
        T.MathUtils.radToDeg(
          Math.atan(
            Math.tan(T.MathUtils.degToRad(37 / 2)) /
              Math.min(0.96, camera.aspect * 0.83),
          ),
        );
      camera.updateProjectionMatrix();
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      render();
    });

    this.cleanup = () => {
      size.disconnect();
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh || obj instanceof T.GridHelper) {
          obj.geometry.dispose();
          obj.material.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      live--;
      canvas.replaceWith(canvas.cloneNode() as HTMLCanvasElement);
    };
    const model = machine(scene);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    scene.background = new T.Color(0x102736);
    camera.position.set(2.64, 1.88, 2.14);
    controls.target.set(0.86, 0.04, -0.23);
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
    this.draw = () => {
      const { sensor, speed } = this.data;
      const material = this.beltMaterial();
      model.draw(this.result, sensor, (this.frame / 50) * speed, material);
      controls.enabled = this.mode === "roam";
      render();
    };
  }
  beltMaterial() {
    const style = getComputedStyle(this);
    const css = (key: string) =>
      style.getPropertyValue("--edu-mat-belt-" + key).trim();
    const factor = (key: string, fallback: number) => {
      const v = css(key);
      return v && Number(v) >= 0 && Number(v) <= 1 ? Number(v) : fallback;
    };
    const overrides = this.materials?.belt;
    const color = css("color");
    return {
      color:
        overrides?.color ?? (/^#[0-9a-f]{6}$/i.test(color) ? color : "#314956"),
      roughness: overrides?.roughness ?? factor("roughness", 0.43),
      metalness: overrides?.metalness ?? factor("metalness", 0.12),
    };
  }
  refreshTheme() {
    this.draw?.();
  }
}
export function register3D() {
  register("edu-sorter", Sorter);
}
