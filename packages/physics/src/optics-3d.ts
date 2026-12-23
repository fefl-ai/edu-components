import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";
import type { OpticsResult } from "./optics.ts";
import {
  clamp,
  clipSegmentX,
  computeOpticsModel,
  OPTICS_BENCH as B,
  type OpticsSceneModel,
  type Point2,
} from "./optics-geometry.ts";
import { createOpticsMaterials, type OpticsMaterials } from "./optics-materials.ts";
import {
  buildBench,
  buildFocalMarkers,
  buildLensAssembly,
  buildOpticalAxis,
  buildScreenAssembly,
  buildShutter,
  buildSourceAssembly,
  buildStudio,
  type ScreenParts,
  type SourceParts,
} from "./optics-parts.ts";

export interface OpticsStageCallbacks {
  onObjectDistanceDrag?: (cm: number, final: boolean) => void;
  onScreenDistanceDrag?: (cm: number, final: boolean) => void;
  on2D?: () => void;
}

const SOURCE_FACE_OFFSET = 0.462;
const SCREEN_FACE_OFFSET = 0.069;

function disposeObject(root: T.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as T.Mesh;
    if (mesh.isMesh || (obj as T.Line).isLine) {
      mesh.geometry?.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) mat.forEach((item) => item.dispose());
      else mat?.dispose();
    }
  });
}

function toVector3(point: Point2, z = 0) {
  return new T.Vector3(point.x, point.y, z);
}

/**
 * 薄透镜成像精密光学平台：
 * - 暖白重型光具座、T 型槽、滚花滑座、镀铬立柱、精密刻度和橡胶底脚；
 * - 发光物屏光源、Lathe 双凸透镜、磨砂投影光屏与独立遮挡板；
 * - 所有主光线由薄透镜近轴关系直接计算，支持实像、虚像、u=f 与半透镜遮挡反例；
 * - 全程序化贴图与几何，不依赖外部资源，可离线运行。
 */
export class Optics3DStage extends Edu3DStage {
  private built = false;
  private mats: OpticsMaterials | null = null;
  private source: SourceParts | null = null;
  private readonly framing: ResizeObserver;
  private screen: ScreenParts | null = null;
  private shutter: T.Group | null = null;
  private fMarkers: T.Mesh[] = [];
  private f2Markers: T.Mesh[] = [];
  private rayObjects: T.Object3D[] = [];
  private photonDots: { mesh: T.Mesh; pts: T.Vector3[]; phase: number }[] = [];
  private callbacks: OpticsStageCallbacks;

  constructor(
    container: HTMLElement,
    theme: Edu3DTheme = "dark",
    callbacks: OpticsStageCallbacks = {},
  ) {
    super(container, {
      theme,
      cameraPos: [-2.08, 2.18, 5.02],
      target: [-0.32, 1.27, 0],
      fov: 34,
      gridSize: 16,
      floorRadius: 9,
      hint: "拖动光源改物距 · 拖动光屏找清晰的像 · 滚轮缩放",
      on2D: callbacks.on2D,
      views: [
        { label: "正视", pos: [0, 1.43, 7.3], target: [0, 1.43, 0] },
        { label: "特写", pos: [-1.15, 2.02, 3.28], target: [0, 1.58, 0] },
      ],
      onTick: (sec) => this.animate(sec),
    });
    this.callbacks = callbacks;
    const fit = () => {
      const aspect = container.clientWidth / Math.max(1, container.clientHeight);
      if (!aspect) return;
      this.camera.zoom = Math.min(0.83, aspect / 2.48);
      // On narrow screens the panel already provides the same numerical readout.
      const labels = container.querySelector<HTMLElement>(".e3d-labels");
      if (labels) labels.hidden = container.clientWidth < 740;
      this.camera.updateProjectionMatrix();
      this.invalidate();
    };
    this.framing = new ResizeObserver(fit);
    this.framing.observe(container);
    fit();
  }

