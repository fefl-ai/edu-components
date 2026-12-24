import type { OpticsResult } from "./optics.ts";

export interface Point2 {
  x: number;
  y: number;
}

export interface PrincipalRay {
  kind: "parallel" | "upper" | "center" | "lower";
  incoming: [Point2, Point2];
  outgoing: [Point2, Point2];
  extension?: [Point2, Point2];
  lensY: number;
  blocked: boolean;
}

export interface OpticsSceneModel {
  objectX: number;
  objectTopY: number;
  objectHeightWorld: number;
  fX: number;
  f2X: number;
  imageRawX: number | null;
  imageRawY: number | null;
  imageX: number | null;
  imageY: number | null;
  imageHeightWorld: number | null;
  screenX: number;
  screenCm: number;
  screenManual: boolean;
  defocusCm: number;
  sharpness: number;
  blurRadiusWorld: number;
  screenVisible: boolean;
  outOfFrame: boolean;
  rays: PrincipalRay[];
  parallelOutgoing: boolean;
}

/**
 * 光具座统一尺度。长度用 cm 输入，场景内按固定比例映射，保证拖拽与光路同构。
 */
export const OPTICS_BENCH = {
  axisY: 1.6,
  scaleCm: 0.09,
  heightScaleCm: 0.12,
  benchHalfLength: 3.53,
  objectMinX: -3.22,
  objectMaxX: -0.58,
  objectMaxDistanceWorld: 3.22,
  imageMinX: 9 * 0.09,
  imageMaxX: 35 * 0.09,
  virtualMinX: -3.12,
  screenParkX: 2.82,
  screenMinCm: 9,
  screenMaxCm: 35,
  lensClearRadius: 0.58,
  lensOuterRadius: 0.69,
  rayEndX: 3.44,
  objectHeightMin: 0.24,
  objectHeightMax: 0.52,
  imageHeightLimit: 1.08,
  screenHalfHeight: 0.64,
  screenHalfWidth: 0.51,
  rulerHalfCm: 35,
} as const;

export interface RulerTick {
  cm: number;
  x: number;
  major: boolean;
  mid: boolean;
  height: number;
  label: string;
}

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export interface ScreenFocus {
  screenCm: number;
  defocusCm: number;
  sharpness: number;
}

/**
 * 光屏对焦状态。光屏是独立器材：未指定位置时自动贴住像平面（演示模式），
 * 指定后按实际位置计算离焦量与清晰度，偏离像平面越远光斑越散。
 */
export function screenFocus(res: OpticsResult, screenDistanceCm?: number): ScreenFocus {
  const B = OPTICS_BENCH;
  const parkCm = B.screenParkX / B.scaleCm;
  if (res.imageType !== "real" || res.imageDistance === null) {
    const screenCm = clamp(screenDistanceCm ?? parkCm, B.screenMinCm, B.screenMaxCm);
    return { screenCm, defocusCm: 0, sharpness: 0 };
  }
  const screenCm = clamp(screenDistanceCm ?? res.imageDistance, B.screenMinCm, B.screenMaxCm);
  const defocusCm = Math.abs(screenCm - res.imageDistance);
  const sharpness = clamp(1 - Math.max(0, defocusCm - 0.4) / 3.6, 0, 1);
  return { screenCm, defocusCm, sharpness };
}

/** 刻度尺贴图的像素布局：两端各留 30px 安装边，保证尺寸与标签完全确定。 */
const rulerMargin = 30;
export const rulerWidth = 2 * OPTICS_BENCH.rulerHalfCm * OPTICS_BENCH.scaleCm / (1 - 2 * rulerMargin / 2048);

export function makeRulerTicks(startCm = -40, endCm = 40, stepCm = 1, widthPx = 2048): RulerTick[] {
  const ticks: RulerTick[] = [];
  const margin = rulerMargin;
  const usable = widthPx - margin * 2;
  const count = Math.round((endCm - startCm) / stepCm);
  for (let i = 0; i <= count; i++) {
    const cm = startCm + i * stepCm;
    const major = Math.abs(cm % 10) < 1e-6;
    const mid = !major && Math.abs(cm % 5) < 1e-6;
    ticks.push({
      cm,
      x: margin + ((cm - startCm) / (endCm - startCm)) * usable,
      major,
      mid,
      height: major ? 34 : mid ? 23 : 12,
      label: major ? String(Math.abs(cm)) : "",
    });
  }
  return ticks;
}

/** 滚花锁紧旋钮的二维星形轮廓。 */
export function makeKnurledProfile(teeth = 28, outer = 0.115, inner = 0.101): [number, number][] {
  const count = teeth * 2;
  const points: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const radius = i % 2 === 0 ? outer : inner;
    points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  return points;
}

function lineOutgoing(lensPoint: Point2, slope: number, endX: number): [Point2, Point2] {
  return [lensPoint, { x: endX, y: lensPoint.y + slope * (endX - lensPoint.x) }];
}

/**
 * 几何光学场景模型：所有光路由薄透镜近轴关系严格推出，渲染层不再二次近似。
 */
