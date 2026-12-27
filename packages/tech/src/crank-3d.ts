import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import { normalizeCrankAngleDeg, type CrankResult } from "./crank.ts";

const TRACK_SPAN = 5.2;
const ORIGIN_X = -2.3;
const MECH_Y = 3.08;
const CRANK_Z = 0.18;
const ROD_Z = 0.42;
const RULER_Y = 0.39;
const RULER_Z = 0.855;
const RAIL_OFFSET = 0.63;
const UP = new T.Vector3(0, 1, 0);

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

class VelocityArrow extends T.Group {
  private readonly shaft: T.Mesh;
  private readonly head: T.Mesh;

  constructor(material: T.MeshBasicMaterial) {
    super();
    const shaftGeometry = new T.CylinderGeometry(1, 1, 1, 12);
    shaftGeometry.translate(0, 0.5, 0);
    const headGeometry = new T.ConeGeometry(1, 1, 18);
    headGeometry.translate(0, 0.5, 0);
    this.shaft = new T.Mesh(shaftGeometry, material);
    this.head = new T.Mesh(headGeometry, material);
    for (const part of [this.shaft, this.head]) {
      part.userData.noShadow = true;
      part.renderOrder = 12;
    }
    this.add(this.shaft, this.head);
  }

  setVector(origin: T.Vector3, direction: T.Vector3, length: number) {
    if (length < 0.06 || direction.lengthSq() < 1e-10) {
      this.visible = false;
      return;
    }
    const unit = direction.clone().normalize();
    const headLength = Math.min(0.25, length * 0.42);
    const shaftLength = Math.max(0.02, length - headLength);
    this.visible = true;
    this.position.copy(origin);
    this.quaternion.setFromUnitVectors(UP, unit);
    this.shaft.scale.set(0.026, shaftLength, 0.026);
    this.head.position.set(0, shaftLength, 0);
    this.head.scale.set(0.082, headLength, 0.082);
  }
}

function setLinePoints(
  object: T.Line | T.LineSegments,
  points: T.Vector3[],
  maxPoints: number,
) {
  const attribute = object.geometry.getAttribute("position");
  const count = Math.min(points.length, maxPoints);
  for (let index = 0; index < count; index++) {
    const point = points[index];
    attribute.setXYZ(index, point.x, point.y, point.z);
  }
  attribute.needsUpdate = true;
  object.geometry.setDrawRange(0, count);
}

function makeBufferGeometry(maxPoints: number) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute(
    "position",
    new T.BufferAttribute(new Float32Array(maxPoints * 3), 3),
  );
  return geometry;
}

/**
 * 平面曲柄滑块 3D 实验台。
 * 曲柄臂、连杆、滑块与销轴都读取 evaluateCrank() 的同一次结果；
 * 曲柄销可直接拖动，松手后位置保持不变，不引入独立动画状态。
 */
export class Crank3DStage extends Edu3DStage {
  readonly crankArm = new T.Group();
  readonly sliderGroup = new T.Group();
  readonly rodGroup = new T.Group();
  readonly velocityArrow: VelocityArrow;

  private built = false;
  private lastResult?: CrankResult;
  private compact = false;
  private dimensionKey = "";
  private geometryKey = "";
  private readonly hostElement: HTMLElement;
  private readonly compactObserver: ResizeObserver;
  private readonly onAngleChange?: (angleDeg: number) => void;

  private frameMat!: T.MeshPhysicalMaterial;
  private darkMat!: T.MeshPhysicalMaterial;
  private baseMat!: T.MeshPhysicalMaterial;
  private steelMat!: T.MeshPhysicalMaterial;
  private rodMat!: T.MeshPhysicalMaterial;
  private focusMat!: T.MeshPhysicalMaterial;
  private signalMat!: T.MeshPhysicalMaterial;
  private sliderMat!: T.MeshPhysicalMaterial;
  private ruleMat!: T.MeshPhysicalMaterial;
  private scaleLineMat!: T.LineBasicMaterial;
  private majorLineMat!: T.LineBasicMaterial;
  private guideMat!: T.LineDashedMaterial;
  private midpointGuideMat!: T.LineDashedMaterial;
  private sweepMat!: T.LineBasicMaterial;
  private arrowMat!: T.MeshBasicMaterial;

