import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import { createEarthMapTexture, type EarthTextureTheme } from "./earth-texture.ts";
import type {
  GeoPoint,
  GraticuleGridStep,
  GraticuleResult,
} from "./graticule.ts";

export type GraticuleMarker = "marker" | "reference";

export interface GraticuleStageCallbacks {
  onPointPreview?: (marker: GraticuleMarker, point: GeoPoint) => void;
  onPointEnd?: (marker: GraticuleMarker, point: GeoPoint) => void;
  onPointCancel?: () => void;
  on2D?: () => void;
}

const EARTH_RADIUS = 2.15;
const EARTH_CENTER_Y = 2.28;
const ARC_SEGMENTS = 48;
const MARKER_RADIUS = 0.105;
const MAX_GRID_INDEX = 180;
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const center = new T.Vector3(0, EARTH_CENTER_Y, 0);

function unitGeoVector(latitude: number, longitude: number) {
  const lat = (latitude * Math.PI) / 180;
  const lon = (longitude * Math.PI) / 180;
  const cosLat = Math.cos(lat);
  return new T.Vector3(
    cosLat * Math.cos(lon),
    Math.sin(lat),
    -cosLat * Math.sin(lon),
  );
}

function globePoint(
  latitude: number,
  longitude: number,
  radius = EARTH_RADIUS,
) {
  return unitGeoVector(latitude, longitude).multiplyScalar(radius).add(center);
}

function disposeGeometry(geometry: T.BufferGeometry | undefined) {
  geometry?.dispose();
}

/**
 * 经纬网 3D 舞台：低反射球体、15°/30° 经纬网合批、赤道/本初子午线与最短大圆弧。
 * 标记点沿球面拖动，由射线交点反算并四舍五入到 1°。
 */
export class Graticule3DStage extends Edu3DStage {
  private readonly callbacks: GraticuleStageCallbacks;
  private readonly earthMaterial: T.MeshStandardMaterial;
  private readonly gridMaterial: T.LineBasicMaterial;
  private readonly majorMaterial: T.LineBasicMaterial;
  private readonly markerMaterial: T.MeshStandardMaterial;
  private readonly arcMaterial: T.LineBasicMaterial;
  private readonly markerGeometry = new T.SphereGeometry(MARKER_RADIUS, 24, 16);
  private readonly markers: T.InstancedMesh;
  private readonly arcPositions = new Float32Array((ARC_SEGMENTS + 1) * 3);
  private readonly arcGeometry = new T.BufferGeometry();
  private readonly arcLine: T.Line;
  private readonly earth: T.Mesh<T.SphereGeometry, T.MeshStandardMaterial>;
  private readonly canvas: HTMLCanvasElement;
  private readonly surfaceRaycaster = new T.Raycaster();
  private readonly pointer = new T.Vector2();
  private readonly matrix = new T.Matrix4();
  private gridLines?: T.LineSegments;
  private majorLines?: T.LineSegments;
  private currentStep: GraticuleGridStep | null = null;
  private textureTheme: EarthTextureTheme | null = null;
  private cachedMarker: GeoPoint = { latitude: 0, longitude: 0 };
  private cachedReference: GeoPoint = { latitude: 0, longitude: 0 };
  private surfaceDrag:
    | {
        pointerId: number;
        marker: GraticuleMarker;
        initial: GeoPoint;
        last: GeoPoint;
        changed: boolean;
      }
    | undefined;
  private hoveredMarker: GraticuleMarker | null = null;

