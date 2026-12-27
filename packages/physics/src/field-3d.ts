import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import type { StraightWireFieldResult } from "./field.ts";

const WIRE_BOTTOM = 0.32;
const WIRE_TOP = 8.18;
const WIRE_LENGTH = WIRE_TOP - WIRE_BOTTOM;
const PROBE_Y = 4.2;
const WORLD_SCALE = 1.15;
const PROBE_RADIUS = 0.19;
const PARTICLE_COUNT = 8;
const RING_SEGMENTS = 128;
const UP = new T.Vector3(0, 1, 0);
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

class DirectedArrow extends T.Group {
  readonly material: T.MeshBasicMaterial;
  private readonly shaft: T.Mesh;
  private readonly head: T.Mesh;

  constructor(material: T.MeshBasicMaterial, renderOrder = 13) {
    super();
    this.material = material;
    const shaftGeometry = new T.CylinderGeometry(1, 1, 1, 12);
    shaftGeometry.translate(0, 0.5, 0);
    const headGeometry = new T.ConeGeometry(1, 1, 18);
    headGeometry.translate(0, 0.5, 0);
    this.shaft = new T.Mesh(shaftGeometry, material);
    this.head = new T.Mesh(headGeometry, material);
    for (const part of [this.shaft, this.head]) {
      part.userData.noShadow = true;
      part.renderOrder = renderOrder;
    }
    this.add(this.shaft, this.head);
  }

  setVector(
    origin: T.Vector3,
    direction: T.Vector3,
    length: number,
    shaftRadius = 0.034,
    headRadius = 0.11,
    headLength = 0.28,
  ) {
    if (length < 0.04 || direction.lengthSq() < 1e-12) {
      this.visible = false;
      return;
    }
    const unit = direction.clone().normalize();
    const actualHead = Math.min(headLength, length * 0.48);
    const shaftLength = Math.max(0.025, length - actualHead);
    this.visible = true;
    this.position.copy(origin);
    this.quaternion.setFromUnitVectors(UP, unit);
    this.shaft.scale.set(shaftRadius, shaftLength, shaftRadius);
    this.head.position.set(0, shaftLength, 0);
    this.head.scale.set(headRadius, actualHead, headRadius);
  }
}

function circleGeometry(radius = 1) {
  const points: T.Vector3[] = [];
  for (let i = 0; i < RING_SEGMENTS; i++) {
    const angle = (i / RING_SEGMENTS) * Math.PI * 2;
    points.push(
      new T.Vector3(Math.cos(angle) * radius, 0, -Math.sin(angle) * radius),
    );
  }
  return new T.BufferGeometry().setFromPoints(points);
}

/**
 * 长直导线磁场 3D 舞台。
 * 竖直铜导线沿 y 轴，磁感线位于水平面；测点、径向虚线、切向磁场箭头、
 * 环绕方向箭头和电流粒子都由 evaluateStraightWireField 的同一结果驱动。
 */
export class StraightWireField3DStage extends Edu3DStage {
  private built = false;
  private readonly hostElement: HTMLElement;
  private readonly compactObserver: ResizeObserver;

  readonly fieldDirection = new T.Vector3(0, 0, -1);
  readonly probePosition = new T.Vector3(0, PROBE_Y, 0);
  readonly fieldArrow: DirectedArrow;
  readonly currentArrow: DirectedArrow;
  private readonly guideRings: T.LineLoop[] = [];
  private readonly ringArrows: DirectedArrow[] = [];

  private copperMat!: T.MeshPhysicalMaterial;
  private darkMetalMat!: T.MeshPhysicalMaterial;
  private ceramicMat!: T.MeshPhysicalMaterial;
  private probeMat!: T.MeshPhysicalMaterial;
  private probeShellMat!: T.MeshBasicMaterial;
  private fieldRingMat!: T.LineBasicMaterial;
  private scaleFaceMat!: T.MeshBasicMaterial;
  private guideRingMat!: T.LineBasicMaterial;
  private guideRingFaintMat!: T.LineBasicMaterial;
  private radialMat!: T.LineDashedMaterial;
  private particleMat!: T.MeshBasicMaterial;