  private armBar!: T.Mesh;
  private hubCap!: T.Mesh;
  private counterweight!: T.Mesh;
  private crankPin!: T.Mesh;
  private sliderPin!: T.Mesh;
  private rodBar!: T.Mesh;
  private rodCollarA!: T.Mesh;
  private rodCollarB!: T.Mesh;
  private crankHit!: T.Mesh;
  private sweepArc!: T.Line;
  private strokeGuide!: T.LineSegments;
  private midpointGuide!: T.Line;
  private rulerMajor!: T.LineSegments;
  private rulerMinor!: T.LineSegments;
  private angleTicks!: T.LineSegments;
  private currentMarker!: T.Group;
  private rightAngleMarker!: T.Group;
  private pointerCleanup?: () => void;
  private dragging?: {
    pointerId: number;
    offsetRad: number;
    lastAngle: number;
  };

  constructor(
    container: HTMLElement,
    theme: Edu3DTheme = "dark",
    onAngleChange?: (angleDeg: number) => void,
  ) {
    super(container, {
      theme,
      cameraPos: [3.9, 4.15, 10.9],
      target: [0.12, 2.72, 0],
      fov: 36,
      gridSize: 19,
      floorRadius: 10,
      hint: "拖拽旋转 · 滚轮缩放 · 拖动曲柄销转动机构",
      views: [
        { label: "正视", pos: [0.12, 3.02, 12.1], target: [0.12, 2.74, 0] },
        { label: "斜视", pos: [6.4, 4.55, 9.3], target: [0.12, 2.68, 0] },
        { label: "俯视", pos: [0.12, 11.8, 3.35], target: [0.12, 2.25, 0] },
      ],
    });
    this.hostElement = container;
    this.onAngleChange = onAngleChange;
    this.compact = container.clientWidth <= 540;
    this.syncViewport();
    this.compactObserver = new ResizeObserver(() => this.syncViewport());
    this.compactObserver.observe(container);
    this.velocityArrow = new VelocityArrow(
      new T.MeshBasicMaterial({
        color: this.palette.signal,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        userData: { signal: true },
      }),
    );
    this.world.add(this.velocityArrow);
    this.bindCrankDrag();
  }