  private buildScene() {
    if (this.built) return;
    this.built = true;
    const mats = createOpticsMaterials(this.theme);
    this.mats = mats;
    // 防止核心舞台把光屏自发光误判为旧式全发光材质并压暗。
    mats.screenPanel.userData.tamed = true;

    this.world.add(buildStudio(mats), buildBench(mats), buildOpticalAxis(), buildLensAssembly(mats));

    this.source = buildSourceAssembly(mats);
    this.world.add(this.source.root);

    this.screen = buildScreenAssembly(mats);
    this.world.add(this.screen.root);

    this.shutter = buildShutter(mats);
    this.shutter.visible = false;
    this.world.add(this.shutter);

    const focal = buildFocalMarkers(mats);
    this.fMarkers = focal.fMarkers;
    this.f2Markers = focal.f2Markers;
    this.world.add(...this.fMarkers, ...this.f2Markers);

    const minRootX = B.objectMinX - SOURCE_FACE_OFFSET;
    const maxRootX = B.objectMaxX - SOURCE_FACE_OFFSET;
    this.addDraggable(this.source.root, {
      axis: "x",
      min: minRootX,
      max: maxRootX,
      hint: "拖动光源改变物距 u",
      onDrag: (rootX) => {
        const objectX = rootX + SOURCE_FACE_OFFSET;
        const cm = clamp(Math.round(-objectX / B.scaleCm), 3, 50);
        this.callbacks.onObjectDistanceDrag?.(cm, false);
      },
      onEnd: (rootX) => {
        const objectX = rootX + SOURCE_FACE_OFFSET;
        const cm = clamp(Math.round(-objectX / B.scaleCm), 3, 50);
        this.callbacks.onObjectDistanceDrag?.(cm, true);
      },
    });

    this.addDraggable(this.screen.root, {
      axis: "x",
      min: B.imageMinX + SCREEN_FACE_OFFSET,
      max: B.imageMaxX + SCREEN_FACE_OFFSET,
      hint: "拖动光屏寻找清晰的像",
      onDrag: (rootX) => {
        const cm = clamp(Math.round(((rootX - SCREEN_FACE_OFFSET) / B.scaleCm) * 2) / 2, B.screenMinCm, B.screenMaxCm);
        this.callbacks.onScreenDistanceDrag?.(cm, false);
      },
      onEnd: (rootX) => {
        const cm = clamp(Math.round(((rootX - SCREEN_FACE_OFFSET) / B.scaleCm) * 2) / 2, B.screenMinCm, B.screenMaxCm);
        this.callbacks.onScreenDistanceDrag?.(cm, true);
      },
    });
  }

  private clearRays() {
    for (const obj of this.rayObjects) {
      this.world.remove(obj);
      disposeObject(obj);
    }
    this.rayObjects = [];
    this.photonDots = [];
  }