  constructor(
    container: HTMLElement,
    theme: Edu3DTheme = "dark",
    callbacks: GraticuleStageCallbacks = {},
  ) {
    super(container, {
      theme,
      on2D: callbacks.on2D,
      cameraPos: [-3.2, 4.5, -6.8],
      target: [0, EARTH_CENTER_Y, 0],
      fov: 36,
      gridSize: 14,
      floorRadius: 8,
      hint: "拖动标记点或对照点 · 切换 15° / 30° 经纬网",
      views: [
        { label: "中国", pos: [-1.4, 3.3, -3.3], target: [0, EARTH_CENTER_Y, 0] },
        { label: "侧面", pos: [0, 3.1, 7.6], target: [0, EARTH_CENTER_Y, 0] },
        { label: "俯视", pos: [0, 8.5, 0.05], target: [0, EARTH_CENTER_Y, 0] },
      ],
    });
    this.controls.minDistance = 2.75;
    this.callbacks = callbacks;
    this.canvas = this.renderer.domElement;
    const p = this.palette;

    const earthMap = createEarthMapTexture(theme);
    this.textureTheme = theme;
    this.earthMaterial = new T.MeshStandardMaterial({
      color: earthMap
        ? 0xffffff
        : new T.Color(p.floor).lerp(new T.Color(p.signal2), 0.72),
      map: earthMap,
      roughness: 0.72,
      metalness: 0.04,
      envMapIntensity: 0.28,
    });
    this.gridMaterial = new T.LineBasicMaterial({
      color: p.gridLine,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    this.majorMaterial = new T.LineBasicMaterial({
      color: p.focus,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    this.markerMaterial = new T.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.16,
      envMapIntensity: 0.32,
    });
    this.arcMaterial = new T.LineBasicMaterial({
      color: p.signal,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });

    this.earth = new T.Mesh(
      new T.SphereGeometry(EARTH_RADIUS, 56, 36),
      this.earthMaterial,
    );
    this.earth.position.copy(center);
    this.earth.receiveShadow = true;
    this.world.add(this.earth);

    this.markers = new T.InstancedMesh(
      this.markerGeometry,
      this.markerMaterial,
      2,
    );
    this.markers.frustumCulled = false;
    this.markers.renderOrder = 8;
    this.markers.userData.noShadow = true;
    this.world.add(this.markers);

    this.arcGeometry.setAttribute(
      "position",
      new T.BufferAttribute(this.arcPositions, 3),
    );
    this.arcLine = new T.Line(this.arcGeometry, this.arcMaterial);
    this.arcLine.frustumCulled = false;
    this.arcLine.renderOrder = 6;
    this.arcLine.userData.noShadow = true;
    this.world.add(this.arcLine);

    this.canvas.addEventListener("pointerdown", this.onPointerDown, {
      capture: true,
    });
    this.canvas.addEventListener("pointermove", this.onPointerMove, {
      capture: true,
    });
    this.canvas.addEventListener("pointerup", this.onPointerUp, {
      capture: true,
    });
    this.canvas.addEventListener("pointercancel", this.onPointerCancel, {
      capture: true,
    });
    this.canvas.addEventListener("pointerleave", this.onPointerLeave);
    this.canvas.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("blur", this.onWindowBlur);
  }

  setData(result: GraticuleResult) {
    const p = this.palette;
    this.cachedMarker = { ...result.marker };
    this.cachedReference = { ...result.reference };
    if (this.textureTheme !== this.theme) {
      this.earthMaterial.map?.dispose();
      const nextMap = createEarthMapTexture(this.theme);
      this.earthMaterial.map = nextMap;
      this.earthMaterial.needsUpdate = true;
      this.textureTheme = this.theme;
    }
    if (this.earthMaterial.map) {
      this.earthMaterial.color.setHex(0xffffff);
    } else {
      this.earthMaterial.color
        .copy(new T.Color(p.floor))
        .lerp(new T.Color(p.signal2), 0.72);
    }
    this.gridMaterial.color.setHex(p.gridLine);
    this.majorMaterial.color.setHex(p.focus);
    this.arcMaterial.color.setHex(p.signal);
    this.markerMaterial.emissive.setHex(p.signal);
    this.markerMaterial.emissiveIntensity =
      this.theme === "dark" ? 0.16 : 0.06;

    if (result.gridStepDeg !== this.currentStep) {
      this.currentStep = result.gridStepDeg;
      this.rebuildGraticule(result.gridStepDeg);
    }
    this.updateMarkers(result);
    this.updateArc(result);
    this.updateLabels(result);
  }

  private rebuildGraticule(stepDeg: GraticuleGridStep) {
    if (this.gridLines) {
      this.world.remove(this.gridLines);
      disposeGeometry(this.gridLines.geometry);
      this.gridLines = undefined;
    }
    if (this.majorLines) {
      this.world.remove(this.majorLines);
      disposeGeometry(this.majorLines.geometry);
      this.majorLines = undefined;
    }

    const surfaceRadius = EARTH_RADIUS + 0.014;
    const gridPositions: number[] = [];
    const pushSegment = (
      target: number[],
      latitudeA: number,
      longitudeA: number,
      latitudeB: number,
      longitudeB: number,
      radius: number,
    ) => {
      const a = globePoint(latitudeA, longitudeA, radius);
      const b = globePoint(latitudeB, longitudeB, radius);
      target.push(a.x, a.y, a.z, b.x, b.y, b.z);
    };

    for (let latitude = -90 + stepDeg; latitude < 90; latitude += stepDeg) {
      if (latitude === 0) continue;
      for (let index = 0; index < 96; index++) {
        const lonA = -180 + (index / 96) * 360;
        const lonB = -180 + ((index + 1) / 96) * 360;
        pushSegment(
          gridPositions,
          latitude,
          lonA,
          latitude,
          lonB,
          surfaceRadius,
        );
      }
    }
    for (let longitude = -180; longitude < 180; longitude += stepDeg) {
      if (longitude === 0) continue;
      for (let index = 0; index < 48; index++) {
        const latA = -90 + (index / 48) * 180;
        const latB = -90 + ((index + 1) / 48) * 180;
        pushSegment(
          gridPositions,
          latA,
          longitude,
          latB,
          longitude,
          surfaceRadius,
        );
      }
    }
    const gridGeometry = new T.BufferGeometry();
    gridGeometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(gridPositions, 3),
    );
    this.gridLines = new T.LineSegments(gridGeometry, this.gridMaterial);
    this.gridLines.frustumCulled = false;
    this.gridLines.renderOrder = 3;
    this.gridLines.userData.noShadow = true;
    this.world.add(this.gridLines);

    const majorPositions: number[] = [];
    for (let index = 0; index < 128; index++) {
      const lonA = -180 + (index / 128) * 360;
      const lonB = -180 + ((index + 1) / 128) * 360;
      pushSegment(
        majorPositions,
        0,
        lonA,
        0,
        lonB,
        surfaceRadius + 0.008,
      );
    }
    for (const longitude of [0, 180]) {
      for (let index = 0; index < 64; index++) {
        const latA = -90 + (index / 64) * 180;
        const latB = -90 + ((index + 1) / 64) * 180;
        pushSegment(
          majorPositions,
          latA,
          longitude,
          latB,
          longitude,
          surfaceRadius + 0.008,
        );
      }
    }
    const majorGeometry = new T.BufferGeometry();
    majorGeometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(majorPositions, 3),
    );
    this.majorLines = new T.LineSegments(majorGeometry, this.majorMaterial);
    this.majorLines.frustumCulled = false;
    this.majorLines.renderOrder = 4;
    this.majorLines.userData.noShadow = true;
    this.world.add(this.majorLines);
  }

