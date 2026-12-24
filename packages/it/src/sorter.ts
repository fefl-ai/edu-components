import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { html } from "lit";
import { Panel, register } from "./base";
import { sortingCycle, station as S } from "./sorting";
import { machine } from "./machine";
let live = 0;
const CAPTURE_EPS = 1e-9;

function sortingDecision(
  state: ReturnType<typeof sortingCycle>,
  data: { sensor: number; latency: number; speed: number; delay: number },
) {
  const captureMin = S.pick - (S.length - S.pad) / 2;
  const captureMax = S.pick + (S.length - S.pad) / 2;
  const captureZone = `${captureMin.toFixed(2)}–${captureMax.toFixed(2)} m`;
  const latestDown = data.delay - 1;
  const target = data.speed * data.delay;

  if (data.speed === 0) {
    return {
      label: "无法分拣",
      detail: "带速为 0，物块不会经过光束，也不会进入取件区。",
    };
  }

  const trigger = state.trigger ?? 0;
  const ready = state.ready ?? trigger + data.latency;
  const readyText = `光束在 ${trigger.toFixed(2)} s 被遮挡，信号 ${ready.toFixed(2)} s 就绪`;
  const lateText = `${readyText}，晚于最晚下降时刻 ${latestDown.toFixed(2)} s。`;
  const missText = `闭合完成时物块位于 ${target.toFixed(2)} m，超出取件区 ${captureZone}。`;

  if (state.phase === "已入托") {
    return {
      label: "分拣完成",
      detail: `物块在 ${target.toFixed(2)} m 被夹住并落入接料托盘。`,
    };
  }
  if (state.phase === "偏离托盘") {
    return {
      label: "分拣失败",
      detail: "物块已被夹起，但未落入接料托盘范围内。",
    };
  }
  if (state.phase === "漏抓") {
    return { label: "抓取失败", detail: missText };
  }
  if (state.phase === "信号过晚") {
    return {
      label: state.sensed ? "控制失败" : "预计信号过晚",
      detail: lateText,
    };
  }
  if (state.held) {
    return {
      label: "分拣中",
      detail: "夹爪已夹住物块，正在移向接料托盘。",
    };
  }
  if (state.phase === "落料") {
    return {
      label: "正在落料",
      detail: "夹爪已松开，物块正在落入接料托盘。",
    };
  }
  if (ready > latestDown + CAPTURE_EPS) {
    return { label: "预计信号过晚", detail: lateText };
  }
  if (target < captureMin - CAPTURE_EPS || target > captureMax + CAPTURE_EPS) {
    return {
      label: "预计漏抓",
      detail: `信号已按时就绪，但${missText}`,
    };
  }
  return {
    label: "预计可分拣",
    detail: `${readyText}，不晚于最晚下降时刻 ${latestDown.toFixed(2)} s；闭合时物块在 ${target.toFixed(2)} m，位于取件区 ${captureZone}。`,
  };
}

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
  protected override changeParameter(key: string, value: number) {
    this.apply("parameter", {
      mode: this.mode,
      frame: this.frame,
      params: { ...this.data, [key]: value },
    });
  }
  view() {
    const state = this.result;
    const { sensor, latency, speed, delay } = this.data;
    const decision = sortingDecision(state, { sensor, latency, speed, delay });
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
          aria-label="光电传感器、关节机械臂夹爪与接料托盘"
        ></canvas>
      </div>
      <div class="row" style="margin:14px 0">
        <output aria-live="polite">${this.failure || state.phase}</output>
        <span>模拟时间 ${(this.frame / 50).toFixed(2)} s</span>
        <span>光束${state.blocked ? "遮挡" : "通畅"}</span>
        <span>开口 ${Math.round(state.gap * 1000)} mm</span>
        <span>箱底高度 ${Math.round(state.bottom * 1000)} mm</span>
      </div>
      <div
        role="group"
        aria-label="分拣判定"
        class="row decision"
        style="margin:10px 0;padding:10px 12px;border:1px solid var(--_edu-border);border-radius:10px;background:var(--_edu-accent-soft)"
      >
        <span style="font-weight:700">${decision.label}</span>
        <span>${decision.detail}</span>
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
        ${this.data.speed ? `${(1 / this.data.speed).toFixed(3)}–${(1.1 / this.data.speed).toFixed(3)} s` : "停带"}（闭合完成时刻应在此范围内）</small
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
    const renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    live++;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(36, 1, 0.02, 60);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = false;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI * 0.495;
    const render = () => renderer.render(scene, camera);
    const size = new ResizeObserver(() => {
      if (!canvas.clientWidth) return;
      camera.aspect = canvas.clientWidth / canvas.clientHeight;
      camera.fov =
        2 *
        T.MathUtils.radToDeg(
          Math.atan(
            Math.tan(T.MathUtils.degToRad(36 / 2)) /
              Math.min(1, camera.aspect / 1.93),
          ),
        );
      camera.updateProjectionMatrix();
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      render();
    });

    const pmrem = new T.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envRT = pmrem.fromScene(room, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.5;
    room.traverse((object) => {
      if (!(object instanceof T.Mesh)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of materials) material.dispose();
    });

    const model = machine(scene);
    this.cleanup = () => {
      size.disconnect();
      controls.dispose();
      model.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      live--;
      canvas.replaceWith(canvas.cloneNode() as HTMLCanvasElement);
    };
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    scene.background = new T.Color(0x15191d);
    scene.fog = new T.Fog(0x15191d, 3.9, 7.2);
    camera.position.set(1.72, 1.06, 2.97);
    controls.target.set(0.92, 0.14, -0.22);
    controls.update();
    controls.saveState();
    controls.minDistance = 0.45;
    controls.maxDistance = 7.5;
    controls.addEventListener("change", render);
    this.home = () => controls.reset();
    size.observe(canvas);

    const hemi = new T.HemisphereLight(0xe9f1ff, 0x14181c, 0.34);
    const key = new T.DirectionalLight(0xfff1dc, 2.5);
    key.position.set(-2.2, 5.0, 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -2.4;
    key.shadow.camera.right = 2.4;
    key.shadow.camera.top = 2.6;
    key.shadow.camera.bottom = -2.2;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 12;
    key.shadow.bias = -0.00035;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    const fill = new T.DirectionalLight(0xbfd8ff, 0.22);
    fill.position.set(3.1, 1.7, 2.4);
    const rim = new T.DirectionalLight(0xffab5e, 0.85);
    rim.position.set(1.2, 3.6, -3.9);
    // Warm bounce pools under the chassis like the reference studio shot.
    const bounce = new T.PointLight(0xff9a3c, 0.35, 3.5, 2);
    bounce.position.set(0.9, -0.3, 0.75);
    scene.add(hemi, key, fill, rim, bounce);

    this.draw = () => {
      const { sensor, speed } = this.data;
      const material = this.beltMaterial();
      model.draw(this.result, sensor, (this.frame / 50) * speed, material);
      controls.enabled = this.mode === "roam";
      if (controls.enabled) controls.update();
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
        overrides?.color ?? (/^#[0-9a-f]{6}$/i.test(color) ? color : "rgb(49, 73, 86)"),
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
