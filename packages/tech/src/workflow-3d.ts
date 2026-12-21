import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";
import type { WorkflowResult } from "./workflow.ts";

/**
 * 流程优化与关键路径 3D 舞台：
 * - 将甘特图抬升为立体时间砖块，按工序顺序分层堆叠；
 * - 红色发光砖块 = 关键工序（总时差 0，任一延误直接推迟总工期）；
 * - 青色砖块 = 非关键工序（存在缓冲时差）。
 */
export class Workflow3DStage extends Edu3DStage {
  constructor(container: HTMLElement, theme: Edu3DTheme = "dark") {
    super(container, {
      theme,
      cameraPos: [0, 4.9, 9.4],
      target: [0, 1.15, 0],
      gridSize: 18,
      floorRadius: 10,
    });
  }

  setData(res: WorkflowResult) {
    this.clearWorld();
    const p = this.palette;
    const total = Math.max(1, res.totalDuration);
    const spanX = 8.0;
    const toX = (t: number) => (t / total - 0.5) * spanX;
    const rowSpacing = 0.92;
    const startZ = -((res.tasks.length - 1) * rowSpacing) / 2;

    // 底部时间标尺板
    const base = new T.Mesh(
      new T.BoxGeometry(spanX + 0.8, 0.12, Math.max(2.6, res.tasks.length * rowSpacing + 1.0)),
      new T.MeshStandardMaterial({ color: p.floor, roughness: 0.75, metalness: 0.2 }),
    );
    base.position.y = 0.06;
    this.world.add(base);

    res.tasks.forEach((task, i) => {
      const w = Math.max(0.25, (task.duration / total) * spanX);
      const x = (toX(task.es) + toX(task.ef)) / 2;
      const z = startZ + i * rowSpacing;
      const color = task.critical ? p.err : p.accent;
      const h = task.critical ? 0.68 : 0.42;

      const block = new T.Mesh(
        new T.BoxGeometry(w, h, 0.56),
        new T.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: task.critical ? 0.35 : 0.15,
          roughness: 0.25,
          metalness: 0.22,
        }),
      );
      block.position.set(x, 0.12 + h / 2, z);
      this.world.add(block);

      this.labels.push({
        pos: new T.Vector3(x, 0.12 + h + 0.42, z),
        title: `${task.id} ${task.label}`,
        sub: task.critical ? `关键 ${task.duration}分` : `余量 ${task.float}分`,
        accent: task.critical ? p.errCss : p.accentCss,
        alert: task.critical,
      });
    });

    // 终点工期闸门
    const endX = toX(total);
    const gate = new T.Mesh(
      new T.BoxGeometry(0.08, 1.5, Math.max(2.4, res.tasks.length * rowSpacing + 0.6)),
      new T.MeshStandardMaterial({
        color: p.warn,
        emissive: p.warn,
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0.55,
      }),
    );
    gate.position.set(endX, 0.8, 0);
    this.world.add(gate);
  }
}
