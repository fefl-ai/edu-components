import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import {
  GEAR_ADDENDUM,
  GEAR_DEDENDUM,
  type GearPose,
  type GearResult,
  type GearRole,
} from "./gears.ts";

const TAU = Math.PI * 2;
const STAGE_Y = 2.55;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

function gearDimensions(pose: GearPose, module: number) {
  const boreRadius = Math.max(module * 0.86, pose.rootRadius * 0.16);
  const hubRadius = Math.max(boreRadius * 1.72, pose.rootRadius * 0.22);
  const depth = clamp(module * 1.1, 0.16, 0.28);
  return { boreRadius, hubRadius, depth };
}

function createGearShape(
  pose: GearPose,
  module: number,
  boreRadius: number,
  hubRadius: number,
) {
  const shape = new T.Shape();
  const pitch = TAU / pose.teeth;
  const rootHalf = pitch * 0.3;
  const tipHalf = pitch * 0.15;
  const outer = pose.radius + module * GEAR_ADDENDUM;
  const root = pose.radius - module * GEAR_DEDENDUM;
  const point = (angle: number, radius: number) =>
    [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;

  for (let index = 0; index < pose.teeth; index++) {
    const angle = index * pitch;
    const rootLeft = point(angle - rootHalf, root);
    if (index === 0) shape.moveTo(rootLeft[0], rootLeft[1]);
    else shape.lineTo(rootLeft[0], rootLeft[1]);

    const tipLeft = point(angle - tipHalf, outer);
    const tipRight = point(angle + tipHalf, outer);
    const rootRight = point(angle + rootHalf, root);
    shape.lineTo(tipLeft[0], tipLeft[1]);
    shape.lineTo(tipRight[0], tipRight[1]);
    shape.lineTo(rootRight[0], rootRight[1]);

    for (const fraction of [0.4, 0.5, 0.6]) {
      const gap = point(angle + pitch * fraction, root);
      shape.lineTo(gap[0], gap[1]);
    }
  }
  shape.closePath();

  const bore = new T.Path();
  bore.absarc(0, 0, boreRadius, 0, TAU, true);
  shape.holes.push(bore);

  if (pose.teeth >= 20) {
    const inner = hubRadius + module * 0.75;
    const outerHoleEdge = pose.rootRadius - module * 0.8;
    const ring = (inner + outerHoleEdge) / 2;
    const holeRadius = Math.min(
      (outerHoleEdge - inner) * 0.32,
      module * 1.4,
    );
    if (outerHoleEdge > inner + 0.12 && holeRadius > 0.055) {
      for (let index = 0; index < 5; index++) {
        const angle = (index / 5) * TAU + Math.PI / 5;
        const hole = new T.Path();
        hole.absarc(
          Math.cos(angle) * ring,
          Math.sin(angle) * ring,
          holeRadius,
          0,
          TAU,
          true,
        );
        shape.holes.push(hole);
      }
    }
  }
  return { shape, root, outer };
}

function createGear(
  pose: GearPose,
  module: number,
  bodyMaterial: T.Material,
  steelMaterial: T.Material,
  darkMaterial: T.Material,
) {
  const { boreRadius, hubRadius, depth } = gearDimensions(pose, module);
  const { shape } = createGearShape(pose, module, boreRadius, hubRadius);
  const bevel = clamp(module * 0.055, 0.006, 0.012);
  const geometry = new T.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();

  const group = new T.Group();
  const body = new T.Mesh(geometry, bodyMaterial);
  const hub = new T.Mesh(
    new T.CylinderGeometry(hubRadius, hubRadius, depth * 1.14, 36),
    steelMaterial,
  );
  hub.rotation.x = Math.PI / 2;
  const bore = new T.Mesh(
    new T.CylinderGeometry(
      boreRadius * 0.9,
      boreRadius * 0.9,
      depth * 1.38,
      28,
    ),
    darkMaterial,
  );
  bore.rotation.x = Math.PI / 2;
  group.add(body, hub, bore);

  for (let index = 0; index < 6; index++) {
    const angle = (index / 6) * TAU;
    const bolt = new T.Mesh(
      new T.CylinderGeometry(
        Math.max(0.018, module * 0.13),
        Math.max(0.018, module * 0.13),
        depth * 0.1,
        8,
      ),
      darkMaterial,
    );
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(
      Math.cos(angle) * hubRadius * 0.68,
      Math.sin(angle) * hubRadius * 0.68,
      depth * 0.62,
    );
    group.add(bolt);
  }

  group.position.set(pose.x, STAGE_Y, 0);
  group.rotation.z = (pose.angleDeg * Math.PI) / 180;
  return group;
}

function createDirectionArrow(
  pose: GearPose,
  module: number,
  material: T.Material,
) {
  const { hubRadius, depth } = gearDimensions(pose, module);
  const radius = clamp(
    Math.max(hubRadius + module * 1.55, pose.rootRadius * 0.42),
    0.42,
    pose.rootRadius * 0.68,
  );
  const arcSpan = Math.PI * 1.28;
  const group = new T.Group();
  const arc = new T.Mesh(
    new T.TorusGeometry(radius, Math.max(0.022, module * 0.11), 8, 40, arcSpan),
    material,
  );
  const tip = new T.Mesh(
    new T.ConeGeometry(
      Math.max(0.052, module * 0.24),
      Math.max(0.13, module * 0.62),
      10,
    ),
    material,
  );
  tip.position.set(
    Math.cos(arcSpan) * radius,
    Math.sin(arcSpan) * radius,
    0,
  );
  tip.rotation.z = arcSpan;
  group.add(arc, tip);
  group.position.set(pose.x, STAGE_Y, depth / 2 + 0.045);
  group.scale.x = pose.rpm < 0 ? -1 : 1;
  return group;
}

function directionText(rpm: number) {
  if (Math.abs(rpm) < 1e-9) return "静止";
  return rpm > 0 ? "逆时针" : "顺时针";
}

/**
 * 齿轮传动 3D 舞台：
 * - 共模数节圆、真实中心距与固定轴座；
 * - 齿轮几何按齿数生成，旋转角直接读取 evaluateGears() 的相位解；
 * - 彩色方向弧线、轮毂与标签由同一转速状态驱动。
 */
export class Gears3DStage extends Edu3DStage {
  readonly arrows = new Map<GearRole, T.Group>();
  private builtKey = "";
  private builtTheme: Edu3DTheme | null = null;
  private groups = new Map<GearRole, T.Group>();

  constructor(
    host: HTMLElement,
    theme: Edu3DTheme = "dark",
    on2D?: () => void,
  ) {
    super(host, {
      theme,
      on2D,
      cameraPos: [0.8, 4.7, 13.9],
      target: [0, 2.42, 0],
      fov: 34,
      gridSize: 18,
      floorRadius: 10,
      hint: "同模数节圆相切 · 从正面看方向弧线 · 拖动旋转",
      views: [
        { label: "正视", pos: [0, 2.55, 13.6], target: [0, 2.45, 0] },
        { label: "斜视", pos: [7.8, 5.4, 10.6], target: [0, 2.4, 0] },
        { label: "俯视", pos: [0, 13.2, 2.2], target: [0, 2.2, 0] },
      ],
    });
    this.controls.maxPolarAngle = Math.PI * 0.48;
  }

  private roleColor(role: GearRole) {
    const p = this.palette;
    return role === "driver" ? p.focus : role === "idler" ? p.signal : p.signal2;
  }

  private metal(color: number, roughness = 0.4, metalness = 0.72) {
    return new T.MeshPhysicalMaterial({
      color,
      roughness,
      metalness,
      envMapIntensity: 0.32,
      clearcoat: 0.025,
      clearcoatRoughness: 0.58,
    });
  }

  private buildTrain(result: GearResult) {
    this.clearWorld();
    this.groups.clear();
    this.arrows.clear();
    const p = this.palette;
    const steel = this.metal(p.object, 0.45, 0.76);
    const darkSteel = this.metal(p.structure, 0.52, 0.68);
    const baseColor = new T.Color(p.structure).multiplyScalar(0.58).getHex();
    const baseMaterial = this.metal(baseColor, 0.56, 0.58);
    const driverMaterial = this.metal(p.focus, 0.36, 0.64);
    const idlerMaterial = this.metal(p.signal, 0.4, 0.68);
    const drivenMaterial = this.metal(p.signal2, 0.38, 0.7);

    const baseWidth = result.totalWidth + 1.25;
    const base = new T.Mesh(
      new RoundedBoxGeometry(baseWidth, 0.17, 1.25, 3, 0.055),
      baseMaterial,
    );
    base.position.set(0, 0.085, -0.16);
    this.world.add(base);

    const poses: { pose: GearPose; material: T.Material }[] = [
      { pose: result.gears.driver, material: driverMaterial },
    ];
    if (result.gears.idler) {
      poses.push({ pose: result.gears.idler, material: idlerMaterial });
    }
    poses.push({ pose: result.gears.driven, material: drivenMaterial });

    for (const { pose, material } of poses) {
      const group = createGear(
        pose,
        result.module,
        material,
        steel,
        darkSteel,
      );
      this.world.add(group);
      this.groups.set(pose.role, group);

      const support = new T.Mesh(
        new RoundedBoxGeometry(
          clamp(result.module * pose.teeth * 0.2, 0.3, 0.48),
          STAGE_Y - 0.14,
          0.3,
          3,
          0.055,
        ),
        darkSteel,
      );
      support.position.set(
        pose.x,
        0.16 + (STAGE_Y - 0.16) / 2,
        -0.39,
      );
      this.world.add(support);

      const bearing = new T.Mesh(
        new T.CylinderGeometry(0.18, 0.18, 0.12, 24),
        steel,
      );
      bearing.rotation.x = Math.PI / 2;
      bearing.position.set(pose.x, STAGE_Y, -0.28);
      this.world.add(bearing);

      const shaft = new T.Mesh(
        new T.CylinderGeometry(
          clamp(result.module * 0.85, 0.055, 0.085),
          clamp(result.module * 0.85, 0.055, 0.085),
          0.9,
          20,
        ),
        steel,
      );
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(pose.x, STAGE_Y, -0.19);
      this.world.add(shaft);

      const cap = new T.Mesh(
        new T.CylinderGeometry(
          clamp(result.module * 1.05, 0.075, 0.11),
          clamp(result.module * 1.05, 0.075, 0.11),
          0.055,
          20,
        ),
        steel,
      );
      cap.rotation.x = Math.PI / 2;
      cap.position.set(pose.x, STAGE_Y, 0.29);
      this.world.add(cap);

      const arrow = createDirectionArrow(
        pose,
        result.module,
        new T.MeshBasicMaterial({
          color: new T.Color(this.roleColor(pose.role)).multiplyScalar(
            this.theme === "dark" ? 1.32 : 0.96,
          ),
          toneMapped: false,
        }),
      );
      this.arrows.set(pose.role, arrow);
      this.world.add(arrow);
    }

    this.builtKey = this.structureKey(result);
    this.builtTheme = this.theme;
  }

  private structureKey(result: GearResult) {
    return [
      result.idlerEnabled ? "three" : "two",
      result.driverTeeth,
      result.idlerTeeth,
      result.drivenTeeth,
    ].join(":");
  }

  private updatePoses(result: GearResult) {
    for (const pose of [
      result.gears.driver,
      result.gears.idler,
      result.gears.driven,
    ]) {
      if (!pose) continue;
      const group = this.groups.get(pose.role);
      if (group) group.rotation.z = (pose.angleDeg * Math.PI) / 180;
      const arrow = this.arrows.get(pose.role);
      if (arrow) {
        arrow.visible = Math.abs(pose.rpm) > 1e-9;
        arrow.scale.x = pose.rpm < 0 ? -1 : 1;
      }
    }
  }

  private updateLabels(result: GearResult) {
    this.labels = [result.gears.driver, result.gears.idler, result.gears.driven]
      .filter((pose): pose is GearPose => !!pose)
      .map((pose) => {
        const name =
          pose.role === "driver"
            ? "主动轮"
            : pose.role === "idler"
              ? "惰轮"
              : "从动轮";
        const anchor =
          pose.role === "idler"
            ? new T.Vector3(pose.x, 0.52, 0.62)
            : new T.Vector3(
                pose.x,
                STAGE_Y + pose.outerRadius * 0.55,
                0,
              );
        return {
          pos: anchor,
          title: `${name} · ${pose.teeth} 齿`,
          sub: `${directionText(pose.rpm)} ${Math.abs(pose.rpm).toFixed(1)} r/min`,
          accent: new T.Color(this.roleColor(pose.role)).getStyle(),
          level: pose.role === "idler" ? "hint" : "primary",
        };
      });
  }

  setData(result: GearResult) {
    const key = this.structureKey(result);
    if (key !== this.builtKey || this.theme !== this.builtTheme) {
      this.buildTrain(result);
    }
    this.updatePoses(result);
    this.updateLabels(result);
    this.invalidate();
  }
}
