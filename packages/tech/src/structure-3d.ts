import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";
import type { StructureResult } from "./structure.ts";

/**
 * 结构受力与稳定性 3D 舞台：
 * - 真实 3D 杆件与球形铰接节点组成四边形框架（可剪切）或三角形桁架（稳固）；
 * - 左侧横向推力 3D 箭头驱动框架倾斜/剪切变形，直观对比两种结构刚度。
 */
export class Structure3DStage extends Edu3DStage {
  constructor(container: HTMLElement, theme: Edu3DTheme = "dark", on2D?: () => void) {
    super(container, {
      theme,
      on2D,
      cameraPos: [0, 3.8, 8.8],
      target: [0, 1.5, 0],
      gridSize: 16,
      floorRadius: 9,
      hint: "拖拽旋转 · 观察桁架受力形变",
      views: [
        { label: "正视", pos: [0, 1.6, 8.8], target: [0, 1.1, 0] },
        { label: "俯视", pos: [0, 8.0, 1.0], target: [0, 0.5, 0] },
      ],
    });
  }

  private addBeam(a: T.Vector3, b: T.Vector3, color: number, radius = 0.085) {
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-4) return;
    const mesh = new T.Mesh(
      new T.CylinderGeometry(radius, radius, len, 12),
      new T.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.55 }),
    );
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
    this.world.add(mesh);
  }

  setData(
    res: StructureResult,
    frameType: "quad" | "truss",
    lateralForce: number,
    baseWidth: number,
    cgHeight: number,
  ) {
    this.clearWorld();
    const p = this.palette;
    const w = Math.max(1.4, baseWidth * 0.045);
    const h = Math.max(1.5, cgHeight * 0.045);
    const shear = res.shearDeg * (Math.PI / 180) * (frameType === "truss" ? 0.15 : 1);
    const topShift = Math.tan(shear) * h;

    const bl = new T.Vector3(-w / 2, 0.2, 0);
    const br = new T.Vector3(w / 2, 0.2, 0);
    const tl = new T.Vector3(-w / 2 + topShift, 0.2 + h, 0);
    const tr = new T.Vector3(w / 2 + topShift, 0.2 + h, 0);

    const beamColor = res.tipped ? p.err : frameType === "truss" ? p.done : p.warn;
    this.addBeam(bl, br, p.muted, 0.1);
    this.addBeam(bl, tl, beamColor);
    this.addBeam(br, tr, beamColor);
    this.addBeam(tl, tr, beamColor);
    if (frameType === "truss") {
      this.addBeam(bl, tr, p.done, 0.075);
      this.addBeam(br, tl, p.done, 0.075);
    }

    // 铰接节点球
    const jointGeo = new T.SphereGeometry(0.14, 16, 14);
    const jointMat = new T.MeshStandardMaterial({ color: p.text, metalness: 0.6, roughness: 0.25 });
    for (const pt of [bl, br, tl, tr]) {
      const j = new T.Mesh(jointGeo, jointMat);
      j.position.copy(pt);
      this.world.add(j);
    }

    // 侧向推力箭头
    if (lateralForce > 0) {
      const len = Math.max(0.6, Math.min(2.4, lateralForce * 0.025));
      const arrow = new T.ArrowHelper(
        new T.Vector3(1, 0, 0),
        new T.Vector3(tl.x - len - 0.18, tl.y, 0),
        len,
        p.err,
        0.3,
        0.2,
      );
      this.world.add(arrow);
    }

    // 重心标记
    const cg = new T.Vector3((bl.x + br.x + tl.x + tr.x) / 4, (bl.y + tl.y) / 2, 0.05);
    const cgBall = new T.Mesh(
      new T.SphereGeometry(0.16, 16, 12),
      new T.MeshStandardMaterial({
        color: res.tipped ? p.err : p.accent2,
        emissive: res.tipped ? p.err : p.accent2,
        emissiveIntensity: 0.6,
      }),
    );
    cgBall.position.copy(cg);
    this.world.add(cgBall);

    this.labels = [
      {
        pos: new T.Vector3((tl.x + tr.x) / 2, tl.y + 0.65, 0),
        title: frameType === "truss" ? `三角形桁架 · 抗剪` : `四边形框架 · 易变形`,
        sub: res.tipped ? `已倾倒!` : `变形角 ${res.shearDeg.toFixed(1)}°`,
        accent: res.tipped ? p.errCss : frameType === "truss" ? p.doneCss : p.warnCss,
        alert: res.tipped,
      },
    ];
  }
}
