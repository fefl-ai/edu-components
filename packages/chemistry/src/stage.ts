import { studio } from "./studio.ts";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Build } from "./types.ts";

export type Gesture = "start" | "move" | "tap" | "cancel" | "release";
const vertical = new Set([
  "onPan",
  "tube",
  "rodPaperGap",
  "spoutRodGap",
  "paperOffset",
  "liquidLevel",
]);
export function mount(
  canvas: HTMLCanvasElement,
  build: Build,
  adjust: (key: string, delta: number, phase: Gesture) => void,
  label: (key: string) => string,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene(),
    root = new T.Group(),
    camera = new T.PerspectiveCamera(30, 1, 0.1, 100);
  const key = new T.DirectionalLight(0xfff4e4, 1.85),
    rim = new T.DirectionalLight(0xcceaff, 1.45);
  key.position.set(-5, 8, 6);
  rim.position.set(5, 6, -4);
  scene.add(root, key, rim, new T.HemisphereLight(0xfffaf1, 0xb3c3d7, 1.18));
  const targets = new Map<T.Object3D, string>();
  const update = build(root, (o, k) => targets.set(o, k));
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const release = studio(scene, root, key);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI * 0.53;
  controls.minPolarAngle = 0.12;
  controls.target.set(0, 2.23, 0);
  const draw = () => renderer.render(scene, camera);
  controls.addEventListener("change", draw);
  function home() {
    const distance = Math.max(10.9, 17 / camera.aspect);
    controls.minDistance = 4;
    controls.maxDistance = distance * 2;
    camera.position.set(0, 2.23 + distance * 0.16, distance);
    controls.update();
    draw();
  }
  let initialized = false;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!initialized) {
      home();
      initialized = true;
    } else draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const ray = new T.Raycaster();
  function hit(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - r.left)) / r.width - 1,
        1 - (2 * (e.clientY - r.top)) / r.height,
      ),
      camera,
    );
    let surface: string | undefined;
    for (const item of ray.intersectObjects([...targets.keys()], true)) {
      let key: string | undefined,
        visible = true;
      for (let o: T.Object3D | null = item.object; o; o = o.parent) {
        visible &&= o.visible;
        key ??= targets.get(o);
      }
      if (visible && key) {
        surface ??= key;
        if (!(
          item.object instanceof T.Mesh &&
          item.object.material.transparent &&
          item.object.material.opacity < 0.24
        ))
          return key;
      }
    }
    return surface;
  }
  const abort = new AbortController();
  const opts = { capture: true, signal: abort.signal };
  let drag:
    | {
        id: number;
        key: string;
        moved: boolean;
        startY: number;
        startX: number;
      }
    | undefined;
  const hint = (target = "") => {
    canvas.title = label(target);
    canvas.style.cursor = !target
      ? "grab"
      : vertical.has(target)
        ? "ns-resize"
        : "ew-resize";
  };
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 || drag || !e.isPrimary) return;
      const key = hit(e);
      if (!key) return;
      e.stopImmediatePropagation();
      canvas.setPointerCapture(e.pointerId);
      controls.enabled = false;
      drag = {
        id: e.pointerId,
        key,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
      };
      adjust(key, 0, "start");
      hint(key);
    },
    opts,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!drag) {
        if (!e.buttons) hint(hit(e));
        return;
      }
      if (drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.startX,
        dy = e.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      const span = Math.max(60, Math.min(canvas.clientHeight * 0.24, 110));
      const delta = vertical.has(drag.key)
        ? dy / span
        : dx / Math.min(canvas.clientWidth * 0.55, 300);
      adjust(drag.key, delta, "move");
      hint(drag.key);
    },
    opts,
  );
  canvas.addEventListener(
    "pointerleave",
    () => {
      if (!drag) hint();
    },
    opts,
  );
  function end(e: PointerEvent) {
    if (drag?.id !== e.pointerId) return;
    const current = drag;
    drag = undefined;
    controls.enabled = true;
    if (e.type !== "pointerup") adjust(current.key, 0, "cancel");
    else adjust(current.key, 0, current.moved ? "release" : "tap");
    hint();
  }
  for (const type of [
    "pointerup",
    "lostpointercapture",
    "pointercancel",
  ] as const)
    canvas.addEventListener(type, end, opts);
  return {
    home,
    paint(...args: Parameters<typeof update>) {
      update(...args);
      draw();
      canvas.dataset.ready = "true";
    },
    dispose() {
      abort.abort();
      observer.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
        if (
          o instanceof T.Mesh ||
          o instanceof T.Line ||
          o instanceof T.Points ||
          o instanceof T.Sprite
        ) {
          o.geometry.dispose();
          for (const m of [o.material].flat()) {
            for (const v of Object.values(m))
              if (v instanceof T.Texture) v.dispose();
            m.dispose();
          }
        }
      });
      release();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
