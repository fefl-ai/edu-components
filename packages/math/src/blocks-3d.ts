import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import {
  evaluateBlocks,
  isBlocksCube,
  sameBlocksCube,
  type BlocksCube,
  type BlocksEditAction,
  type BlocksView2D,
} from "./blocks.ts";

export type BlocksStageView = "overview" | BlocksView2D;

export interface BlocksStageCallbacks {
  onCubePreview?: (
    action: BlocksEditAction,
    cube: BlocksCube,
  ) => boolean;
  onCubeCommit?: (
    action: BlocksEditAction,
    cube: BlocksCube,
  ) => void;
  onCubeCancel?: () => void;
}

interface ProjectionCell {
  a: number;
  b: number;
}

interface ActiveInteraction {
  pointerId: number;
  startX: number;
  startY: number;
  action: BlocksEditAction;
  cube: BlocksCube;
}

const VIEW_INDEX: Record<BlocksStageView, number> = {
  overview: 0,
  front: 1,
  side: 2,
  top: 3,
};

const GRID_CENTER = 1.5;
const DRAG_THRESHOLD = 5;

function cloneCube(cube: BlocksCube): BlocksCube {
  return { x: cube.x, y: cube.y, z: cube.z };
}

/**
 * 积木三视图 3D 舞台：
 * - 单个 InstancedMesh 绘制 1–24 块方块；
 * - 射线拾取实例面，按下预览、抬起提交，失焦或 Escape 取消；
 * - 当前正/侧/俯投影由实例化半透明格面与一条合并轮廓线表达；
 * - 隐藏原物时只保留当前投影轮廓与环境台面。
 */
export class Blocks3DStage extends Edu3DStage {
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: BlocksStageCallbacks;
  private cubes: BlocksCube[] = [];
  private cubesMesh?: T.InstancedMesh;
  private projectionGroups: Partial<Record<BlocksView2D, T.Group>> = {};
  private projectionMode: BlocksView2D | null = "front";
  private originalVisible = true;
  private tool: BlocksEditAction = "add";
  private pickingEnabled = true;
  private interaction?: ActiveInteraction;
  private pickRaycaster = new T.Raycaster();
  private pickNdc = new T.Vector2();
  private ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  private eventCleanups: (() => void)[] = [];

  constructor(
    container: HTMLElement,
    theme: Edu3DTheme = "dark",
    callbacks: BlocksStageCallbacks = {},
  ) {
    super(container, {
      theme,
      chrome: false,
      intro: false,
      cameraPos: [-6.2, 6.4, 7.6],
      target: [0, 1.4, 0],
      fov: 38,
      gridSize: 16,
      floorRadius: 9,
      views: [
        { label: "正视", pos: [0, 2.6, 8.8], target: [0, 1.5, 0] },
        { label: "侧视", pos: [-8.8, 2.6, 0], target: [0, 1.5, 0] },
        { label: "俯视", pos: [0, 10, 2], target: [0, 1, 0] },
      ],
    });
    this.canvas = this.renderer.domElement;
    this.callbacks = callbacks;
    this.bindInteraction();
  }