  private syncViewport() {
    if (!this.camera) return;
    const compact = this.hostElement.clientWidth <= 540;
    if (this.compact !== compact && this.lastResult) {
      this.compact = compact;
      this.setData(this.lastResult);
    }
    this.compact = compact;
    const aspect =
      this.hostElement.clientWidth / Math.max(this.hostElement.clientHeight, 1);
    const fov = Math.max(
      36,
      Math.min(68, T.MathUtils.radToDeg(2 * Math.atan(0.34 / aspect))),
    );
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
      this.invalidate();
    }
  }

  private bindCrankDrag() {
    const canvas = this.renderer.domElement;
    const raycaster = new T.Raycaster();
    const ndc = new T.Vector2();
    const plane = new T.Plane(new T.Vector3(0, 0, 1), -ROD_Z);
    const pointerAngle = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      ndc.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, this.camera);
      const hit = raycaster.ray.intersectPlane(plane, new T.Vector3());
      if (!hit) return null;
      return Math.atan2(hit.y - MECH_Y, hit.x - ORIGIN_X);
    };
    const onDown = (event: PointerEvent) => {
      if (
        !this.onAngleChange ||
        !this.lastResult ||
        (event.pointerType === "mouse" && event.button !== 0)
      ) {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      ndc.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, this.camera);
      if (raycaster.intersectObject(this.crankHit, false).length === 0) return;
      const pointer = pointerAngle(event);
      if (pointer === null) return;
      this.dragging = {
        pointerId: event.pointerId,
        offsetRad: this.lastResult.crankAngleRad - pointer,
        lastAngle: Math.round(
          normalizeCrankAngleDeg(this.lastResult.params.crankAngleDeg),
        ),
      };
      this.controls.enabled = false;
      canvas.setPointerCapture?.(event.pointerId);
      canvas.style.cursor = "grabbing";
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const onMove = (event: PointerEvent) => {
      if (!this.dragging || event.pointerId !== this.dragging.pointerId) return;
      const pointer = pointerAngle(event);
      if (pointer === null) return;
      const next =
        Math.round(
          normalizeCrankAngleDeg(
            ((pointer + this.dragging.offsetRad) * 180) / Math.PI,
          ),
        ) % 360;
      if (next !== this.dragging.lastAngle) {
        this.dragging.lastAngle = next;
        this.onAngleChange?.(next);
      }
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const onUp = (event: PointerEvent) => {
      if (!this.dragging || event.pointerId !== this.dragging.pointerId) return;
      this.dragging = undefined;
      this.controls.enabled = true;
      canvas.style.cursor = "";
      canvas.releasePointerCapture?.(event.pointerId);
      event.stopImmediatePropagation();
    };
    canvas.addEventListener("pointerdown", onDown, { capture: true });
    canvas.addEventListener("pointermove", onMove, { capture: true });
    canvas.addEventListener("pointerup", onUp, { capture: true });
    canvas.addEventListener("pointercancel", onUp, { capture: true });
    canvas.addEventListener("lostpointercapture", onUp, { capture: true });
    this.pointerCleanup = () => {
      canvas.removeEventListener("pointerdown", onDown, { capture: true });
      canvas.removeEventListener("pointermove", onMove, { capture: true });
      canvas.removeEventListener("pointerup", onUp, { capture: true });
      canvas.removeEventListener("pointercancel", onUp, { capture: true });
      canvas.removeEventListener("lostpointercapture", onUp, { capture: true });
    };
  }

  private buildScene() {
    if (this.built) return;
    this.built = true;
    const p = this.palette;

    this.frameMat = new T.MeshPhysicalMaterial({
      color: p.structure,
      roughness: 0.44,
      metalness: 0.68,
      clearcoat: 0.08,
      clearcoatRoughness: 0.5,
      envMapIntensity: 0.42,
    });
    this.darkMat = new T.MeshPhysicalMaterial({
      color: p.floor,
      roughness: 0.52,
      metalness: 0.48,
      clearcoat: 0.04,
      envMapIntensity: 0.32,
    });
    this.baseMat = new T.MeshPhysicalMaterial({
      color: p.structure,
      roughness: 0.58,
      metalness: 0.38,
      clearcoat: 0.05,
      clearcoatRoughness: 0.55,
      envMapIntensity: 0.3,
    });
    this.steelMat = new T.MeshPhysicalMaterial({
      color: p.object,
      roughness: 0.32,
      metalness: 0.74,
      clearcoat: 0.12,
      clearcoatRoughness: 0.36,
      envMapIntensity: 0.5,
    });
    this.rodMat = new T.MeshPhysicalMaterial({
      color: p.object,
      roughness: 0.27,
      metalness: 0.78,
      clearcoat: 0.18,
      clearcoatRoughness: 0.3,
      envMapIntensity: 0.54,
    });
    this.focusMat = new T.MeshPhysicalMaterial({
      color: p.focus,
      roughness: 0.3,
      metalness: 0.72,
      clearcoat: 0.16,
      clearcoatRoughness: 0.34,
      envMapIntensity: 0.55,
    });
    this.signalMat = new T.MeshPhysicalMaterial({
      color: p.signal,
      roughness: 0.3,
      metalness: 0.42,
      clearcoat: 0.12,
      clearcoatRoughness: 0.4,
      envMapIntensity: 0.44,
      emissive: p.signal,
      emissiveIntensity: 0.08,
      userData: { signal: true },
    });
    this.sliderMat = new T.MeshPhysicalMaterial({
      color: p.signal2,
      roughness: 0.38,
      metalness: 0.56,
      clearcoat: 0.12,
      clearcoatRoughness: 0.38,
      envMapIntensity: 0.46,
    });
    this.ruleMat = new T.MeshPhysicalMaterial({
      color: p.focus,
      roughness: 0.32,
      metalness: 0.78,
      clearcoat: 0.08,
      envMapIntensity: 0.46,
    });
    this.scaleLineMat = new T.LineBasicMaterial({
      color: p.object,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.majorLineMat = new T.LineBasicMaterial({
      color: p.object,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });
    this.guideMat = new T.LineDashedMaterial({
      color: p.object,
      transparent: true,
      opacity: 0.32,
      dashSize: 0.11,
      gapSize: 0.09,
      depthWrite: false,
    });
    this.midpointGuideMat = new T.LineDashedMaterial({
      color: p.focus,
      transparent: true,
      opacity: 0.68,
      dashSize: 0.12,
      gapSize: 0.08,
      depthWrite: false,
    });
    this.sweepMat = new T.LineBasicMaterial({
      color: new T.Color(p.signal).multiplyScalar(p.signalBoost),
      transparent: true,
      opacity: 0.96,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      userData: { signal: true },
    });
    this.arrowMat = this.velocityArrow.children[0]
      ? ((this.velocityArrow.children[0] as T.Mesh)
          .material as T.MeshBasicMaterial)
      : new T.MeshBasicMaterial();

    this.buildBase();
    this.buildFrame();
    this.buildMechanism();
    this.buildGuides();
  }

  private buildBase() {
    const base = new T.Mesh(
      new RoundedBoxGeometry(7.0, 0.26, 1.86, 4, 0.08),
      this.baseMat,
    );
    base.position.set(0, 0.15, -0.1);
    base.castShadow = true;
    base.receiveShadow = true;
    this.world.add(base);

    const inset = new T.Mesh(
      new RoundedBoxGeometry(6.5, 0.07, 1.36, 3, 0.03),
      this.frameMat,
    );
    inset.position.set(0, 0.31, -0.16);
    this.world.add(inset);

    for (const [x, z] of [
      [-3.05, -0.64],
      [3.05, -0.64],
      [-3.05, 0.45],
      [3.05, 0.45],
    ] as const) {
      const foot = new T.Mesh(
        new T.CylinderGeometry(0.15, 0.17, 0.08, 20),
        this.darkMat,
      );
      foot.position.set(x, 0.045, z);
      this.world.add(foot);
    }

    const ruler = new T.Mesh(
      new RoundedBoxGeometry(5.9, 0.055, 0.17, 3, 0.018),
      this.ruleMat,
    );
    ruler.position.set(0.28, RULER_Y, 0.72);
    this.world.add(ruler);
  }

  private buildFrame() {
    const column = new T.Mesh(
      new RoundedBoxGeometry(0.46, MECH_Y - 0.2, 0.44, 4, 0.07),
      this.frameMat,
    );
    column.position.set(ORIGIN_X, (MECH_Y + 0.2) / 2, -0.36);
    column.castShadow = true;
    this.world.add(column);

    const saddle = new T.Mesh(
      new RoundedBoxGeometry(1.32, 0.17, 1.04, 3, 0.055),
      this.darkMat,
    );
    saddle.position.set(ORIGIN_X, 0.42, -0.18);
    this.world.add(saddle);

    const brace = new T.Mesh(
      new RoundedBoxGeometry(0.17, 1.72, 0.3, 3, 0.05),
      this.darkMat,
    );
    brace.position.set(ORIGIN_X - 0.5, 1.08, -0.3);
    brace.rotation.z = -0.42;
    this.world.add(brace);

    const housing = new T.Mesh(
      new T.CylinderGeometry(0.44, 0.44, 0.52, 34),
      this.darkMat,
    );
    housing.rotation.x = Math.PI / 2;
    housing.position.set(ORIGIN_X, MECH_Y, -0.12);
    this.world.add(housing);

    const ring = new T.Mesh(
      new T.TorusGeometry(0.35, 0.055, 12, 42),
      this.focusMat,
    );
    ring.position.set(ORIGIN_X, MECH_Y, 0.155);
    this.world.add(ring);

    for (const [offsetX, offsetY] of [
      [-0.4, 0.32],
      [0.4, 0.32],
      [-0.4, -0.32],
      [0.4, -0.32],
    ] as const) {
      const bolt = new T.Mesh(
        new T.CylinderGeometry(0.055, 0.055, 0.08, 12),
        this.focusMat,
      );
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(ORIGIN_X + offsetX, MECH_Y + offsetY, -0.31);
      this.world.add(bolt);
    }

    for (const y of [MECH_Y - RAIL_OFFSET, MECH_Y + RAIL_OFFSET]) {
      const rail = new T.Mesh(
        new RoundedBoxGeometry(4.72, 0.115, 0.33, 3, 0.045),
        this.steelMat,
      );
      rail.position.set(0.93, y, -0.06);
      rail.castShadow = true;
      this.world.add(rail);
    }

    for (const x of [-1.35, 3.02]) {
      const bracket = new T.Mesh(
        new RoundedBoxGeometry(0.18, 1.6, 0.3, 3, 0.045),
        this.darkMat,
      );
      bracket.position.set(x, MECH_Y, -0.24);
      this.world.add(bracket);

      const post = new T.Mesh(
        new RoundedBoxGeometry(0.2, MECH_Y - 0.28, 0.26, 3, 0.045),
        this.darkMat,
      );
      post.position.set(x, (MECH_Y + 0.28) / 2, -0.27);
      this.world.add(post);
    }
  }

  private buildMechanism() {
    this.crankArm.position.set(ORIGIN_X, MECH_Y, 0);
    this.world.add(this.crankArm);

    const armGeometry = new RoundedBoxGeometry(1, 0.22, 0.24, 3, 0.07);
    this.armBar = new T.Mesh(armGeometry, this.focusMat);
    this.armBar.position.set(0.5, 0, CRANK_Z);
    this.armBar.castShadow = true;
    this.crankArm.add(this.armBar);

    this.counterweight = new T.Mesh(
      new T.CylinderGeometry(0.26, 0.26, 0.27, 28),
      this.darkMat,
    );
    this.counterweight.rotation.x = Math.PI / 2;
    this.counterweight.position.set(-0.3, 0, CRANK_Z);
    this.crankArm.add(this.counterweight);

    this.hubCap = new T.Mesh(
      new T.CylinderGeometry(0.25, 0.25, 0.37, 32),
      this.steelMat,
    );
    this.hubCap.rotation.x = Math.PI / 2;
    this.hubCap.position.set(0, 0, CRANK_Z);
    this.crankArm.add(this.hubCap);

    const hubBolt = new T.Mesh(
      new T.CylinderGeometry(0.1, 0.1, 0.42, 22),
      this.darkMat,
    );
    hubBolt.rotation.x = Math.PI / 2;
    hubBolt.position.set(0, 0, CRANK_Z);
    this.crankArm.add(hubBolt);

    this.crankPin = new T.Mesh(
      new T.CylinderGeometry(0.115, 0.115, 0.52, 26),
      this.steelMat,
    );
    this.crankPin.rotation.x = Math.PI / 2;
    this.crankPin.position.z = ROD_Z;
    this.crankArm.add(this.crankPin);

    this.crankHit = new T.Mesh(
      new T.SphereGeometry(0.44, 16, 12),
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.crankHit.position.z = ROD_Z;
    this.crankHit.userData.noShadow = true;
    this.crankArm.add(this.crankHit);

    this.rodGroup.position.z = ROD_Z;
    this.world.add(this.rodGroup);
    this.rodBar = new T.Mesh(
      new RoundedBoxGeometry(1, 0.18, 0.15, 3, 0.06),
      this.rodMat,
    );
    this.rodBar.castShadow = true;
    this.rodGroup.add(this.rodBar);

    this.rodCollarA = new T.Mesh(
      new T.CylinderGeometry(0.19, 0.19, 0.18, 26),
      this.focusMat,
    );
    this.rodCollarA.rotation.x = Math.PI / 2;
    this.rodCollarB = this.rodCollarA.clone();
    this.rodGroup.add(this.rodCollarA, this.rodCollarB);

    this.sliderGroup.position.set(0, MECH_Y, 0);
    this.world.add(this.sliderGroup);
    const sliderBody = new T.Mesh(
      new RoundedBoxGeometry(0.94, 0.78, 0.76, 4, 0.085),
      this.sliderMat,
    );
    sliderBody.position.z = -0.02;
    sliderBody.castShadow = true;
    sliderBody.receiveShadow = true;
    this.sliderGroup.add(sliderBody);

    for (const y of [-0.5, 0.5]) {
      const shoe = new T.Mesh(
        new RoundedBoxGeometry(0.62, 0.12, 0.56, 3, 0.04),
        this.focusMat,
      );
      shoe.position.set(0, y, -0.06);
      this.sliderGroup.add(shoe);
    }

    const frontPlate = new T.Mesh(
      new RoundedBoxGeometry(0.62, 0.46, 0.08, 3, 0.04),
      this.darkMat,
    );
    frontPlate.position.set(0, 0, 0.38);
    this.sliderGroup.add(frontPlate);

    const signalStrip = new T.Mesh(
      new RoundedBoxGeometry(0.55, 0.07, 0.045, 3, 0.02),
      this.signalMat,
    );
    signalStrip.position.set(0, 0.26, 0.435);
    this.sliderGroup.add(signalStrip);

    this.sliderPin = new T.Mesh(
      new T.CylinderGeometry(0.115, 0.115, 0.48, 26),
      this.steelMat,
    );
    this.sliderPin.rotation.x = Math.PI / 2;
    this.sliderPin.position.z = ROD_Z;
    this.sliderGroup.add(this.sliderPin);

    const pinCap = new T.Mesh(
      new T.CylinderGeometry(0.075, 0.075, 0.04, 20),
      this.focusMat,
    );
    pinCap.rotation.x = Math.PI / 2;
    pinCap.position.set(0, 0, ROD_Z + 0.25);
    this.sliderGroup.add(pinCap);
  }

  private buildGuides() {
    this.angleTicks = new T.LineSegments(
      makeBufferGeometry(96),
      this.majorLineMat,
    );
    this.sweepArc = new T.Line(makeBufferGeometry(121), this.sweepMat);
    this.sweepArc.frustumCulled = false;
    this.strokeGuide = new T.LineSegments(makeBufferGeometry(8), this.guideMat);
    this.midpointGuide = new T.Line(
      makeBufferGeometry(2),
      this.midpointGuideMat,
    );
    this.rulerMajor = new T.LineSegments(
      makeBufferGeometry(80),
      this.majorLineMat,
    );
    this.rulerMinor = new T.LineSegments(
      makeBufferGeometry(160),
      this.scaleLineMat,
    );
    for (const object of [
      this.angleTicks,
      this.sweepArc,
      this.strokeGuide,
      this.midpointGuide,
      this.rulerMajor,
      this.rulerMinor,
    ]) {
      object.userData.noShadow = true;
      object.renderOrder = 6;
      this.world.add(object);
    }

    this.currentMarker = new T.Group();
    const markerBeam = new T.Mesh(
      new RoundedBoxGeometry(0.055, 0.3, 0.055, 2, 0.02),
      this.signalMat,
    );
    markerBeam.position.set(0, 0.56, 0.87);
    const markerHead = new T.Mesh(
      new T.ConeGeometry(0.085, 0.17, 4),
      this.signalMat,
    );
    markerHead.rotation.z = Math.PI;
    markerHead.position.set(0, 0.725, 0.87);
    this.currentMarker.add(markerBeam, markerHead);
    this.currentMarker.traverse((part) => (part.userData.noShadow = true));
    this.world.add(this.currentMarker);

    this.rightAngleMarker = new T.Group();
    const rightStem = new T.Mesh(
      new RoundedBoxGeometry(0.045, 0.28, 0.045, 2, 0.015),
      this.focusMat,
    );
    rightStem.position.set(0, 0.54, 0.88);
    const rightTip = new T.Mesh(
      new T.ConeGeometry(0.085, 0.17, 4),
      this.focusMat,
    );
    rightTip.rotation.z = Math.PI;
    rightTip.position.set(0, 0.36, 0.88);
    this.rightAngleMarker.add(rightStem, rightTip);
    this.rightAngleMarker.traverse((part) => (part.userData.noShadow = true));
    this.world.add(this.rightAngleMarker);
  }

  private syncMaterials() {
    const p = this.palette;
    const structureDark = new T.Color(p.structure);
    this.frameMat.color.set(p.structure);
    this.baseMat.color
      .set(p.structure)
      .multiplyScalar(this.theme === "dark" ? 0.58 : 0.74);
    this.darkMat.color
      .set(structureDark)
      .multiplyScalar(this.theme === "dark" ? 0.42 : 0.58);
    this.steelMat.color.set(p.object);
    this.rodMat.color.set(p.object);
    this.focusMat.color.set(p.focus);
    this.ruleMat.color.set(p.focus);
    this.signalMat.color.set(p.signal);
    this.signalMat.emissive.set(p.signal);
    this.signalMat.emissiveIntensity = this.theme === "dark" ? 0.12 : 0.02;
    this.sliderMat.color.set(p.signal2);
    this.scaleLineMat.color.set(p.object);
    this.majorLineMat.color.set(p.object);
    this.guideMat.color.set(p.object);
    this.midpointGuideMat.color.set(p.focus);
    this.sweepMat.color
      .set(p.signal)
      .multiplyScalar(this.theme === "dark" ? p.signalBoost : 1);
    this.arrowMat.color
      .set(p.signal)
      .multiplyScalar(this.theme === "dark" ? p.signalBoost : 1);
  }

  private updateDimensionGeometry(
    scale: number,
    rodWorld: number,
    ringRadius: number,
  ) {
    const key = `${scale.toFixed(6)}:${rodWorld.toFixed(6)}:${ringRadius.toFixed(6)}`;
    if (key === this.dimensionKey) return;
    this.dimensionKey = key;

    this.rodBar.geometry.dispose();
    this.rodBar.geometry = new RoundedBoxGeometry(
      rodWorld,
      0.18,
      0.15,
      3,
      0.06,
    );
    this.rodCollarA.position.x = -rodWorld / 2;
    this.rodCollarB.position.x = rodWorld / 2;

    const ticks: T.Vector3[] = [];
    for (let index = 0; index < 24; index++) {
      const angle = (index / 24) * Math.PI * 2;
      const major = index % 6 === 0;
      const inner = ringRadius - (major ? 0.18 : 0.1);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      ticks.push(
        new T.Vector3(ORIGIN_X + inner * cos, MECH_Y + inner * sin, -0.43),
        new T.Vector3(
          ORIGIN_X + ringRadius * cos,
          MECH_Y + ringRadius * sin,
          -0.43,
        ),
      );
    }
    setLinePoints(this.angleTicks, ticks, 96);

    const rulerMajor: T.Vector3[] = [];
    const rulerMinor: T.Vector3[] = [];
    const maxCm = Math.round(0.75 / 0.05);
    for (let index = 0; index <= maxCm; index++) {
      const meter = index * 0.05;
      const x = ORIGIN_X + meter * scale;
      if (x > 3.15) break;
      const major = index % 2 === 0;
      const target = major ? rulerMajor : rulerMinor;
      target.push(
        new T.Vector3(x, RULER_Y + 0.03, RULER_Z),
        new T.Vector3(x, RULER_Y + (major ? 0.12 : 0.075), RULER_Z),
      );
    }
    setLinePoints(this.rulerMajor, rulerMajor, 80);
    setLinePoints(this.rulerMinor, rulerMinor, 160);
  }

  private updateStrokeGeometry(
    scale: number,
    radiusM: number,
    rodM: number,
    ringRadius: number,
  ) {
    const key = `stroke:${scale.toFixed(6)}:${radiusM}:${rodM}:${ringRadius.toFixed(6)}`;
    if (key === this.geometryKey) return;
    this.geometryKey = key;
    const innerX = ORIGIN_X + (rodM - radiusM) * scale;
    const middleX = ORIGIN_X + rodM * scale;
    const outerX = ORIGIN_X + (rodM + radiusM) * scale;
    const topY = MECH_Y + ringRadius + 0.12;
    const segments = [
      new T.Vector3(innerX, 0.56, -0.35),
      new T.Vector3(innerX, topY, -0.35),
      new T.Vector3(outerX, 0.56, -0.35),
      new T.Vector3(outerX, topY, -0.35),
      new T.Vector3(middleX, 0.56, -0.37),
      new T.Vector3(middleX, topY, -0.37),
    ];
    setLinePoints(this.strokeGuide, segments.slice(0, 4), 8);
    setLinePoints(this.midpointGuide, segments.slice(4), 2);
    this.midpointGuide.computeLineDistances();
    this.strokeGuide.computeLineDistances();
  }

  private updateSweepArc(angleDeg: number, radius: number) {
    const divisions = Math.max(2, Math.ceil(Math.abs(angleDeg) / 3));
    const points: T.Vector3[] = [];
    for (let index = 0; index <= divisions; index++) {
      const angle = (angleDeg * index * Math.PI) / (divisions * 180);
      points.push(
        new T.Vector3(
          ORIGIN_X + radius * Math.cos(angle),
          MECH_Y + radius * Math.sin(angle),
          -0.39,
        ),
      );
    }
    setLinePoints(this.sweepArc, points, 121);
    this.sweepArc.visible = angleDeg > 0.1;
  }

  setData(res: CrankResult) {
    this.lastResult = res;
    this.buildScene();
    this.syncMaterials();
    const p = this.palette;
    const {
      crankRadiusM: radiusM,
      rodLengthM: rodM,
      crankAngleDeg,
    } = res.params;
    const scale = TRACK_SPAN / (rodM + radiusM);
    const radiusWorld = radiusM * scale;
    const rodWorld = rodM * scale;
    const ringRadius = Math.max(1.56, radiusWorld + 0.3);
    const theta = res.crankAngleRad;

    this.updateDimensionGeometry(scale, rodWorld, ringRadius);
    this.updateStrokeGeometry(scale, radiusM, rodM, ringRadius);

    const pinA = new T.Vector3(
      ORIGIN_X + radiusWorld * Math.cos(theta),
      MECH_Y + radiusWorld * Math.sin(theta),
      ROD_Z,
    );
    const pinB = new T.Vector3(ORIGIN_X + res.sliderXM * scale, MECH_Y, ROD_Z);
    const rodMid = pinA.clone().add(pinB).multiplyScalar(0.5);

    this.crankArm.rotation.z = theta;
    this.armBar.position.x = radiusWorld / 2;
    this.armBar.scale.x = radiusWorld;
    this.crankPin.position.x = radiusWorld;
    this.crankHit.position.x = radiusWorld;
    this.counterweight.position.x = -Math.min(0.32, radiusWorld * 0.24);

    this.rodGroup.position.copy(rodMid);
    this.rodGroup.rotation.z = res.rodAngleRad;

    this.sliderGroup.position.x = pinB.x;
    this.currentMarker.position.x = pinB.x;
    this.rightAngleMarker.position.x =
      ORIGIN_X + res.rightAngleSliderXM * scale;

    const arcRadius = Math.max(0.45, ringRadius - 0.17);
    this.updateSweepArc(crankAngleDeg, arcRadius);

    const movingPositive = res.sliderVelocityMps >= 0;
    const direction = new T.Vector3(movingPositive ? 1 : -1, 0, 0);
    const arrowLength = clamp(
      Math.abs(res.sliderVelocityMps) * 0.95,
      0.16,
      1.55,
    );
    const arrowStart = new T.Vector3(
      pinB.x + (movingPositive ? 0.55 : -0.55),
      MECH_Y + 0.1,
      0.56,
    );
    this.velocityArrow.setVector(
      arrowStart,
      direction,
      Math.abs(res.sliderVelocityMps) > 0.025 ? arrowLength : 0,
    );

    const offsetCm = Math.abs(res.sliderOffsetFromMidpointCm);
    const side =
      res.offsetDirection === "at-midpoint"
        ? "正好位于行程中点"
        : `在行程中点${res.offsetDirection === "left" ? "左侧" : "右侧"} ${offsetCm.toFixed(2)} cm`;
    this.labels = this.compact
      ? []
      : [
          {
            pos: new T.Vector3(pinB.x, MECH_Y + 0.78, 0.15),
            title: `滑块 x = ${(res.sliderXM * 100).toFixed(1)} cm`,
            sub: `${side} · v = ${res.sliderVelocityMps.toFixed(3)} m/s`,
            accent: p.signalCss,
            level: "primary",
          },
          {
            pos: new T.Vector3(ORIGIN_X, MECH_Y + ringRadius + 0.28, 0),
            title: `θ = ${crankAngleDeg.toFixed(0)}°`,
            sub: `r = ${(radiusM * 100).toFixed(1)} cm · L = ${(rodM * 100).toFixed(1)} cm`,
            accent: p.focusCss,
            level: "hint",
          },
          {
            pos: new T.Vector3(
              ORIGIN_X + res.rightAngleSliderXM * scale,
              0.82,
              0.5,
            ),
            title: "90° 位置",
            sub: `距中点左 ${Math.abs(res.rightAngleDeviationCm).toFixed(2)} cm`,
            accent: p.focusCss,
            level: "hint",
          },
        ];
  }

  dispose() {
    this.pointerCleanup?.();
    this.pointerCleanup = undefined;
    this.compactObserver.disconnect();
    super.dispose();
  }
}
