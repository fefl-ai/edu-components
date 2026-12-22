import * as T from "three";
import { Brush, Evaluator, SUBTRACTION } from "three-bvh-csg";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";
import type { WorkflowResult } from "./workflow.ts";

/**
 * 流程优化与关键路径 3D 舞台 v2（CSG 凹槽时间板 + 关键路径弧线）：
 * - CSG 在时间标尺板上开出每道工序的物理凹槽；
 * - M2 中性哑光工序砖块，关键工序叠加 M4 玫瑰红发光描边与依赖弧线；
 * - 非关键工序后方延伸 M3 半透明玻璃“时差缓冲槽”。
 */
export class Workflow3DStage extends Edu3DStage {
  private csg = new Evaluator();

  constructor(container: HTMLElement, theme: Edu3DTheme = "dark", on2D?: () => void) {
    super(container, {
      theme,
      on2D,
      cameraPos: [0, 4.9, 9.2],
      target: [0, 1.0, 0],
      gridSize: 18,
      floorRadius: 10,
      hint: "拖拽旋转 · 玫瑰红=关键路径 · 玻璃槽=机动余量",
      views: [
        { label: "俯视", pos: [0, 9.0, 0.8], target: [0, 0.5, 0] },
        { label: "正视", pos: [0, 1.8, 9.4], target: [0, 1.0, 0] },
      ],
    });
  }

  setData(res: WorkflowResult) {
    this.clearWorld();
    const p = this.palette;
    const total = Math.max(1, res.totalDuration);
    const spanX = 8.0;
    const toX = (t: number) => (t / total - 0.5) * spanX;
    const rowSpacing = 0.94;
    const startZ = -((res.tasks.length - 1) * rowSpacing) / 2;

    const baseMat = this.matStructure(p.floor);
    let baseBrush = new Brush(
      new T.BoxGeometry(spanX + 0.8, 0.16, Math.max(2.8, res.tasks.length * rowSpacing + 1.0)),
      baseMat,
    );
    baseBrush.position.y = 0.08;
    baseBrush.updateMatrixWorld();

    // CSG 为每行工序在底板上开出滑槽
    for (let i = 0; i < res.tasks.length; i++) {
      const z = startZ + i * rowSpacing;
      const slot = new Brush(new T.BoxGeometry(spanX + 0.1, 0.06, 0.58), baseMat);
      slot.position.set(0, 0.145, z);
      slot.updateMatrixWorld();
      baseBrush = this.csg.evaluate(baseBrush, slot, SUBTRACTION);
    }
    this.world.add(baseBrush);

    const critCenters: T.Vector3[] = [];
    const blockMat = this.matObject(p.object, 0.42);
    const critMat = this.matSignal(p.critical);
    const bufMat = this.matGlass(p.signal, 0.28);

    res.tasks.forEach((task, i) => {
      const w = Math.max(0.28, (task.duration / total) * spanX);
      const x = (toX(task.es) + toX(task.ef)) / 2;
      const z = startZ + i * rowSpacing;
      const h = task.critical ? 0.56 : 0.4;

      const block = new T.Mesh(new T.BoxGeometry(w, h, 0.54), blockMat);
      block.position.set(x, 0.12 + h / 2, z);
      this.world.add(block);

      if (task.critical) {
        const rim = new T.Mesh(new T.BoxGeometry(w + 0.04, 0.05, 0.58), critMat);
        rim.position.set(x, 0.12 + h + 0.025, z);
        this.world.add(rim);
        critCenters.push(new T.Vector3(x, 0.12 + h + 0.05, z));
      } else if (task.float > 0) {
        const fw = (task.float / total) * spanX;
        const fx = toX(task.ef) + fw / 2;
        const buf = new T.Mesh(new T.BoxGeometry(fw, 0.26, 0.46), bufMat);
        buf.position.set(fx, 0.12 + 0.13, z);
        this.world.add(buf);
      }

      this.labels.push({
        pos: new T.Vector3(x, 0.12 + h + 0.42, z),
        title: `${task.id} ${task.label}`,
        sub: task.critical ? `关键 ${task.duration}分` : `余量 ${task.float}分`,
        accent: task.critical ? p.errCss : p.signalCss,
        alert: task.critical,
        level: task.critical ? "primary" : "secondary",
      });
    });

    for (let i = 0; i < critCenters.length - 1; i++) {
      const a = critCenters[i];
      const b = critCenters[i + 1];
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y += 0.45;
      const arc = new T.Mesh(
        new T.TubeGeometry(new T.CatmullRomCurve3([a, mid, b]), 16, 0.022, 8, false),
        critMat,
      );
      arc.userData.noShadow = true;
      this.world.add(arc);
    }

    const endX = toX(total);
    const gate = new T.Mesh(
      new T.BoxGeometry(0.07, 1.45, Math.max(2.4, res.tasks.length * rowSpacing + 0.6)),
      this.matSignal(p.focus, 0.45),
    );
    gate.position.set(endX, 0.8, 0);
    this.world.add(gate);
  }
}