  private addRayMaterial(color: number, opacity: number, additive = false) {
    return new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
      fog: false,
    });
  }

  private addBeamSegment(
    a: Point2,
    b: Point2,
    color: number,
    opacity: number,
    radius: number,
    additive = false,
  ) {
    const start = toVector3(a, 0.015);
    const end = toVector3(b, 0.015);
    const dir = end.clone().sub(start);
    const len = dir.length();
    if (len < 1e-5) return;
    const mesh = new T.Mesh(
      new T.CylinderGeometry(radius, radius, len, 8, 1, false),
      this.addRayMaterial(color, opacity, additive),
    );
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
    mesh.userData.noShadow = true;
    mesh.renderOrder = additive ? 5 : 4;
    this.world.add(mesh);
    this.rayObjects.push(mesh);
  }

  private addDashedLine(a: Point2, b: Point2, color: number, opacity: number) {
    const geometry = new T.BufferGeometry().setFromPoints([toVector3(a, 0.018), toVector3(b, 0.018)]);
    const line = new T.Line(
      geometry,
      new T.LineDashedMaterial({
        color,
        transparent: true,
        opacity,
        dashSize: 0.13,
        gapSize: 0.085,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      }),
    );
    line.computeLineDistances();
    line.userData.noShadow = true;
    line.renderOrder = 4;
    this.world.add(line);
    this.rayObjects.push(line);
  }

  private addVirtualMarker(model: OpticsSceneModel, color: number) {
    if (model.imageX === null || model.imageY === null) return;
    const endY = clamp(model.imageY, B.axisY - 1.05, B.axisY + 1.15);
    if (Math.abs(endY - B.axisY) < 0.025) return;
    this.addDashedLine({ x: model.imageX, y: B.axisY }, { x: model.imageX, y: endY }, color, 0.86);

    const upward = endY > B.axisY;
    const arrow = new T.Mesh(
      new T.ConeGeometry(0.05, 0.125, 18),
      this.addRayMaterial(color, 0.92),
    );
    arrow.position.set(model.imageX, endY - (upward ? 0.055 : -0.055), 0.018);
    arrow.rotation.z = upward ? 0 : Math.PI;
    arrow.userData.noShadow = true;
    arrow.renderOrder = 5;
    this.world.add(arrow);
    this.rayObjects.push(arrow);
  }

  private addRays(model: OpticsSceneModel, res: OpticsResult, occludedHalf: boolean) {
    const dark = this.theme === "dark";
    const boost = dark ? 1.0 : 1.02;
    const warm = new T.Color(dark ? 0xffb449 : 0xc45d12).multiplyScalar(boost).getHex();
    const virtualColor = new T.Color(dark ? 0x63b8ff : 0x2563eb).multiplyScalar(dark ? 1.28 : 1).getHex();
    const coreOpacity = occludedHalf ? 0.55 : 0.9;
    const glowOpacity = occludedHalf ? 0.03 : 0.05;

    for (const ray of model.rays) {
      if (ray.blocked) continue;
      this.addBeamSegment(ray.incoming[0], ray.incoming[1], warm, coreOpacity, 0.0065);
      this.addBeamSegment(ray.incoming[0], ray.incoming[1], warm, glowOpacity, 0.018, true);
      this.addBeamSegment(ray.outgoing[0], ray.outgoing[1], warm, coreOpacity, 0.0065);
      this.addBeamSegment(ray.outgoing[0], ray.outgoing[1], warm, glowOpacity, 0.018, true);

      if (ray.extension) {
        const [a, b] = clipSegmentX(ray.extension[0], ray.extension[1], -B.benchHalfLength + 0.08, B.benchHalfLength - 0.08);
        this.addDashedLine(a, b, virtualColor, 0.86);
      }

      const dot = new T.Mesh(
        new T.SphereGeometry(0.019, 12, 10),
        this.addRayMaterial(warm, occludedHalf ? 0.7 : 0.85, true),
      );
      dot.userData.noShadow = true;
      dot.renderOrder = 6;
      this.world.add(dot);
      this.rayObjects.push(dot);
      this.photonDots.push({
        mesh: dot,
        pts: [toVector3(ray.incoming[0], 0.025), toVector3(ray.incoming[1], 0.025), toVector3(ray.outgoing[1], 0.025)],
        phase: this.photonDots.length * 0.29,
      });
    }

    if (res.imageType === "virtual") {
      this.addVirtualMarker(model, virtualColor);
    }
  }

  private animate(sec: number) {
    if (this.reducedMotion) return;
    if (this.source) {
      const pulse = 0.5 + 0.5 * Math.sin(sec * 6.4);
      this.source.emitterHalo.material.opacity = 0.4 + pulse * 0.06;
      this.source.lampLight.intensity = (this.theme === "dark" ? 2.0 : 1.25) + pulse * 0.14;
    }
    for (const dot of this.photonDots) {
      if (dot.pts.length < 2) continue;
      const t = (sec * 0.3 + dot.phase) % 1;
      const scaled = t * (dot.pts.length - 1);
      const index = Math.min(dot.pts.length - 2, Math.floor(scaled));
      dot.mesh.position.lerpVectors(dot.pts[index], dot.pts[index + 1], scaled - index);
    }
  }

  setData(
    res: OpticsResult,
    focalLength: number,
    objectDistance: number,
    objectHeight: number,
    occludedHalf: boolean,
    screenDistanceCm?: number,
  ) {
    this.buildScene();
    const mats = this.mats!;
    const source = this.source!;
    const screen = this.screen!;
    const p = this.palette;
    const model = computeOpticsModel(res, objectDistance, objectHeight, occludedHalf, screenDistanceCm);

    // 光源、物屏与光屏的发光/成像面分别对齐到各自物像坐标。
    source.root.position.set(model.objectX - SOURCE_FACE_OFFSET, 0, 0);
    const headY = B.axisY + model.objectHeightWorld / 2;
    this.ease(source.head, "position", [0, headY, 0]);
    this.ease(source.filament, "scale", [1, model.objectHeightWorld, 1]);
    source.filament.position.set(SOURCE_FACE_OFFSET, 0, 0);
    source.emitterHalo.position.set(0.51, 0, 0.02);
    source.emitterHalo.scale.setScalar(0.72 + model.objectHeightWorld * 0.22);

    this.shutter!.visible = occludedHalf;

    screen.root.position.set(model.screenX + SCREEN_FACE_OFFSET, 0, 0);
    screen.root.visible = model.screenVisible;
    mats.screenPanel.emissiveIntensity =
      this.theme === "dark"
        ? 0.18 + res.brightnessRatio * 0.72
        : 0.05 + res.brightnessRatio * 0.24;
    mats.marker.opacity = 0.5 + res.brightnessRatio * 0.48;

    const realImage = res.imageType === "real";
    const sharpness = realImage ? model.sharpness : 0;
    mats.imageMarker.opacity = (0.3 + 0.68 * res.brightnessRatio) * sharpness;
    mats.screenGlow.opacity = (this.theme === "dark" ? 0.82 : 0.46) * res.brightnessRatio * sharpness;

    const showImage =
      realImage && !model.outOfFrame && model.imageY !== null && model.imageHeightWorld !== null && sharpness > 0.04;
    const showBlur =
      realImage &&
      model.defocusCm > 0.4 &&
      model.imageRawX !== null &&
      model.imageHeightWorld !== null &&
      !model.outOfFrame;
    screen.image.visible = showImage || showBlur;
    if (showImage && model.imageHeightWorld !== null) {
      // 出框只裁剪像标记，不缩放像高。
      const clippedH = clamp(model.imageHeightWorld, -B.screenHalfHeight, B.screenHalfHeight);
      const hasMarker = Math.abs(clippedH) > 0.018;
      screen.bar.visible = hasMarker;
      screen.arrow.visible = hasMarker;
      screen.glow.visible = hasMarker;
      screen.bar.scale.set(1, Math.max(0.02, Math.abs(clippedH)), 1);
      screen.bar.position.y = clippedH / 2;
      const direction = clippedH >= 0 ? 1 : -1;
      screen.arrow.position.y = clippedH - direction * 0.065;
      screen.arrow.rotation.z = direction < 0 ? Math.PI : 0;
      screen.glow.position.y = clippedH;
      screen.glow.scale.setScalar(0.66 + (this.theme === "dark" ? 0.26 : 0.1) * res.brightnessRatio);
    } else {
      screen.bar.visible = false;
      screen.arrow.visible = false;
      screen.glow.visible = false;
    }
    // 离焦时屏上叠加弥散光斑：偏离像平面越远，光斑越大、像标记越淡。
    screen.blur.visible = showBlur;
    if (showBlur && model.imageRawX !== null && model.imageHeightWorld !== null) {
      const chiefY = (model.imageHeightWorld * model.screenX) / model.imageRawX;
      screen.blur.position.y = clamp(chiefY, -B.screenHalfHeight, B.screenHalfHeight);
      const size = 0.3 + model.blurRadiusWorld * 2.6;
      screen.blur.scale.set(size, size, 1);
      mats.screenBlur.opacity =
        (this.theme === "dark" ? 0.62 : 0.42) * res.brightnessRatio * (1 - sharpness * 0.7);
    }

    const safeF = Math.min(model.fX, B.benchHalfLength - 0.12);
    const safe2F = Math.min(model.f2X, B.benchHalfLength - 0.12);
    this.fMarkers[0].visible = model.fX <= B.benchHalfLength - 0.1;
    this.fMarkers[1].visible = model.fX <= B.benchHalfLength - 0.1;
    this.f2Markers[0].visible = model.f2X <= B.benchHalfLength - 0.1;
    this.f2Markers[1].visible = model.f2X <= B.benchHalfLength - 0.1;
    this.ease(this.fMarkers[0], "position", [-safeF, B.axisY, 0]);
    this.ease(this.fMarkers[1], "position", [safeF, B.axisY, 0]);
    this.ease(this.f2Markers[0], "position", [-safe2F, B.axisY, 0]);
    this.ease(this.f2Markers[1], "position", [safe2F, B.axisY, 0]);

    this.clearRays();
    this.addRays(model, res, occludedHalf);
    this.labels = [];

    const objectLabelY = clamp(model.objectTopY + 0.43, 2.34, 2.51);
    const rawObjectX = -objectDistance * B.scaleCm;
    const objectOffRail = rawObjectX < B.objectMinX - 1e-6 || rawObjectX > B.objectMaxX + 1e-6;
    const objectNearLimit = rawObjectX > B.objectMaxX + 1e-6;
    this.labels.push({
      pos: new T.Vector3(model.objectX, objectLabelY, 0),
      title: objectOffRail ? (objectNearLimit ? "物距 · 近端限位" : "物距 · 导轨限位") : "物距",
      sub: `u = ${objectDistance} cm${objectOffRail ? " · 已裁剪至座端" : ""}`,
      accent: objectOffRail ? p.errCss : p.focusCss,
      alert: objectOffRail,
      level: "secondary",
    });
    this.labels.push({
      pos: new T.Vector3(safeF, B.axisY - 0.74, 0),
      title: `F = ${focalLength} cm`,
      level: "hint",
    });

    const screenLabelY = B.axisY - 1.02;
    if (realImage) {
      const focused = model.defocusCm <= 0.4;
      this.labels.push({
        pos: new T.Vector3(model.screenX, screenLabelY, 0),
        title: `光屏 v′ = ${model.screenCm.toFixed(1)} cm`,
        sub: focused
          ? "像清晰 · 屏在像平面"
          : `模糊 · 离焦 ${model.defocusCm.toFixed(1)} cm · 移动光屏或点「一键找像」`,
        accent: focused ? p.doneCss : p.focusCss,
        alert: !focused,
        level: "secondary",
      });
    } else {
      this.labels.push({
        pos: new T.Vector3(model.screenX, screenLabelY, 0),
        title: `光屏 v′ = ${model.screenCm.toFixed(1)} cm`,
        sub: res.imageType === "virtual" ? "虚像不能呈在光屏上 · 透过透镜观察" : "出射光平行 · 光屏承接不到像",
        accent: p.signalCss,
        level: "secondary",
      });
    }

    if (res.imageDistance !== null && res.imageHeight !== null && model.imageX !== null && model.imageY !== null) {
      const isReal = res.imageType === "real";
      const labelY = 2.58;
      const magnification = res.magnification?.toFixed(2) ?? "-";
      this.labels.push({
        pos: new T.Vector3(clamp(model.imageX, -2.9, 2.9), labelY, 0),
        title: isReal
          ? model.outOfFrame
            ? "倒立实像 · 出框裁剪"
            : "倒立实像"
          : "正立虚像（同侧）",
        sub: isReal
          ? `v = ${res.imageDistance.toFixed(1)} cm · m = ${magnification} · 亮度 ${Math.round(res.brightnessRatio * 100)}%${model.outOfFrame ? " · 像点越界" : ""}`
          : `|v| = ${Math.abs(res.imageDistance).toFixed(1)} cm · m = ${magnification} · 亮度 ${Math.round(res.brightnessRatio * 100)}%`,
        accent: model.outOfFrame ? p.errCss : isReal ? p.doneCss : p.signalCss,
        alert: model.outOfFrame,
        level: "primary",
      });
    } else {
      this.labels.push({
        pos: new T.Vector3(1.45, B.axisY + 0.62, 0),
        title: "焦点 u = f · 不成像",
        sub: "出射光互相平行",
        accent: p.errCss,
        alert: true,
        level: "primary",
      });
    }
  }

  private releaseMaps() {
    if (!this.mats) return;
    const maps = new Set<T.Texture>();
    for (const material of Object.values(this.mats)) {
      if (material?.map?.isTexture) maps.add(material.map);
    }
    for (const map of maps) map.dispose();
  }

  setTheme(theme: Edu3DTheme) {
    if (this.theme === theme) return;
    this.releaseMaps();
    this.world.traverse((obj) => {
      const sprite = obj as T.Sprite;
      if (sprite.isSprite) sprite.material.dispose();
    });
    this.clearWorld();
    this.rayObjects = [];
    this.photonDots = [];
    this.fMarkers = [];
    this.f2Markers = [];
    this.source = null;
    this.screen = null;
    this.shutter = null;
    this.mats = null;
    this.built = false;
    super.setTheme(theme);
  }

  dispose() {
    this.framing.disconnect();
    this.releaseMaps();
    this.clearRays();
    this.world.traverse((obj) => {
      const sprite = obj as T.Sprite;
      if (sprite.isSprite) sprite.material.dispose();
    });
    super.dispose();
  }
}