  private activeRing!: T.LineLoop;
  private radialLine!: T.Line;
  private probeGroup!: T.Group;
  private particles!: T.InstancedMesh;
  private readonly particleDummy = new T.Object3D();

  constructor(container: HTMLElement, theme: Edu3DTheme = "dark") {
    super(container, {
      theme,
      cameraPos: [5.8, 11.8, 10.0],
      target: [0, 3.95, 0],
      fov: 38,
      gridSize: 20,
      floorRadius: 11,
      hint: "拖拽旋转 · 滚轮缩放 · 拖动时间观察电流与磁感线",
      views: [
        { label: "正视", pos: [0, 3.95, 14.3], target: [0, 3.95, 0] },
        { label: "俯视", pos: [0, 20.3, 0.02], target: [0, PROBE_Y, 0] },
      ],
    });
    this.hostElement = container;
    this.controls.minPolarAngle = 0.001;
    this.controls.maxPolarAngle = Math.PI / 2;

    const boost = this.theme === "dark" ? this.palette.signalBoost : 1;
    const signal = new T.Color(this.palette.signal).multiplyScalar(boost);
    const focus = new T.Color(this.palette.focus).multiplyScalar(
      this.theme === "dark" ? 1.08 : 1,
    );
    this.fieldArrow = new DirectedArrow(
      new T.MeshBasicMaterial({
        color: signal,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        userData: { signal: true },
      }),
      15,
    );
    this.currentArrow = new DirectedArrow(
      new T.MeshBasicMaterial({
        color: focus,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
      14,
    );
    for (let i = 0; i < 3; i++) {
      this.ringArrows.push(
        new DirectedArrow(
          new T.MeshBasicMaterial({
            color: signal,
            transparent: true,
            opacity: 0.86,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
            userData: { signal: true },
          }),
          12,
        ),
      );
    }
    this.world.add(this.fieldArrow, this.currentArrow, ...this.ringArrows);
    this.syncViewport();
    this.compactObserver = new ResizeObserver(() => this.syncViewport());
    this.compactObserver.observe(container);
  }

  private syncViewport() {
    if (!this.camera) return;
    const aspect =
      this.hostElement.clientWidth / Math.max(this.hostElement.clientHeight, 1);
    const fov = Math.max(
      38,
      Math.min(72, T.MathUtils.radToDeg(2 * Math.atan(0.407 / aspect))),
    );
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.invalidate();
  }

  private buildScene() {
    if (this.built) return;
    this.built = true;
    const p = this.palette;
    const boost = this.theme === "dark" ? p.signalBoost : 1;

    this.copperMat = new T.MeshPhysicalMaterial({
      color: p.focus,
      roughness: 0.22,
      metalness: 0.88,
      clearcoat: 0.22,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.86,
    });
    this.darkMetalMat = new T.MeshPhysicalMaterial({
      color: p.floor,
      roughness: 0.4,
      metalness: 0.62,
      clearcoat: 0.1,
      clearcoatRoughness: 0.48,
      envMapIntensity: 0.54,
    });
    this.ceramicMat = new T.MeshPhysicalMaterial({
      color: p.object,
      roughness: 0.34,
      metalness: 0.08,
      clearcoat: 0.42,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.46,
    });
    this.probeMat = new T.MeshPhysicalMaterial({
      color: p.signal,
      emissive: p.signal,
      emissiveIntensity: 0.42,
      roughness: 0.2,
      metalness: 0.34,
      clearcoat: 0.34,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.78,
      userData: { signal: true },
    });
    this.probeShellMat = new T.MeshBasicMaterial({
      color: new T.Color(p.signal).multiplyScalar(boost),
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      toneMapped: false,
      userData: { signal: true },
    });
    this.fieldRingMat = new T.LineBasicMaterial({
      color: new T.Color(p.signal).multiplyScalar(boost),
      transparent: true,
      opacity: 0.96,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      userData: { signal: true },
    });
    this.guideRingMat = new T.LineBasicMaterial({
      color: p.signal,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.guideRingFaintMat = new T.LineBasicMaterial({
      color: p.object,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.radialMat = new T.LineDashedMaterial({
      color: p.object,
      transparent: true,
      opacity: 0.68,
      dashSize: 0.15,
      gapSize: 0.11,
      depthWrite: false,
    });
    this.particleMat = new T.MeshBasicMaterial({
      color: new T.Color(p.focus).multiplyScalar(
        this.theme === "dark" ? 1.18 : 1,
      ),
      toneMapped: false,
    });

    this.buildConductor();
    this.buildGuideRings();
    this.buildActiveRing();
    this.buildRadialLine();
    this.buildProbe();
    this.buildParticles();
  }

  private buildConductor() {
    const base = new T.Mesh(
      new T.CylinderGeometry(0.64, 0.74, 0.22, 40),
      this.darkMetalMat,
    );
    base.position.y = 0.11;
    base.castShadow = true;
    base.receiveShadow = true;
    this.world.add(base);

    const collar = new T.Mesh(
      new T.CylinderGeometry(0.24, 0.3, 0.28, 32),
      this.ceramicMat,
    );
    collar.position.y = 0.36;
    this.world.add(collar);

    const wire = new T.Mesh(
      new T.CylinderGeometry(0.085, 0.085, WIRE_LENGTH, 28),
      this.copperMat,
    );
    wire.position.y = (WIRE_BOTTOM + WIRE_TOP) / 2;
    wire.castShadow = true;
    this.world.add(wire);

    const topCap = new T.Mesh(
      new T.CylinderGeometry(0.15, 0.19, 0.18, 28),
      this.ceramicMat,
    );
    topCap.position.y = WIRE_TOP - 0.08;
    this.world.add(topCap);

    const bottomMark = new T.Mesh(
      new T.TorusGeometry(0.096, 0.017, 10, 36),
      this.darkMetalMat,
    );
    bottomMark.rotation.x = Math.PI / 2;
    bottomMark.position.y = WIRE_BOTTOM + 0.26;
    this.world.add(bottomMark);

    for (const y of [2.05, 6.35]) {
      const band = new T.Mesh(
        new T.TorusGeometry(0.096, 0.018, 10, 36),
        this.darkMetalMat,
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      this.world.add(band);
    }
  }

  private addGuideRing(radius: number, y: number, faint = false) {
    const ring = new T.LineLoop(
      circleGeometry(radius),
      faint ? this.guideRingFaintMat : this.guideRingMat,
    );
    ring.position.y = y;
    ring.userData.noShadow = true;
    ring.renderOrder = 4;
    this.guideRings.push(ring);
    this.world.add(ring);
  }

  private buildGuideRings() {
    // A graduated reference plane is independent of the field strength.
    // Its radius matches the probe scale, with one graduation every five degrees.
    const outer = WORLD_SCALE * 4 + 0.32;
    const face = new T.Mesh(
      new T.RingGeometry(0.1, outer, RING_SEGMENTS),
      new T.MeshBasicMaterial({
        color: this.palette.signal,
        transparent: true,
        opacity: 0.055,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    this.scaleFaceMat = face.material;
    face.rotation.x = -Math.PI / 2;
    face.position.y = PROBE_Y - 0.025;
    face.userData.noShadow = true;
    const ticks: T.Vector3[] = [];
    for (let i = 0; i < 72; i++) {
      const angle = (i * Math.PI) / 36;
      const direction = new T.Vector3(Math.cos(angle), 0, -Math.sin(angle));
      const length = i % 18 === 0 ? 0.32 : i % 6 === 0 ? 0.22 : 0.11;
      ticks.push(
        direction.clone().multiplyScalar(outer - length),
        direction.multiplyScalar(outer),
      );
    }
    const rim = new T.LineLoop(circleGeometry(outer), this.guideRingFaintMat);
    const scale = new T.LineSegments(
      new T.BufferGeometry().setFromPoints(ticks),
      this.guideRingFaintMat,
    );
    rim.position.y = scale.position.y = PROBE_Y;
    scale.userData.noShadow = rim.userData.noShadow = true;
    this.world.add(face, rim, scale);

    for (const metres of [1, 2, 3, 4])
      this.addGuideRing(metres * WORLD_SCALE, PROBE_Y);
    this.addGuideRing(1.65, 2.45, true);
    this.addGuideRing(1.65, 5.95, true);
  }

  private buildActiveRing() {
    this.activeRing = new T.LineLoop(circleGeometry(1), this.fieldRingMat);
    this.activeRing.position.y = PROBE_Y;
    this.activeRing.userData.noShadow = true;
    this.activeRing.renderOrder = 10;
    this.world.add(this.activeRing);
  }

  private buildRadialLine() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.BufferAttribute(
        new Float32Array([0, PROBE_Y, 0, 0, PROBE_Y, 0]),
        3,
      ),
    );
    geometry.setAttribute(
      "lineDistance",
      new T.BufferAttribute(new Float32Array([0, 0]), 1),
    );
    this.radialLine = new T.Line(geometry, this.radialMat);
    this.radialLine.userData.noShadow = true;
    this.radialLine.frustumCulled = false;
    this.radialLine.renderOrder = 8;
    this.world.add(this.radialLine);
  }

  private buildProbe() {
    this.probeGroup = new T.Group();
    const core = new T.Mesh(
      new T.SphereGeometry(PROBE_RADIUS, 30, 22),
      this.probeMat,
    );
    const halo = new T.Mesh(
      new T.SphereGeometry(PROBE_RADIUS * 1.62, 24, 18),
      this.probeShellMat,
    );
    halo.userData.noShadow = true;
    const ring = new T.Mesh(
      new T.TorusGeometry(PROBE_RADIUS * 1.72, 0.022, 12, 48),
      this.probeMat,
    );
    ring.rotation.x = Math.PI / 2;
    const pointer = new T.Mesh(
      new T.CylinderGeometry(0.028, 0.045, 0.22, 16),
      this.ceramicMat,
    );
    pointer.position.y = -PROBE_RADIUS * 1.4;
    this.probeGroup.add(core, halo, ring, pointer);
    this.world.add(this.probeGroup);
  }

  private buildParticles() {
    this.particles = new T.InstancedMesh(
      new T.SphereGeometry(0.145, 18, 12),
      this.particleMat,
      PARTICLE_COUNT,
    );
    this.particles.userData.noShadow = true;
    this.particles.frustumCulled = false;
    this.particles.renderOrder = 11;
    this.world.add(this.particles);
  }

  private syncMaterials() {
    const p = this.palette;
    const boost = this.theme === "dark" ? p.signalBoost : 1;
    this.copperMat.color.set(p.focus);
    this.darkMetalMat.color.set(p.floor);
    this.ceramicMat.color.set(p.object);
    this.probeMat.color.set(p.signal);
    this.probeMat.emissive.set(p.signal);
    this.probeShellMat.color.set(p.signal).multiplyScalar(boost);
    this.fieldRingMat.color.set(p.signal).multiplyScalar(boost);
    this.guideRingMat.color.set(p.signal);
    this.scaleFaceMat.color.set(p.signal);
    this.guideRingFaintMat.color.set(p.object);
    this.radialMat.color.set(p.object);
    this.particleMat.color
      .set(p.focus)
      .multiplyScalar(this.theme === "dark" ? 1.18 : 1);
    this.fieldArrow.material.color.set(p.signal).multiplyScalar(boost);
    this.currentArrow.material.color
      .set(p.focus)
      .multiplyScalar(this.theme === "dark" ? 1.08 : 1);
    for (const arrow of this.ringArrows) {
      arrow.material.color.set(p.signal).multiplyScalar(boost);
    }
  }

  private updateRadialLine(probe: T.Vector3) {
    const geometry = this.radialLine.geometry;
    const position = geometry.getAttribute("position");
    position.setXYZ(0, 0, PROBE_Y, 0);
    position.setXYZ(1, probe.x, PROBE_Y, probe.z);
    position.needsUpdate = true;
    const distance = geometry.getAttribute("lineDistance");
    distance.setX(0, 0);
    distance.setX(1, Math.hypot(probe.x, probe.z));
    distance.needsUpdate = true;
    geometry.computeBoundingSphere();
  }

  private updateParticles(res: StraightWireFieldResult) {
    if (res.params.currentA <= 0) {
      this.particles.visible = false;
      return;
    }
    this.particles.visible = true;
    const usable = WIRE_LENGTH - 0.85;
    const phase = (res.params.timeS * 0.31 * res.currentSign + 4) % 1;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const raw = (i / PARTICLE_COUNT + phase + 1) % 1;
      const y = WIRE_BOTTOM + 0.42 + raw * usable;
      this.particleDummy.position.set(0, y, 0);
      this.particleDummy.updateMatrix();
      this.particles.setMatrixAt(i, this.particleDummy.matrix);
    }
    this.particles.instanceMatrix.needsUpdate = true;
  }

  setData(res: StraightWireFieldResult) {
    this.buildScene();
    this.syncMaterials();

    const radius = res.params.distanceM * WORLD_SCALE;
    const probe = new T.Vector3(
      res.probeX * WORLD_SCALE,
      PROBE_Y,
      res.probeZ * WORLD_SCALE,
    );
    this.probePosition.copy(probe);
    this.probeGroup.position.copy(probe);
    this.activeRing.scale.set(radius, 1, radius);
    this.activeRing.visible = res.params.currentA > 0;
    for (const ring of this.guideRings) ring.visible = this.activeRing.visible;
    this.updateRadialLine(probe);
    this.updateParticles(res);

    const hasCurrent = res.params.currentA > 0;
    const fieldLength = Math.hypot(res.fieldX, res.fieldZ);
    if (fieldLength > 1e-15) {
      this.fieldDirection.set(
        res.fieldX / fieldLength,
        0,
        res.fieldZ / fieldLength,
      );
    } else {
      this.fieldDirection.set(0, 0, 0);
    }
    this.probeMat.emissiveIntensity = hasCurrent ? 0.42 : 0.08;
    this.probeShellMat.opacity = hasCurrent ? 0.16 : 0.06;

    if (hasCurrent) {
      const arrowLength = clamp(0.62 + res.magnitudeUT * 0.48, 0.62, 2.1);
      const arrowOrigin = probe
        .clone()
        .addScaledVector(this.fieldDirection, PROBE_RADIUS + 0.09);
      this.fieldArrow.setVector(
        arrowOrigin,
        this.fieldDirection,
        arrowLength,
        0.034,
        0.115,
        0.29,
      );

      const angleRad = (res.params.angleDeg * Math.PI) / 180;
      for (let i = 0; i < this.ringArrows.length; i++) {
        const angle = angleRad + ((i + 1) * Math.PI) / 2;
        const point = new T.Vector3(
          radius * Math.cos(angle),
          PROBE_Y,
          -radius * Math.sin(angle),
        );
        const tangent = new T.Vector3(
          res.currentSign * -Math.sin(angle),
          0,
          res.currentSign * -Math.cos(angle),
        );
        this.ringArrows[i].setVector(
          point.clone().addScaledVector(tangent, 0.07),
          tangent,
          0.43,
          0.022,
          0.085,
          0.23,
        );
      }
    } else {
      this.fieldArrow.visible = false;
      for (const arrow of this.ringArrows) arrow.visible = false;
    }

    if (hasCurrent) {
      const sign = res.currentSign;
      const origin = new T.Vector3(0.7, sign > 0 ? 5.15 : 6.4, -0.3);
      this.currentArrow.setVector(
        origin,
        new T.Vector3(0, sign, 0),
        1.25,
        0.032,
        0.105,
        0.27,
      );
    } else {
      this.currentArrow.visible = false;
    }
  }

  dispose() {
    this.compactObserver.disconnect();
    super.dispose();
  }
}
