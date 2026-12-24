import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import type { ForcesResult } from "./forces.ts";

const RAMP_LENGTH = 5.2;
const RAMP_DEPTH = 2.1;
const SLAB_THICKNESS = 0.12;
const BLOCK_WIDTH = 1.08;
const BLOCK_HEIGHT = 0.56;
const BLOCK_DEPTH = 0.92;
const BLOCK_SLOPE_OFFSET = -0.36;
const BLOCK_CONTACT_LIFT = 0.012;
const UP = new T.Vector3(0, 1, 0);

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

class VectorArrow extends T.Group {
  readonly material: T.MeshBasicMaterial;
  private readonly shaft: T.Mesh;
  private readonly head: T.Mesh;

  constructor(material: T.MeshBasicMaterial, renderOrder = 10) {
    super();
    this.material = material;

    const shaftGeometry = new T.CylinderGeometry(1, 1, 1, 12);
    shaftGeometry.translate(0, 0.5, 0);
    const headGeometry = new T.ConeGeometry(1, 1, 18);
    headGeometry.translate(0, 0.5, 0);

    this.shaft = new T.Mesh(shaftGeometry, material);
    this.head = new T.Mesh(headGeometry, material);
    for (const mesh of [this.shaft, this.head]) {
      mesh.userData.noShadow = true;
      mesh.renderOrder = renderOrder;
    }
    this.add(this.shaft, this.head);
  }

  setVector(
    origin: T.Vector3,
    direction: T.Vector3,
    length: number,
    shaftRadius: number,
    headRadius: number,
    headLength: number,
  ) {
    if (!Number.isFinite(length) || length < 0.025 || direction.lengthSq() < 1e-10) {
      this.visible = false;
      return;
    }
    const unit = direction.clone().normalize();
    const actualHead = Math.min(headLength, length * 0.56);
    const shaftLength = Math.max(0.001, length - actualHead);
    this.visible = true;
    this.position.copy(origin);
    this.quaternion.setFromUnitVectors(UP, unit);
    this.shaft.scale.set(shaftRadius, shaftLength, shaftRadius);
    this.head.position.set(0, shaftLength, 0);
    this.head.scale.set(headRadius, actualHead, headRadius);
  }
}

/**
 * 斜面摩擦 3D 舞台：
 * - 实体楔形斜面、带刻线的坡面板、接触垫块与转轴，几何随倾角即时更新；
 * - 重力、支持力、摩擦力和正交分力箭头共用同一力比例，随参数同步；
 * - 斜面上的三轴标示沿面/法向/横向坐标，不遮挡主体观察。
 */
export class Forces3DStage extends Edu3DStage {
  private built = false;
  private lastAngleRad = Number.NaN;

  private wedgeMat!: T.MeshPhysicalMaterial;
  private rampMat!: T.MeshPhysicalMaterial;
  private blockMat!: T.MeshPhysicalMaterial;
  private padMat!: T.MeshStandardMaterial;
  private trimMat!: T.MeshPhysicalMaterial;
  private pivotMat!: T.MeshPhysicalMaterial;
  private rulerMat!: T.MeshStandardMaterial;
  private tickMat!: T.LineBasicMaterial;
  private arcMat!: T.LineBasicMaterial;
  private axisMat!: T.MeshBasicMaterial;

  private wedge!: T.Mesh<T.BufferGeometry, T.MeshPhysicalMaterial>;
  private rampGroup!: T.Group;
  private blockGroup!: T.Group;
  private pivot!: T.Mesh;
  private angleArc!: T.Line;
  private axisGroup!: T.Group;

  private gravityArrow!: VectorArrow;
  private normalArrow!: VectorArrow;
  private frictionArrow!: VectorArrow;
  private downslopeArrow!: VectorArrow;
  private perpendicularArrow!: VectorArrow;