  setData(cubes: readonly BlocksCube[]) {
    const result = evaluateBlocks({ cubes: [...cubes] });
    this.cubes = result.cubes;
    this.cubesMesh = undefined;
    this.projectionGroups = {};
    this.disposeInstances();
    this.clearWorld();

    const p = this.palette;
    const slabMat = new T.MeshPhysicalMaterial({
      color: p.floor,
      roughness: 0.78,
      metalness: 0.05,
      clearcoat: 0,
      envMapIntensity: 0.28,
    });
    const slab = new T.Mesh(
      new RoundedBoxGeometry(4.16, 0.12, 4.16, 2, 0.04),
      slabMat,
    );
    slab.position.set(0, -0.09, 0);
    slab.userData.noShadow = true;
    this.world.add(slab);

    const cubeMat = new T.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.52,
      metalness: 0.08,
      clearcoat: 0.03,
      clearcoatRoughness: 0.56,
      envMapIntensity: 0.34,
    });
    cubeMat.userData.tamed = true;
    const cubeGeo = new RoundedBoxGeometry(0.9, 0.9, 0.9, 2, 0.07);
    const cubeMesh = new T.InstancedMesh(
      cubeGeo,
      cubeMat,
      result.cubes.length,
    );
    cubeMesh.name = "blocks-cubes";
    cubeMesh.frustumCulled = false;

    const dummy = new T.Object3D();
    const bottomColor = new T.Color(p.signal2);
    const upperColor = new T.Color(p.signal);
    const accentColor = new T.Color(p.focus);
    const instanceColor = new T.Color();
    result.cubes.forEach((cube, index) => {
      dummy.position.set(
        cube.x - GRID_CENTER,
        cube.z + 0.5,
        cube.y - GRID_CENTER,
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cubeMesh.setMatrixAt(index, dummy.matrix);
      const heightMix = Math.min(
        1,
        (cube.z + cube.x * 0.22) / 3.66,
      );
      instanceColor
        .copy(bottomColor)
        .lerp(upperColor, heightMix)
        .lerp(accentColor, cube.y * 0.025);
      cubeMesh.setColorAt(index, instanceColor);
    });
    cubeMesh.instanceMatrix.needsUpdate = true;
    if (cubeMesh.instanceColor) cubeMesh.instanceColor.needsUpdate = true;
    cubeMesh.visible = this.originalVisible;
    this.cubesMesh = cubeMesh;
    this.world.add(cubeMesh);

    this.buildProjection(
      "front",
      result.front.map((cell) => ({ a: cell.x, b: cell.z })),
    );
    this.buildProjection(
      "side",
      result.side.map((cell) => ({ a: cell.y, b: cell.z })),
    );
    this.buildProjection(
      "top",
      result.top.map((cell) => ({ a: cell.x, b: cell.y })),
    );
    this.syncProjectionVisibility();
  }

  private buildProjection(
    view: BlocksView2D,
    cells: readonly ProjectionCell[],
  ) {
    const p = this.palette;
    const group = new T.Group();
    group.name = `blocks-projection-${view}`;
    group.visible = false;

    const tileMat = new T.MeshBasicMaterial({
      color: p.signal2,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: true,
    });
    tileMat.userData.tamed = true;
    const tileMesh = new T.InstancedMesh(
      new T.BoxGeometry(1, 1, 1),
      tileMat,
      cells.length,
    );
    tileMesh.name = `blocks-projection-tiles-${view}`;
    tileMesh.frustumCulled = false;
    tileMesh.userData.noShadow = true;
    tileMesh.renderOrder = 5;

    const dummy = new T.Object3D();
    const linePositions: number[] = [];
    cells.forEach((cell, index) => {
      if (view === "front") {
        dummy.position.set(
          cell.a - GRID_CENTER,
          cell.b + 0.5,
          -2.16,
        );
        dummy.scale.set(0.88, 0.88, 0.06);
        dummy.updateMatrix();
        tileMesh.setMatrixAt(index, dummy.matrix);
        const cx = cell.a - GRID_CENTER;
        const cy = cell.b + 0.5;
        const cz = -2.09;
        const r = 0.44;
        linePositions.push(
          cx - r, cy - r, cz, cx + r, cy - r, cz,
          cx + r, cy - r, cz, cx + r, cy + r, cz,
          cx + r, cy + r, cz, cx - r, cy + r, cz,
          cx - r, cy + r, cz, cx - r, cy - r, cz,
        );
      } else if (view === "side") {
        dummy.position.set(
          3.16,
          cell.b + 0.5,
          cell.a - GRID_CENTER,
        );
        dummy.scale.set(0.06, 0.88, 0.88);
        dummy.updateMatrix();
        tileMesh.setMatrixAt(index, dummy.matrix);
        const cx = 3.09;
        const cy = cell.b + 0.5;
        const cz = cell.a - GRID_CENTER;
        const r = 0.44;
        linePositions.push(
          cx, cy - r, cz - r, cx, cy - r, cz + r,
          cx, cy - r, cz + r, cx, cy + r, cz + r,
          cx, cy + r, cz + r, cx, cy + r, cz - r,
          cx, cy + r, cz - r, cx, cy - r, cz - r,
        );
      } else {
        dummy.position.set(
          cell.a - GRID_CENTER,
          0.012,
          cell.b - GRID_CENTER,
        );
        dummy.scale.set(0.88, 0.024, 0.88);
        dummy.updateMatrix();
        tileMesh.setMatrixAt(index, dummy.matrix);
        const cx = cell.a - GRID_CENTER;
        const cy = 0.03;
        const cz = cell.b - GRID_CENTER;
        const r = 0.44;
        linePositions.push(
          cx - r, cy, cz - r, cx + r, cy, cz - r,
          cx + r, cy, cz - r, cx + r, cy, cz + r,
          cx + r, cy, cz + r, cx - r, cy, cz + r,
          cx - r, cy, cz + r, cx - r, cy, cz - r,
        );
      }
    });
    tileMesh.instanceMatrix.needsUpdate = true;

    const lineGeo = new T.BufferGeometry();
    lineGeo.setAttribute(
      "position",
      new T.Float32BufferAttribute(linePositions, 3),
    );
    const lineMat = new T.LineBasicMaterial({
      color: p.signal,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      toneMapped: false,
    });
    const outline = new T.LineSegments(lineGeo, lineMat);
    outline.name = `blocks-projection-outline-${view}`;
    outline.userData.noShadow = true;
    outline.renderOrder = 6;

    group.add(tileMesh, outline);
    this.projectionGroups[view] = group;
    this.world.add(group);
  }

  private syncProjectionVisibility() {
    (["front", "side", "top"] as const).forEach((view) => {
      const group = this.projectionGroups[view];
      if (group) group.visible = this.projectionMode === view;
    });
  }

  private disposeInstances() {
    this.world.traverse((object) => {
      const mesh = object as T.InstancedMesh;
      if (mesh.isInstancedMesh) mesh.dispose();
    });
  }

  setProjection(view: BlocksView2D | null) {
    this.projectionMode = view;
    this.syncProjectionVisibility();
    this.invalidate();
  }

  setOriginalVisible(visible: boolean) {
    this.originalVisible = visible;
    if (this.cubesMesh) this.cubesMesh.visible = visible;
    this.invalidate();
  }

  setTool(tool: BlocksEditAction) {
    this.tool = tool;
  }

  setPickingEnabled(enabled: boolean) {
    this.pickingEnabled = enabled;
    if (!enabled) this.cancelInteraction();
  }

  focusView(view: BlocksStageView, ms = 760) {
    this.flyTo(VIEW_INDEX[view], ms);
  }

  cancelInteraction() {
    if (!this.interaction) return;
    this.interaction = undefined;
    this.callbacks.onCubeCancel?.();
    this.invalidate();
  }

  private pointerToRay(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    this.pickNdc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.pickRaycaster.setFromCamera(this.pickNdc, this.camera);
    return true;
  }

  private lowestEmptyZ(x: number, y: number): number | null {
    for (let z = 0; z <= 3; z += 1) {
      if (!this.cubes.some((cube) => cube.x === x && cube.y === y && cube.z === z)) {
        return z;
      }
    }
    return null;
  }

  private resolvePick(
    event: PointerEvent,
  ): { action: BlocksEditAction; cube: BlocksCube } | undefined {
    if (!this.pointerToRay(event) || !this.cubesMesh) return undefined;
    const hit = this.pickRaycaster.intersectObject(this.cubesMesh, false)[0];
    if (hit) {
      if (hit.instanceId === undefined) return undefined;
      const cube = this.cubes[hit.instanceId];
      if (!cube) return undefined;
      if (this.tool === "remove") {
        return { action: "remove", cube: cloneCube(cube) };
      }

      const normal = hit.face?.normal;
      if (!normal) return undefined;
      let dx = 0;
      let dy = 0;
      let dz = 0;
      const ax = Math.abs(normal.x);
      const ay = Math.abs(normal.y);
      const az = Math.abs(normal.z);
      if (ax >= ay && ax >= az) {
        dx = Math.sign(normal.x);
      } else if (ay >= az) {
        dz = Math.sign(normal.y);
      } else {
        dy = Math.sign(normal.z);
      }
      const target = {
        x: cube.x + dx,
        y: cube.y + dy,
        z: cube.z + dz,
      };
      if (
        isBlocksCube(target) &&
        !this.cubes.some((current) => sameBlocksCube(current, target))
      ) {
        return { action: "add", cube: target };
      }
      return undefined;
    }

    if (this.tool !== "add") return undefined;
    const point = new T.Vector3();
    if (!this.pickRaycaster.ray.intersectPlane(this.ground, point)) {
      return undefined;
    }
    if (
      point.x < -2 ||
      point.x >= 2 ||
      point.z < -2 ||
      point.z >= 2
    ) {
      return undefined;
    }
    const x = Math.floor(point.x + 2);
    const y = Math.floor(point.z + 2);
    const z = this.lowestEmptyZ(x, y);
    if (z === null) return undefined;
    return { action: "add", cube: { x, y, z } };
  }

  private bindInteraction() {
    const down = (event: PointerEvent) => {
      if (
        !this.pickingEnabled ||
        !this.originalVisible ||
        event.button !== 0 ||
        this.interaction
      ) {
        return;
      }
      const picked = this.resolvePick(event);
      if (!picked) return;
      const accepted =
        this.callbacks.onCubePreview?.(picked.action, picked.cube) ?? true;
      if (!accepted) return;
      this.interaction = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        action: picked.action,
        cube: picked.cube,
      };
      this.invalidate();
    };

    const move = (event: PointerEvent) => {
      const active = this.interaction;
      if (!active || active.pointerId !== event.pointerId) return;
      if (
        Math.hypot(
          event.clientX - active.startX,
          event.clientY - active.startY,
        ) > DRAG_THRESHOLD
      ) {
        this.cancelInteraction();
      }
    };

    const up = (event: PointerEvent) => {
      const active = this.interaction;
      if (!active || active.pointerId !== event.pointerId) return;
      this.interaction = undefined;
      if (
        Math.hypot(
          event.clientX - active.startX,
          event.clientY - active.startY,
        ) > DRAG_THRESHOLD
      ) {
        this.callbacks.onCubeCancel?.();
        this.invalidate();
        return;
      }
      this.callbacks.onCubeCommit?.(active.action, active.cube);
      this.invalidate();
    };

    const cancel = (event: PointerEvent) => {
      if (!this.interaction || this.interaction.pointerId !== event.pointerId) {
        return;
      }
      this.cancelInteraction();
    };

    const blur = () => this.cancelInteraction();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") this.cancelInteraction();
    };

    this.canvas.addEventListener("pointerdown", down);
    this.canvas.addEventListener("pointermove", move);
    this.canvas.addEventListener("pointerup", up);
    this.canvas.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", blur);
    window.addEventListener("keydown", key);
    this.eventCleanups.push(
      () => this.canvas.removeEventListener("pointerdown", down),
      () => this.canvas.removeEventListener("pointermove", move),
      () => this.canvas.removeEventListener("pointerup", up),
      () => this.canvas.removeEventListener("pointercancel", cancel),
      () => window.removeEventListener("blur", blur),
      () => window.removeEventListener("keydown", key),
    );
  }

  override dispose() {
    this.cancelInteraction();
    this.eventCleanups.forEach((cleanup) => cleanup());
    this.eventCleanups = [];
    this.disposeInstances();
    super.dispose();
  }
}
