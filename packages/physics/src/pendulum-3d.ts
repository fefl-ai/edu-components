import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import type { PendulumResult } from "./pendulum.ts";

const PIVOT_Y = 4.18;
const WORLD_SCALE = 1.35;
const BOB_RADIUS = 0.34;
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
    this.shaft.userData.noShadow = true;
    this.head.userData.noShadow = true;
    this.shaft.renderOrder = 12;
    this.head.renderOrder = 12;
    this.add(this.shaft, this.head);
  }

  setVector(origin: T.Vector3, direction: T.Vector3, length: number) {
    if (length < 0.055 || direction.lengthSq() < 1e-10) {
      this.visible = false;
      return;
    }
    const unit = direction.clone().normalize();
    const headLength = Math.min(0.25, length * 0.42);
    const shaftLength = Math.max(0.02, length - headLength);
    this.visible = true;
    this.position.copy(origin);
    this.quaternion.setFromUnitVectors(UP, unit);
    this.shaft.scale.set(0.024, shaftLength, 0.024);
    this.head.position.set(0, shaftLength, 0);
    this.head.scale.set(0.078, headLength, 0.078);
  }
}

/**
 * 单摆 3D 实验舞台。
 * 悬架、摆线与黄铜摆球为同一刚体旋转链；刻度弧、振幅界线、
 * 角位移弧与速度箭头均由 evaluatePendulum 的非线性状态驱动。
 */
export class Pendulum3DStage extends Edu3DStage {
  private built = false;
  private lastResult?: PendulumResult;
  private compact = false;
  private readonly hostElement: HTMLElement;
  private readonly compactObserver: ResizeObserver;
  private readonly swing = new T.Group();
  private readonly pivotPosition = new T.Vector3(0, PIVOT_Y, 0);
  private readonly velocityArrow: VelocityArrow;

  private frameMat!: T.MeshPhysicalMaterial;
  private darkMetalMat!: T.MeshPhysicalMaterial;
  private brassMat!: T.MeshPhysicalMaterial;
  private cableMat!: T.MeshPhysicalMaterial;
  private bobMat!: T.MeshPhysicalMaterial;
  private bandMat!: T.MeshPhysicalMaterial;
  private baseMat!: T.MeshPhysicalMaterial;
  private scaleMat!: T.LineBasicMaterial;
  private majorScaleMat!: T.LineBasicMaterial;
  private guideMat!: T.LineDashedMaterial;
  private sweepMat!: T.LineBasicMaterial;
  private velocityMat!: T.MeshBasicMaterial;

  private rod!: T.Mesh;
  private bob!: T.Group;
  private scaleArc!: T.Line;
  private majorTicks!: T.LineSegments;
  private minorTicks!: T.LineSegments;
  private amplitudeGuide!: T.LineSegments;
  private equilibriumGuide!: T.Line;
  private sweepArc!: T.Line;
  private geometryKey = "";

  constructor(container: HTMLElement, theme: Edu3DTheme = "dark") {
    super(container, {
      theme,
      cameraPos: [4.15, 3.55, 9.1],
      target: [-0.15, 2.39, 0],
      fov: 34,
      gridSize: 18,
      floorRadius: 9,
      hint: "拖拽旋转 · 滚轮缩放 · 拖动时间观察单摆",
      views: [
        { label: "正视", pos: [0.25, 2.75, 11.2], target: [-0.15, 2.38, 0] },
        { label: "俯视", pos: [0.2, 10.4, 4.2], target: [-0.15, 1.75, 0] },
      ],
    });
    this.hostElement = container;
    this.compact = container.clientWidth <= 540;
    this.syncViewport();
    this.compactObserver = new ResizeObserver(() => this.syncViewport());
    this.compactObserver.observe(container);
    this.velocityArrow = new VelocityArrow(
      new T.MeshBasicMaterial({
        color: this.palette.signal,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        userData: { signal: true },
      }),
    );
    this.world.add(this.velocityArrow);
  }