  private updateMarkers(result: GraticuleResult) {
    const points = [result.marker, result.reference];
    points.forEach((point, index) => {
      const position = globePoint(
        point.latitude,
        point.longitude,
        EARTH_RADIUS + MARKER_RADIUS * 0.55,
      );
      this.matrix.makeTranslation(position.x, position.y, position.z);
      this.markers.setMatrixAt(index, this.matrix);
    });
    this.markers.instanceMatrix.needsUpdate = true;
    this.markers.computeBoundingSphere();
    this.markers.setColorAt(0, new T.Color(this.palette.signal));
    this.markers.setColorAt(1, new T.Color(this.palette.focus));
    if (this.markers.instanceColor) {
      this.markers.instanceColor.needsUpdate = true;
    }
  }

  private updateArc(result: GraticuleResult) {
    const a = unitGeoVector(result.marker.latitude, result.marker.longitude);
    const b = unitGeoVector(result.reference.latitude, result.reference.longitude);
    const dot = clamp(a.dot(b), -1, 1);
    const angle = Math.acos(dot);
    const position = this.arcGeometry.getAttribute(
      "position",
    ) as T.BufferAttribute;
    const radius = EARTH_RADIUS + 0.045;
    const sinAngle = Math.sin(angle);
    for (let index = 0; index <= ARC_SEGMENTS; index++) {
      const t = index / ARC_SEGMENTS;
      let unit: T.Vector3;
      if (angle < 1e-6) {
        unit = a.clone();
      } else if (Math.abs(sinAngle) < 1e-5) {
        const axis = new T.Vector3(1, 0, 0);
        if (Math.abs(a.dot(axis)) > 0.9) axis.set(0, 0, 1);
        const side = new T.Vector3().crossVectors(a, axis).normalize();
        unit = a
          .clone()
          .multiplyScalar(Math.cos(Math.PI * t))
          .addScaledVector(side, Math.sin(Math.PI * t));
      } else {
        unit = a
          .clone()
          .multiplyScalar(Math.sin((1 - t) * angle) / sinAngle)
          .addScaledVector(b, Math.sin(t * angle) / sinAngle);
      }
      unit.normalize().multiplyScalar(radius).add(center);
      position.setXYZ(index, unit.x, unit.y, unit.z);
    }
    position.needsUpdate = true;
  }