  constructor(container: HTMLElement, theme: Edu3DTheme = "dark", on2D?: () => void) {
    super(container, {
      theme,
      on2D,
      cameraPos: [4.2, 3.3, 5.8],
      target: [0, 1.2, 0],
      fov: 36,
      gridSize: 18,
      floorRadius: 10,
      hint: "拖拽旋转 · 滚轮缩放 · 观察临界角前后的摩擦跃迁",
      views: [
        { label: "侧视", pos: [0, 2.05, 9.8], target: [0, 1.45, 0] },
        { label: "俯视", pos: [0, 9.2, 2.2], target: [0, 0.8, 0] },
      ],
    });
  }

  private createForceMaterial(
    color: number,
    opacity = 1,
    signal = false,
  ) {
    return new T.MeshBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      userData: { signal },
    });
  }

  private applyForceColor(
    material: T.MeshBasicMaterial,
    color: number,
    signal: boolean,
  ) {
    const boost = signal && this.theme === "dark" ? this.palette.signalBoost : 1;
    material.color.set(color).multiplyScalar(boost);
  }

  private buildScene() {
    if (this.built) return;
    this.built = true;
    const p = this.palette;

    this.wedgeMat = new T.MeshPhysicalMaterial({
      color: p.structure,
      roughness: 0.52,
      metalness: 0.46,
      clearcoat: 0.04,
      clearcoatRoughness: 0.58,
      envMapIntensity: 0.38,
    });
    this.rampMat = new T.MeshPhysicalMaterial({
      color: p.floor,
      roughness: 0.5,
      metalness: 0.32,
      clearcoat: 0.06,
      clearcoatRoughness: 0.55,
      envMapIntensity: 0.34,
    });
    this.blockMat = new T.MeshPhysicalMaterial({
      color: p.object,
      roughness: 0.44,
      metalness: 0.16,
      clearcoat: 0.06,
      clearcoatRoughness: 0.52,
      envMapIntensity: 0.36,
    });
    this.padMat = new T.MeshStandardMaterial({
      color: p.floor,
      roughness: 0.66,
      metalness: 0.06,
      envMapIntensity: 0.26,
    });
    this.trimMat = new T.MeshPhysicalMaterial({
      color: p.signal2,
      roughness: 0.48,
      metalness: 0.34,
      clearcoat: 0.04,
      clearcoatRoughness: 0.56,
      envMapIntensity: 0.3,
    });
    this.pivotMat = new T.MeshPhysicalMaterial({
      color: p.structure,
      roughness: 0.5,
      metalness: 0.55,
      clearcoat: 0.03,
      clearcoatRoughness: 0.58,
      envMapIntensity: 0.4,
    });
    this.rulerMat = new T.MeshStandardMaterial({
      color: p.structure,
      roughness: 0.55,
      metalness: 0.44,
      envMapIntensity: 0.32,
    });
    this.tickMat = new T.LineBasicMaterial({
      color: p.gridLine,
      transparent: true,
      opacity: 0.72,
    });
    this.arcMat = new T.LineBasicMaterial({
      color: p.focus,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    });
    this.axisMat = new T.MeshBasicMaterial({
      color: p.object,
      transparent: true,
      opacity: 0.68,
      depthTest: true,
      depthWrite: false,
      fog: false,
    });

    this.wedge = new T.Mesh(new T.BufferGeometry(), this.wedgeMat);
    this.wedge.castShadow = true;
    this.wedge.receiveShadow = true;
    this.world.add(this.wedge);

    this.pivot = new T.Mesh(
      new T.CylinderGeometry(0.13, 0.13, RAMP_DEPTH + 0.24, 20),
      this.pivotMat,
    );
    this.pivot.rotation.x = Math.PI / 2;
    this.world.add(this.pivot);

    this.rampGroup = new T.Group();
    const rampSlab = new T.Mesh(
      new RoundedBoxGeometry(RAMP_LENGTH + 0.12, SLAB_THICKNESS, RAMP_DEPTH + 0.08, 3, 0.035),
      this.rampMat,
    );
    this.rampGroup.add(rampSlab);

    const ruler = new T.Mesh(
      new RoundedBoxGeometry(RAMP_LENGTH - 0.34, 0.08, 0.045, 2, 0.015),
      this.rulerMat,
    );
    ruler.position.set(0, -0.016, RAMP_DEPTH / 2 + 0.064);
    this.rampGroup.add(ruler);

    const tickPoints: T.Vector3[] = [];
    const tickZ = RAMP_DEPTH / 2 + 0.092;
    for (let i = 0; i <= 20; i++) {
      const x = -RAMP_LENGTH / 2 + 0.36 + (i / 20) * (RAMP_LENGTH - 0.72);
      const major = i % 5 === 0;
      tickPoints.push(
        new T.Vector3(x, -0.05, tickZ),
        new T.Vector3(x, major ? 0.018 : -0.008, tickZ),
      );
    }
    const ticks = new T.LineSegments(
      new T.BufferGeometry().setFromPoints(tickPoints),
      this.tickMat,
    );
    ticks.userData.noShadow = true;
    this.rampGroup.add(ticks);

    this.axisGroup = new T.Group();
    const axisX = new VectorArrow(this.axisMat, 3);
    const axisY = new VectorArrow(this.axisMat, 3);
    const axisZ = new VectorArrow(this.axisMat, 3);
    axisX.setVector(new T.Vector3(), new T.Vector3(1, 0, 0), 0.95, 0.019, 0.062, 0.15);
    axisY.setVector(new T.Vector3(), new T.Vector3(0, 1, 0), 0.85, 0.019, 0.062, 0.15);
    axisZ.setVector(new T.Vector3(), new T.Vector3(0, 0, 1), 0.62, 0.019, 0.062, 0.15);
    const axisOrigin = new T.Mesh(new T.SphereGeometry(0.045, 12, 10), this.axisMat);
    axisOrigin.userData.noShadow = true;
    this.axisGroup.add(axisX, axisY, axisZ, axisOrigin);
    this.axisGroup.position.set(-RAMP_LENGTH * 0.34, SLAB_THICKNESS / 2 + 0.075, -RAMP_DEPTH * 0.25);
    this.rampGroup.add(this.axisGroup);
    this.world.add(this.rampGroup);

    this.blockGroup = new T.Group();
    const blockBody = new T.Mesh(
      new RoundedBoxGeometry(BLOCK_WIDTH, BLOCK_HEIGHT, BLOCK_DEPTH, 4, 0.07),
      this.blockMat,
    );
    const pad = new T.Mesh(
      new RoundedBoxGeometry(BLOCK_WIDTH * 0.82, 0.04, BLOCK_DEPTH * 0.8, 2, 0.015),
      this.padMat,
    );
    pad.position.set(0, -BLOCK_HEIGHT / 2 + 0.004, 0);
    const trim = new T.Mesh(
      new RoundedBoxGeometry(BLOCK_WIDTH + 0.018, 0.05, BLOCK_DEPTH + 0.018, 2, 0.015),
      this.trimMat,
    );
    trim.position.y = 0.115;
    this.blockGroup.add(blockBody, pad, trim);

    const screwGeometry = new T.CylinderGeometry(0.034, 0.034, 0.018, 10);
    for (const sx of [-0.38, 0.38]) {
      for (const sz of [-0.29, 0.29]) {
        const screw = new T.Mesh(screwGeometry, this.pivotMat);
        screw.position.set(sx, BLOCK_HEIGHT / 2 + 0.009, sz);
        this.blockGroup.add(screw);
      }
    }
    this.world.add(this.blockGroup);

    this.angleArc = new T.Line(new T.BufferGeometry(), this.arcMat);
    this.angleArc.userData.noShadow = true;
    this.angleArc.renderOrder = 5;
    this.world.add(this.angleArc);

    this.gravityArrow = new VectorArrow(
      this.createForceMaterial(p.focus, 1, true),
      12,
    );
    this.normalArrow = new VectorArrow(
      this.createForceMaterial(p.signal, 1, true),
      12,
    );
    this.frictionArrow = new VectorArrow(
      this.createForceMaterial(p.signal2, 1, true),
      11,
    );
    this.downslopeArrow = new VectorArrow(
      this.createForceMaterial(p.focus, 0.72, false),
      9,
    );
    this.perpendicularArrow = new VectorArrow(
      this.createForceMaterial(p.focus, 0.4, false),
      8,
    );
    this.world.add(
      this.downslopeArrow,
      this.perpendicularArrow,
      this.frictionArrow,
      this.normalArrow,
      this.gravityArrow,
    );
  }

  private syncMaterials() {
    const p = this.palette;
    this.wedgeMat.color.set(p.structure);
    this.rampMat.color.set(p.floor);
    this.blockMat.color.set(p.object);
    this.padMat.color.set(p.floor);
    this.trimMat.color.set(p.signal2);
    this.pivotMat.color.set(p.structure);
    this.rulerMat.color.set(p.structure);
    this.tickMat.color.set(p.gridLine);
    this.arcMat.color.set(p.focus);
    this.axisMat.color.set(p.object);

    this.applyForceColor(this.gravityArrow.material, p.focus, true);
    this.applyForceColor(this.normalArrow.material, p.signal, true);
    this.applyForceColor(this.frictionArrow.material, p.signal2, true);
    this.applyForceColor(this.downslopeArrow.material, p.focus, false);
    this.applyForceColor(this.perpendicularArrow.material, p.focus, false);
  }

  private rebuildInclineGeometry(base: number, height: number, rad: number) {
    const visibleWedge = rad > 0.012 && height > 0.05;
    this.wedge.visible = visibleWedge;
    if (visibleWedge) {
      const shape = new T.Shape();
      shape.moveTo(-base / 2, 0);
      shape.lineTo(-base / 2, height);
      shape.lineTo(base / 2, 0);
      shape.closePath();
      const depth = RAMP_DEPTH - 0.05;
      const geometry = new T.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.025,
        bevelSegments: 2,
        curveSegments: 2,
      });
      geometry.translate(0, 0, -depth / 2);
      geometry.computeVertexNormals();
      this.wedge.geometry.dispose();
      this.wedge.geometry = geometry;
    }

    const arcPoints: T.Vector3[] = [];
    if (rad > 0.025) {
      const centerX = base / 2;
      const radius = 0.72;
      for (let i = 0; i <= 26; i++) {
        const angle = Math.PI - rad + (rad * i) / 26;
        arcPoints.push(
          new T.Vector3(
            centerX + Math.cos(angle) * radius,
            0.045 + Math.sin(angle) * radius,
            RAMP_DEPTH / 2 + 0.08,
          ),
        );
      }
    }
    this.angleArc.geometry.dispose();
    this.angleArc.geometry = new T.BufferGeometry().setFromPoints(arcPoints);
    this.angleArc.visible = arcPoints.length > 1;
  }

  setData(res: ForcesResult) {
    this.buildScene();
    this.syncMaterials();

    const p = this.palette;
    const rad = T.MathUtils.degToRad(res.params.angleDeg);
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const tangent = new T.Vector3(cos, -sin, 0);
    const normal = new T.Vector3(sin, cos, 0);
    const base = RAMP_LENGTH * cos;
    const height = RAMP_LENGTH * sin;
    const midpoint = new T.Vector3(0, height / 2, 0);

    if (!Number.isFinite(this.lastAngleRad) || Math.abs(rad - this.lastAngleRad) > 1e-5) {
      this.rebuildInclineGeometry(base, height, rad);
      this.lastAngleRad = rad;
    }

    this.rampGroup.position.copy(midpoint).addScaledVector(normal, SLAB_THICKNESS / 2);
    this.rampGroup.rotation.z = -rad;
    this.pivot.position.set(base / 2, 0.11, 0);

    const blockCenter = midpoint
      .clone()
      .addScaledVector(normal, SLAB_THICKNESS + BLOCK_HEIGHT / 2 + BLOCK_CONTACT_LIFT)
      .addScaledVector(tangent, BLOCK_SLOPE_OFFSET);
    this.blockGroup.position.copy(blockCenter);
    this.blockGroup.rotation.z = -rad;

    const weightLength = clamp(res.weightN * 0.05, 0.65, 3.35);
    const unitsPerNewton = weightLength / res.weightN;
    const normalLength = res.normalN * unitsPerNewton;
    const downslopeLength = res.downslopeN * unitsPerNewton;
    const frictionLength = res.frictionN * unitsPerNewton;
    const gravityDir = new T.Vector3(0, -1, 0);

    this.gravityArrow.setVector(blockCenter, gravityDir, weightLength, 0.048, 0.14, 0.3);
    this.normalArrow.setVector(blockCenter, normal, normalLength, 0.048, 0.14, 0.3);
    this.frictionArrow.setVector(
      blockCenter,
      tangent.clone().negate(),
      frictionLength,
      0.042,
      0.12,
      0.25,
    );
    this.downslopeArrow.setVector(
      blockCenter,
      tangent,
      downslopeLength,
      0.025,
      0.075,
      0.18,
    );
    this.perpendicularArrow.setVector(
      blockCenter,
      normal.clone().negate(),
      normalLength,
      0.025,
      0.075,
      0.18,
    );

    this.rampGroup.updateMatrixWorld(true);
    const axisWorld = this.axisGroup
      .getWorldPosition(new T.Vector3())
      .addScaledVector(normal, 0.2);
    const blockTopLabel = blockCenter
      .clone()
      .addScaledVector(normal, BLOCK_HEIGHT / 2 + 0.38);
    const gravityTip = blockCenter
      .clone()
      .addScaledVector(gravityDir, weightLength)
      .add(new T.Vector3(-0.32, -0.08, 0.08));
    const downslopeTip = blockCenter
      .clone()
      .addScaledVector(tangent, downslopeLength)
      .addScaledVector(normal, 0.18);
    const angleLabel = new T.Vector3(
      base / 2 - 0.95,
      0.48,
      RAMP_DEPTH / 2 + 0.16,
    );

    const atCritical =
      res.regime === "static" &&
      Math.abs(res.downslopeN - res.maxStaticFrictionN) <= 1e-5;
    const sliding = res.regime === "sliding";
    const regimeTitle = sliding ? "沿面下滑" : atCritical ? "临界平衡" : "静止平衡";
    const regimeAccent = sliding ? p.errCss : atCritical ? p.doneCss : p.signalCss;

    this.labels = [
      {
        pos: blockTopLabel,
        title: regimeTitle,
        sub: `N ${res.normalN.toFixed(1)} N · f ${res.frictionN.toFixed(1)} N · a ${res.accelerationMps2.toFixed(2)} m/s²`,
        accent: regimeAccent,
        alert: sliding,
        level: "primary",
      },
      {
        pos: gravityTip,
        title: `mg ${res.weightN.toFixed(1)} N`,
        accent: p.focusCss,
        level: "secondary",
      },
      {
        pos: downslopeTip,
        title: `mg sinθ ${res.downslopeN.toFixed(1)} N`,
        accent: p.focusCss,
        level: "secondary",
      },
      {
        pos: angleLabel,
        title: `θ ${res.params.angleDeg.toFixed(1)}°`,
        sub: `临界角 ${res.criticalAngleDeg.toFixed(1)}° · μsN ${res.maxStaticFrictionN.toFixed(1)} N`,
        accent: sliding ? p.errCss : atCritical ? p.doneCss : p.focusCss,
        alert: sliding,
      },
      {
        pos: axisWorld,
        title: "x′ 沿斜面 · y′ 法向",
        accent: p.signalCss,
        level: "hint",
      },
    ];
  }
}
