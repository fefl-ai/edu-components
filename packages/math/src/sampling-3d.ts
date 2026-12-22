import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";
import type { SamplingResult } from "./sampling.ts";

/**
 * 抽样与大数定律 3D 舞台：
 * - 3D 频率直方柱塔显示样本分布；
 * - 青色参考片 = 总体真实均值 μ；琥珀/红色游标柱 = 当前样本均值 x̄；
 * - 偏置抽样时，样本柱塔整体向高值偏移并与真实均值明显拉开距离。
 */
export class Sampling3DStage extends Edu3DStage {
  constructor(container: HTMLElement, theme: Edu3DTheme = "dark", on2D?: () => void) {
    super(container, {
      theme,
      on2D,
      cameraPos: [0, 4.9, 9.2],
      target: [0, 1.3, 0],
      gridSize: 16,
      floorRadius: 9,
      hint: "拖拽旋转 · 观察采样分布收敛",
      views: [
        { label: "俯视", pos: [0, 8.5, 1.0], target: [0, 0.5, 0] },
        { label: "正视", pos: [0, 2.0, 9.2], target: [0, 1.0, 0] },
      ],
    });
  }

  setData(res: SamplingResult, policy: "uniform" | "biased", frame: number) {
    this.clearWorld();
    const p = this.palette;
    const all = res.steps.map((s) => s.value);
    const shown = all.slice(0, Math.max(1, Math.min(frame + 1, all.length)));

    const bins = 10;
    const counts = new Array<number>(bins).fill(0);
    for (const v of shown) {
      const idx = Math.max(0, Math.min(bins - 1, Math.floor((v / 100) * bins)));
      counts[idx]++;
    }
    const maxCount = Math.max(1, ...counts);
    const spanX = 8.0;
    const toX = (val: number) => (val / 100 - 0.5) * spanX;

    // 底座刻度板
    const base = new T.Mesh(
      new T.BoxGeometry(spanX + 0.8, 0.14, 2.2),
      new T.MeshStandardMaterial({ color: p.muted, roughness: 0.55, metalness: 0.3 }),
    );
    base.position.y = 0.07;
    this.world.add(base);

    // 3D 直方柱塔
    const barW = spanX / bins - 0.14;
    const barColor = policy === "biased" ? p.warn : p.accent;
    counts.forEach((c, i) => {
      const h = Math.max(0.08, (c / maxCount) * 3.1);
      const x = -spanX / 2 + (i + 0.5) * (spanX / bins);
      const mat = new T.MeshStandardMaterial({
        color: barColor,
        roughness: 0.25,
        metalness: 0.18,
        emissive: barColor,
        emissiveIntensity: c > 0 ? 0.18 : 0,
      });
      const bar = new T.Mesh(new T.BoxGeometry(barW, h, 1.1), mat);
      bar.position.set(x, 0.14 + h / 2, 0);
      this.world.add(bar);
    });

    // 总体真实均值 μ 参考幕
    const trueX = toX(res.populationMean);
    const truePlane = new T.Mesh(
      new T.BoxGeometry(0.05, 3.6, 2.0),
      new T.MeshStandardMaterial({
        color: p.done,
        emissive: p.done,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.72,
      }),
    );
    truePlane.position.set(trueX, 1.9, 0);
    this.world.add(truePlane);

    // 当前样本均值 x̄ 标记柱
    const sampleMean = shown.reduce((a, b) => a + b, 0) / shown.length;
    const sampleX = toX(sampleMean);
    const bias = Math.abs(sampleMean - res.populationMean);
    const sampleColor = policy === "biased" && bias > 4 ? p.err : p.accent2;
    const sampleRod = new T.Mesh(
      new T.CylinderGeometry(0.09, 0.09, 3.9, 16),
      new T.MeshStandardMaterial({
        color: sampleColor,
        emissive: sampleColor,
        emissiveIntensity: 0.6,
        roughness: 0.2,
      }),
    );
    sampleRod.position.set(sampleX, 2.05, 0.68);
    this.world.add(sampleRod);

    const sampleCap = new T.Mesh(
      new T.SphereGeometry(0.22, 18, 16),
      new T.MeshStandardMaterial({
        color: sampleColor,
        emissive: sampleColor,
        emissiveIntensity: 0.7,
        roughness: 0.15,
      }),
    );
    sampleCap.position.set(sampleX, 4.02, 0.68);
    this.world.add(sampleCap);

    // 偏差连线桥
    if (Math.abs(sampleX - trueX) > 0.12) {
      const bridge = new T.Mesh(
        new T.BoxGeometry(Math.abs(sampleX - trueX), 0.08, 0.08),
        new T.MeshStandardMaterial({
          color: p.err,
          emissive: p.err,
          emissiveIntensity: 0.65,
        }),
      );
      bridge.position.set((sampleX + trueX) / 2, 3.35, 0.35);
      this.world.add(bridge);
    }

    this.labels = [
      {
        pos: new T.Vector3(trueX, 4.05, -0.35),
        title: `总体均值 μ`,
        sub: res.populationMean.toFixed(1),
        accent: p.doneCss,
      },
      {
        pos: new T.Vector3(sampleX, 4.5, 0.68),
        title: `样本均值 (n=${shown.length})`,
        sub: `${sampleMean.toFixed(1)}`,
        accent: policy === "biased" && bias > 4 ? p.errCss : p.accentCss,
        alert: policy === "biased" && bias > 4,
      },
    ];
  }
}