  private updateLabels(result: GraticuleResult) {
    const p = this.palette;
    const markerPos = globePoint(
      result.marker.latitude,
      result.marker.longitude,
      EARTH_RADIUS + 0.42,
    );
    const referencePos = globePoint(
      result.reference.latitude,
      result.reference.longitude,
      EARTH_RADIUS + 0.42,
    );
    this.labels = [
      {
        pos: markerPos,
        title: "标记点",
        sub: `${result.marker.latitudeReading} · ${result.marker.longitudeReading} · ${result.marker.hemisphereLabel}`,
        accent: p.signalCss,
        level: "primary",
      },
      {
        pos: referencePos,
        title: "对照点",
        sub: `${result.reference.latitudeReading} · ${result.reference.longitudeReading} · ${result.reference.hemisphereLabel}`,
        accent: p.focusCss,
        level: "secondary",
      },
    ];
  }

  private setPointer(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    this.pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.surfaceRaycaster.setFromCamera(this.pointer, this.camera);
    return true;
  }

  private pickMarker(): GraticuleMarker | null {
    const hits = this.surfaceRaycaster.intersectObject(this.markers, false);
    const instanceId = hits[0]?.instanceId;
    if (instanceId === 0) return "marker";
    if (instanceId === 1) return "reference";
    return null;
  }

  private snapGlobePoint(): GeoPoint | null {
    const hits = this.surfaceRaycaster.intersectObject(this.earth, false);
    const hit = hits[0];
    if (!hit) return null;
    const relative = hit.point.clone().sub(center);
    const length = relative.length();
    if (length < 1e-6) return null;
    const latitude = (Math.asin(clamp(relative.y / length, -1, 1)) * 180) / Math.PI;
    const longitude = (Math.atan2(-relative.z, relative.x) * 180) / Math.PI;
    return {
      latitude: clamp(Math.round(latitude), -90, 90),
      longitude: clamp(Math.round(longitude), -MAX_GRID_INDEX, MAX_GRID_INDEX),
    };
  }

