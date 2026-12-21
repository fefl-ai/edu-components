import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";
import type { CircuitResult } from "./circuit.ts";

/**
 * 闭合电路动态分析 3D 舞台：
 * - 3D 面包板底座上布置电源电池、两个发光电阻 R1/R2（亮度随发热功率变化）；
 * - 发光电子珠沿导线循环流动，流速直观反映电流大小 I。
 */
export class Circuit3DStage extends Edu3DStage {
  private electrons: T.Mesh[] = [];
  private loopCurve?: T.CatmullRomCurve3;
  private speed = 0.25;

  constructor(container: HTMLElement, theme: Edu3DTheme = "dark") {
    super(container, {
      theme,
      cameraPos: [0, 5.4, 8.6],
      target: [0, 0.7, 0],
      gridSize: 16,
      floorRadius: 9,
      onTick: (sec) => this.animateElectrons(sec),
    });
  }

  private animateElectrons(sec: number) {
    if (!this.loopCurve || !this.electrons.length) return;
    const n = this.electrons.length;
    for (let i = 0; i < n; i++) {
      const t = (i / n + sec * this.speed) % 1;
      this.loopCurve.getPointAt(t, this.electrons[i].position);
    }
  }

  setData(res: CircuitResult, emf: number, r1: number, r2: number, internalR: number) {
    this.clearWorld();
    this.electrons = [];
    const p = this.palette;

    // 电路板底座
    const board = new T.Mesh(
      new T.BoxGeometry(7.2, 0.18, 4.4),
      new T.MeshStandardMaterial({ color: p.floor, roughness: 0.75, metalness: 0.2 }),
    );
    board.position.y = 0.09;
    this.world.add(board);

    // 铜导线回路
    const loopPts = [
      new T.Vector3(-2.6, 0.38, 1.3),
      new T.Vector3(-2.6, 0.38, -1.3),
      new T.Vector3(2.6, 0.38, -1.3),
      new T.Vector3(2.6, 0.38, 1.3),
    ];
    this.loopCurve = new T.CatmullRomCurve3(loopPts, true, "catmullrom", 0.08);
    const wire = new T.Mesh(
      new T.TubeGeometry(this.loopCurve, 64, 0.065, 10, true),
      new T.MeshStandardMaterial({ color: p.muted, roughness: 0.35, metalness: 0.7 }),
    );
    this.world.add(wire);

    // 左侧电池组
    const battery = new T.Mesh(
      new T.CylinderGeometry(0.45, 0.45, 1.1, 20),
      new T.MeshStandardMaterial({
        color: p.accent2,
        emissive: p.accent2,
        emissiveIntensity: 0.25,
        roughness: 0.3,
        metalness: 0.4,
      }),
    );
    battery.rotation.x = Math.PI / 2;
    battery.position.set(-2.6, 0.56, 0);
    this.world.add(battery);

    // 电阻发热辉光比例
    const internalPower = res.current * res.current * internalR;
    const maxP = Math.max(0.5, res.outputPower + internalPower);
    const glow = Math.min(1, res.outputPower / maxP);

    const res1 = new T.Mesh(
      new T.BoxGeometry(1.3, 0.48, 0.62),
      new T.MeshStandardMaterial({
        color: p.warn,
        emissive: p.warn,
        emissiveIntensity: 0.15 + glow * 0.85,
        roughness: 0.25,
      }),
    );
    res1.position.set(-0.6, 0.48, -1.3);
    this.world.add(res1);

    const res2 = new T.Mesh(
      new T.BoxGeometry(1.3, 0.48, 0.62),
      new T.MeshStandardMaterial({
        color: res.atMaxPower ? p.done : p.accent,
        emissive: res.atMaxPower ? p.done : p.accent,
        emissiveIntensity: res.atMaxPower ? 0.9 : 0.25,
        roughness: 0.25,
      }),
    );
    res2.position.set(1.3, 0.48, -1.3);
    this.world.add(res2);

    // 流动电子粒子（速度与总电流 I 成正比）
    this.speed = Math.min(0.65, Math.max(0.06, res.current * 0.14));
    const eGeo = new T.SphereGeometry(0.11, 12, 10);
    const eMat = new T.MeshStandardMaterial({
      color: p.accent,
      emissive: p.accent,
      emissiveIntensity: 0.85,
    });
    for (let i = 0; i < 14; i++) {
      const m = new T.Mesh(eGeo, eMat);
      this.world.add(m);
      this.electrons.push(m);
    }

    this.labels = [
      {
        pos: new T.Vector3(-2.6, 1.35, 1.45),
        title: `电源 E=${emf}V`,
        sub: `内阻 r=${internalR}Ω`,
        accent: p.accentCss,
      },
      {
        pos: new T.Vector3(-0.9, 1.45, -1.3),
        title: res.atMaxPower ? `R₁=${r1}Ω · 最大功率!` : `R₁=${r1}Ω`,
        sub: `输出 ${res.outputPower.toFixed(2)}W`,
        accent: res.atMaxPower ? p.doneCss : p.warnCss,
        alert: res.atMaxPower,
      },
      {
        pos: new T.Vector3(1.85, 1.45, -1.3),
        title: `R₂=${r2}Ω`,
        sub: `总电流 I=${res.current.toFixed(2)}A`,
        accent: p.accentCss,
      },
    ];
  }
}