  private syncViewport() {
    if (!this.camera) return;
    const compact = this.hostElement.clientWidth <= 540;
    if (this.compact !== compact && this.lastResult) {
      this.compact = compact;
      this.setData(this.lastResult);
    }
    this.compact = compact;
    const fov = this.compact ? 32 : 34;
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
      this.invalidate();
    }
  }

  private buildScene() {
    if (this.built) return;
    this.built = true;
    const p = this.palette;

    this.frameMat = new T.MeshPhysicalMaterial({
      color: p.structure,
      roughness: 0.32,
      metalness: 0.74,
      clearcoat: 0.22,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.68,
    });
    this.darkMetalMat = new T.MeshPhysicalMaterial({
      color: p.floor,
      roughness: 0.39,
      metalness: 0.62,
      clearcoat: 0.1,
      clearcoatRoughness: 0.45,
      envMapIntensity: 0.55,
    });
    this.brassMat = new T.MeshPhysicalMaterial({
      color: p.focus,
      roughness: 0.24,
      metalness: 0.84,
      clearcoat: 0.24,
      clearcoatRoughness: 0.26,
      envMapIntensity: 0.9,
    });
    this.cableMat = new T.MeshPhysicalMaterial({
      color: p.object,
      roughness: 0.34,
      metalness: 0.42,
      clearcoat: 0.1,
      envMapIntensity: 0.56,
    });
    this.bobMat = new T.MeshPhysicalMaterial({
      color: p.focus,
      roughness: 0.2,
      metalness: 0.88,
      clearcoat: 0.36,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.05,
    });
    this.bandMat = new T.MeshPhysicalMaterial({
      color: p.signal,
      roughness: 0.3,
      metalness: 0.58,
      clearcoat: 0.18,
      envMapIntensity: 0.82,
    });
    this.baseMat = new T.MeshPhysicalMaterial({
      color: p.floor,
      roughness: 0.51,
      metalness: 0.28,
      clearcoat: 0.12,
      clearcoatRoughness: 0.52,
      envMapIntensity: 0.48,
    });
    this.scaleMat = new T.LineBasicMaterial({
      color: p.object,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    this.majorScaleMat = new T.LineBasicMaterial({
      color: p.object,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    });
    this.guideMat = new T.LineDashedMaterial({
      color: p.object,
      transparent: true,
      opacity: 0.46,
      dashSize: 0.1,
      gapSize: 0.075,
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
    this.velocityMat = this.velocityArrow.children[0]
      ? ((this.velocityArrow.children[0] as T.Mesh)
          .material as T.MeshBasicMaterial)
      : new T.MeshBasicMaterial();

    this.buildStand();
    this.buildPivot();
    this.buildSwing();
    this.buildScale();
    this.velocityArrow.children.forEach((part) => {
      part.userData.noShadow = true;
      part.renderOrder = 12;
    });
  }

  private buildStand() {
    const base = new T.Mesh(
      new RoundedBoxGeometry(3.05, 0.2, 1.42, 4, 0.09),
      this.baseMat,
    );
    base.position.set(-1.35, 0.115, 0);
    base.receiveShadow = true;
    base.castShadow = true;
    this.world.add(base);

    const baseInset = new T.Mesh(
      new RoundedBoxGeometry(2.66, 0.055, 1.13, 3, 0.025),
      this.frameMat,
    );
    baseInset.position.set(-1.35, 0.235, 0);
    this.world.add(baseInset);

    const column = new T.Mesh(
      new RoundedBoxGeometry(0.27, 4.16, 0.34, 4, 0.055),
      this.frameMat,
    );
    column.position.set(-2.66, 2.31, 0);
    this.world.add(column);

    const topArm = new T.Mesh(
      new RoundedBoxGeometry(3.18, 0.29, 0.36, 4, 0.065),
      this.frameMat,
    );
    topArm.position.set(-1.2, 4.37, 0);
    this.world.add(topArm);

    const footBrace = new T.Mesh(
      new RoundedBoxGeometry(0.23, 1.34, 0.25, 3, 0.05),
      this.darkMetalMat,
    );
    footBrace.position.set(-2.15, 0.705, 0);
    footBrace.rotation.z = Math.PI / 4;
    this.world.add(footBrace);

    const collar = new T.Mesh(
      new T.CylinderGeometry(0.23, 0.23, 0.2, 28),
      this.darkMetalMat,
    );
    collar.position.set(-2.66, 4.25, 0);
    this.world.add(collar);

    // 黄铜标尺安装在后柱正面，微小刻线增加近景可读性。
    const rule = new T.Mesh(
      new RoundedBoxGeometry(0.14, 3.45, 0.035, 2, 0.016),
      this.brassMat,
    );
    rule.position.set(-2.66, 2.42, 0.19);
    this.world.add(rule);
    const tickPoints: T.Vector3[] = [];
    for (let i = 0; i <= 34; i++) {
      const y = 0.71 + i * 0.1;
      const major = i % 5 === 0;
      tickPoints.push(
        new T.Vector3(-2.66 - 0.07, y, 0.214),
        new T.Vector3(-2.66 + (major ? 0.07 : 0.025), y, 0.214),
      );
    }
    const ruleTicks = new T.LineSegments(
      new T.BufferGeometry().setFromPoints(tickPoints),
      this.majorScaleMat,
    );
    ruleTicks.userData.noShadow = true;
    this.world.add(ruleTicks);
  }

  private buildPivot() {
    const housing = new T.Mesh(
      new T.CylinderGeometry(0.145, 0.145, 0.22, 24),
      this.darkMetalMat,
    );
    housing.position.set(0, 4.24, 0);
    this.world.add(housing);

    const ring = new T.Mesh(
      new T.TorusGeometry(0.125, 0.032, 16, 36),
      this.brassMat,
    );
    ring.position.set(0, PIVOT_Y, 0);
    this.world.add(ring);

    const axle = new T.Mesh(
      new T.CylinderGeometry(0.045, 0.045, 0.42, 18),
      this.brassMat,
    );
    axle.rotation.x = Math.PI / 2;
    axle.position.set(0, PIVOT_Y, 0);
    this.world.add(axle);

    const bearing = new T.Mesh(
      new T.SphereGeometry(0.085, 24, 16),
      this.bobMat,
    );
    bearing.position.set(0, PIVOT_Y, 0);
    this.world.add(bearing);
  }

  private buildSwing() {
    this.swing.position.copy(this.pivotPosition);
    this.rod = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 14), this.cableMat);
    this.rod.castShadow = true;
    this.swing.add(this.rod);

    this.bob = new T.Group();
    const sphere = new T.Mesh(
      new T.SphereGeometry(BOB_RADIUS, 56, 36),
      this.bobMat,
    );
    const equator = new T.Mesh(
      new T.TorusGeometry(BOB_RADIUS * 0.992, 0.022, 14, 64),
      this.bandMat,
    );
    equator.rotation.x = Math.PI / 2;
    equator.position.y = -0.005;
    const socket = new T.Mesh(
      new T.CylinderGeometry(0.078, 0.115, 0.105, 24),
      this.darkMetalMat,
    );
    socket.position.y = BOB_RADIUS + 0.018;
    const frontInset = new T.Mesh(
      new T.CylinderGeometry(0.078, 0.078, 0.025, 32),
      this.darkMetalMat,
    );
    frontInset.rotation.x = Math.PI / 2;
    frontInset.position.set(0, -0.005, BOB_RADIUS + 0.004);
    const insetPin = new T.Mesh(
      new T.SphereGeometry(0.025, 16, 12),
      this.brassMat,
    );
    insetPin.position.set(0, -0.005, BOB_RADIUS + 0.024);
    this.bob.add(sphere, equator, socket, frontInset, insetPin);
    this.swing.add(this.bob);
    this.world.add(this.swing);
  }

  private buildScale() {
    this.scaleArc = new T.Line(new T.BufferGeometry(), this.scaleMat);
    const sweepGeometry = new T.BufferGeometry();
    sweepGeometry.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(24 * 3), 3),
    );
    this.sweepArc = new T.Line(sweepGeometry, this.sweepMat);
    this.sweepArc.frustumCulled = false;
    this.majorTicks = new T.LineSegments(
      new T.BufferGeometry(),
      this.majorScaleMat,
    );
    this.minorTicks = new T.LineSegments(new T.BufferGeometry(), this.scaleMat);
    this.amplitudeGuide = new T.LineSegments(
      new T.BufferGeometry(),
      this.guideMat.clone(),
    );
    this.equilibriumGuide = new T.Line(new T.BufferGeometry(), this.guideMat);
    for (const object of [
      this.scaleArc,
      this.sweepArc,
      this.majorTicks,
      this.minorTicks,
      this.amplitudeGuide,
      this.equilibriumGuide,
    ]) {
      object.userData.noShadow = true;
      object.renderOrder = 6;
      this.world.add(object);
    }
  }

  private rebuildAngularGeometry(lengthM: number, amplitudeDeg: number) {
    const key = `${lengthM.toFixed(5)}:${amplitudeDeg.toFixed(5)}`;
    if (key === this.geometryKey) return;
    this.geometryKey = key;
    const radius = lengthM * WORLD_SCALE + 0.34;
    const z = -0.31;
    const point = (degrees: number, r: number) => {
      const rad = (degrees * Math.PI) / 180;
      return new T.Vector3(r * Math.sin(rad), PIVOT_Y - r * Math.cos(rad), z);
    };

    const arc: T.Vector3[] = [];
    for (let degrees = -48; degrees <= 48; degrees += 2) {
      arc.push(point(degrees, radius));
    }
    this.scaleArc.geometry.dispose();
    this.scaleArc.geometry = new T.BufferGeometry().setFromPoints(arc);

    const major: T.Vector3[] = [];
    const minor: T.Vector3[] = [];
    for (let degrees = -45; degrees <= 45; degrees += 5) {
      const majorTick = degrees % 15 === 0;
      const target = majorTick ? major : minor;
      target.push(
        point(degrees, radius - (majorTick ? 0.17 : 0.09)),
        point(degrees, radius),
      );
    }
    this.majorTicks.geometry.dispose();
    this.majorTicks.geometry = new T.BufferGeometry().setFromPoints(major);
    this.minorTicks.geometry.dispose();
    this.minorTicks.geometry = new T.BufferGeometry().setFromPoints(minor);

    const guide = [
      point(-amplitudeDeg, 0.28),
      point(-amplitudeDeg, radius),
      point(amplitudeDeg, 0.28),
      point(amplitudeDeg, radius),
    ];
    this.amplitudeGuide.geometry.dispose();
    this.amplitudeGuide.geometry = new T.BufferGeometry().setFromPoints(guide);
    this.amplitudeGuide.computeLineDistances();

    this.equilibriumGuide.geometry.dispose();
    this.equilibriumGuide.geometry = new T.BufferGeometry().setFromPoints([
      point(0, 0.34),
      point(0, radius - 0.12),
    ]);
    this.equilibriumGuide.computeLineDistances();
  }

  private syncMaterials() {
    const p = this.palette;
    this.frameMat.color.set(p.structure);
    this.darkMetalMat.color.set(p.floor);
    this.brassMat.color.set(p.focus);
    this.cableMat.color.set(p.object);
    this.bobMat.color.set(p.focus);
    this.bandMat.color.set(p.signal);
    this.baseMat.color.set(p.floor);
    this.scaleMat.color.set(p.object);
    this.majorScaleMat.color.set(p.object);
    this.guideMat.color.set(p.object);
    (this.amplitudeGuide.material as T.LineDashedMaterial).color.set(p.focus);
    this.sweepMat.color
      .set(p.signal)
      .multiplyScalar(this.theme === "dark" ? p.signalBoost : 1);
    this.velocityMat.color
      .set(p.signal)
      .multiplyScalar(this.theme === "dark" ? p.signalBoost : 1);
  }

  private updateSweep(displacementDeg: number, radius: number) {
    const geometry = this.sweepArc.geometry;
    const points = geometry.getAttribute("position");
    const divisions = Math.max(2, Math.ceil(Math.abs(displacementDeg) / 2));
    for (let i = 0; i <= divisions; i++) {
      const angle = (displacementDeg * i * Math.PI) / (divisions * 180);
      points.setXYZ(
        i,
        radius * Math.sin(angle),
        PIVOT_Y - radius * Math.cos(angle),
        -0.285,
      );
    }
    points.needsUpdate = true;
    geometry.setDrawRange(0, divisions + 1);
    this.sweepArc.visible = Math.abs(displacementDeg) > 0.15;
  }

  setData(res: PendulumResult) {
    this.lastResult = res;
    this.buildScene();
    this.syncMaterials();
    const p = this.palette;
    const { lengthM, amplitudeDeg, massKg } = res.params;
    const worldLength = lengthM * WORLD_SCALE;
    const theta = res.displacementRad;

    this.rebuildAngularGeometry(lengthM, amplitudeDeg);
    this.swing.rotation.z = theta;
    this.rod.position.set(0, -worldLength / 2, 0);
    this.rod.scale.set(0.019, worldLength, 0.019);
    this.bob.position.set(0, -worldLength, 0);
    this.bob.scale.setScalar(Math.min(1, worldLength * 0.64));

    const radius = worldLength + 0.34;
    this.updateSweep(res.displacementDeg, radius - 0.16);

    const bob = new T.Vector3(
      worldLength * Math.sin(theta),
      PIVOT_Y - worldLength * Math.cos(theta),
      0,
    );
    const motionSign = res.angularVelocityRadS >= 0 ? 1 : -1;
    const tangent = new T.Vector3(
      motionSign * Math.cos(theta),
      motionSign * Math.sin(theta),
      0,
    );
    const arrowLength = clamp(res.speedMps * 0.29, 0.12, 1.28);
    const arrowOrigin = bob
      .clone()
      .addScaledVector(tangent, BOB_RADIUS * this.bob.scale.x + 0.08);
    this.velocityArrow.setVector(
      arrowOrigin,
      tangent,
      res.speedMps > 0.04 ? arrowLength : 0,
    );

    this.labels = [
      {
        pos: new T.Vector3(0, PIVOT_Y + 0.58, 0),
        title: `摆长 L = ${lengthM.toFixed(2)} m`,
        sub: `摆球 ${massKg.toFixed(1)} kg · 悬点到球心`,
        accent: p.focusCss,
        level: "hint",
      },
    ];
    if (this.compact) {
      // 窄屏以 DOM 读数卡为主，避免浮层标签遮住摆球和量角弧。
      this.labels = [];
    }
  }

  dispose() {
    this.compactObserver.disconnect();
    super.dispose();
  }
}