  private readonly onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || this.surfaceDrag) return;
    if (!this.setPointer(event)) return;
    const marker = this.pickMarker();
    if (!marker) return;
    const initial = marker === "marker" ? this.cachedMarker : this.cachedReference;
    this.surfaceDrag = {
      pointerId: event.pointerId,
      marker,
      initial: { ...initial },
      last: { ...initial },
      changed: false,
    };
    this.controls.enabled = false;
    this.canvas.setPointerCapture?.(event.pointerId);
    this.canvas.style.cursor = "grabbing";
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private readonly onPointerMove = (event: PointerEvent) => {
    if (!this.surfaceDrag) {
      if (event.pointerType === "mouse" && this.setPointer(event)) {
        const hovered = this.pickMarker();
        if (hovered !== this.hoveredMarker) {
          this.hoveredMarker = hovered;
          this.canvas.style.cursor = hovered ? "grab" : "";
        }
      }
      return;
    }
    if (event.pointerId !== this.surfaceDrag.pointerId) return;
    if (!this.setPointer(event)) return;
    const point = this.snapGlobePoint();
    if (!point) return;
    const other =
      this.surfaceDrag.marker === "marker"
        ? this.cachedReference
        : this.cachedMarker;
    if (
      point.latitude === other.latitude &&
      point.longitude === other.longitude
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const moved =
      point.latitude !== this.surfaceDrag.last.latitude ||
      point.longitude !== this.surfaceDrag.last.longitude;
    this.surfaceDrag.last = point;
    if (moved) {
      this.surfaceDrag.changed =
        this.surfaceDrag.changed ||
        point.latitude !== this.surfaceDrag.initial.latitude ||
        point.longitude !== this.surfaceDrag.initial.longitude;
      this.callbacks.onPointPreview?.(this.surfaceDrag.marker, point);
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private readonly onPointerUp = (event: PointerEvent) => {
    if (!this.surfaceDrag || event.pointerId !== this.surfaceDrag.pointerId) {
      return;
    }
    const drag = this.surfaceDrag;
    this.endDrag(event.pointerId);
    if (drag.changed) {
      this.callbacks.onPointEnd?.(drag.marker, drag.last);
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private readonly onPointerCancel = (event: PointerEvent) => {
    if (!this.surfaceDrag || event.pointerId !== this.surfaceDrag.pointerId) {
      return;
    }
    this.cancelInteraction();
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private readonly onPointerLeave = () => {
    if (this.surfaceDrag) return;
    this.hoveredMarker = null;
    this.canvas.style.cursor = "";
  };

  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !this.surfaceDrag) return;
    event.preventDefault();
    event.stopPropagation();
    this.cancelInteraction();
  };

  private readonly onWindowBlur = () => {
    if (this.surfaceDrag) this.cancelInteraction();
  };

  private endDrag(pointerId: number) {
    this.surfaceDrag = undefined;
    this.controls.enabled = true;
    if (this.canvas.hasPointerCapture?.(pointerId)) {
      this.canvas.releasePointerCapture(pointerId);
    }
    this.canvas.style.cursor = this.hoveredMarker ? "grab" : "";
  }

  cancelInteraction() {
    if (!this.surfaceDrag) return;
    const pointerId = this.surfaceDrag.pointerId;
    this.endDrag(pointerId);
    this.callbacks.onPointCancel?.();
  }

  dispose() {
    this.cancelInteraction();
    this.canvas.removeEventListener("pointerdown", this.onPointerDown, {
      capture: true,
    });
    this.canvas.removeEventListener("pointermove", this.onPointerMove, {
      capture: true,
    });
    this.canvas.removeEventListener("pointerup", this.onPointerUp, {
      capture: true,
    });
    this.canvas.removeEventListener("pointercancel", this.onPointerCancel, {
      capture: true,
    });
    this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
    this.canvas.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("blur", this.onWindowBlur);
    super.dispose();
  }
}