export function computeOpticsModel(
  res: OpticsResult,
  objectDistance: number,
  objectHeight: number,
  occludedHalf: boolean,
  screenDistanceCm?: number,
): OpticsSceneModel {
  const B = OPTICS_BENCH;
  const rawObjectX = -objectDistance * B.scaleCm;
  const objectX = clamp(rawObjectX, B.objectMinX, B.objectMaxX);
  const objectHeightWorld = clamp(objectHeight * B.heightScaleCm, B.objectHeightMin, B.objectHeightMax);
  const objectTopY = B.axisY + objectHeightWorld;
  const fX = res.focalLength * B.scaleCm;
  const f2X = fX * 2;

  let imageRawX: number | null = null;
  let imageRawY: number | null = null;
  let imageX: number | null = null;
  let imageY: number | null = null;
  let imageHeightWorld: number | null = null;
  let outOfFrame = false;
  const focus = screenFocus(res, screenDistanceCm);
  const screenManual = screenDistanceCm !== undefined;
  let screenX = focus.screenCm * B.scaleCm;
  let blurRadiusWorld = 0;

  if (res.imageDistance !== null && res.imageHeight !== null) {
    imageRawX = res.imageDistance * B.scaleCm;
    // 严格使用几何相似关系；超出光具座/光屏时只裁剪显示，不缩放或改写像高。
    imageRawY = B.axisY + (objectHeightWorld * imageRawX) / objectX;
    imageHeightWorld = imageRawY - B.axisY;
    imageX = clamp(imageRawX, B.virtualMinX, B.imageMaxX);
    imageY = imageRawY;
    if (res.imageType === "real") {
      screenX = clamp(screenX, B.imageMinX, B.imageMaxX);
      const defocusWorld = Math.abs(screenX - imageRawX);
      blurRadiusWorld = clamp((B.lensClearRadius * defocusWorld) / Math.max(imageRawX, 0.4), 0, 0.62);
      outOfFrame =
        imageRawX > B.imageMaxX + 1e-9 ||
        Math.abs(imageHeightWorld) > B.screenHalfHeight + 1e-9;
    } else {
      outOfFrame =
        Math.abs(imageRawX) > Math.abs(B.virtualMinX) + 1e-9 ||
        Math.abs(imageHeightWorld) > B.imageHeightLimit + 1e-9;
    }
  }

  const objectPoint: Point2 = { x: objectX, y: objectTopY };
  const lensOffsets: { kind: PrincipalRay["kind"]; offset: number }[] = [
    { kind: "parallel", offset: objectHeightWorld },
    { kind: "upper", offset: objectHeightWorld * 0.36 },
    { kind: "center", offset: 0 },
    { kind: "lower", offset: -objectHeightWorld * 0.5 },
  ];

  const parallelOutgoing = res.imageType === "none";
  const rays = lensOffsets.map<PrincipalRay>(({ kind, offset }) => {
    const lensY = B.axisY + offset;
    const lensPoint = { x: 0, y: lensY };
    let outgoing: [Point2, Point2];
    let extension: [Point2, Point2] | undefined;

    if (res.imageType === "none" || imageRawX === null || imageRawY === null) {
      const slope = -objectHeightWorld / Math.max(1e-6, fX);
      outgoing = lineOutgoing(lensPoint, slope, B.rayEndX);
    } else {
      const slope = (imageRawY - lensY) / imageRawX;
      // 实像光线始终画到光屏所在的夹持平面，便于观察会聚先后与屏上光斑。
      const endX = res.imageType === "virtual" ? B.rayEndX : screenX;
      outgoing = lineOutgoing(lensPoint, slope, endX);
      if (res.imageType === "virtual") {
        extension = [lensPoint, { x: imageRawX, y: imageRawY }];
      }
    }

    return {
      kind,
      incoming: [objectPoint, lensPoint],
      outgoing,
      extension,
      lensY,
      blocked: occludedHalf && offset < -1e-6,
    };
  });

  return {
    objectX,
    objectTopY,
    objectHeightWorld,
    fX,
    f2X,
    imageRawX,
    imageRawY,
    imageX,
    imageY,
    imageHeightWorld,
    screenX,
    screenCm: focus.screenCm,
    screenManual,
    defocusCm: focus.defocusCm,
    sharpness: focus.sharpness,
    blurRadiusWorld,
    screenVisible: true,
    outOfFrame,
    rays,
    parallelOutgoing,
  };
}

/** 在任意水平面截取线段，用于把超出光具座的反向延长线夹持在可视区内。 */
export function clipSegmentX(a: Point2, b: Point2, minX: number, maxX: number): [Point2, Point2] {
  const dx = b.x - a.x;
  if (Math.abs(dx) < 1e-9) return [a, b];
  const t0 = clamp((minX - a.x) / dx, 0, 1);
  const t1 = clamp((maxX - a.x) / dx, 0, 1);
  const ta = Math.min(t0, t1);
  const tb = Math.max(t0, t1);
  return [
    { x: a.x + dx * ta, y: a.y + (b.y - a.y) * ta },
    { x: a.x + dx * tb, y: a.y + (b.y - a.y) * tb },
  ];
}
