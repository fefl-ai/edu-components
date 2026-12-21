import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";
import type { OpticsResult } from "./optics.ts";

/**
 * 薄凸透镜成像 3D 舞台：
 * - 金属光具座导轨上摆放发光物体箭、玻璃凸透镜、可选下半遮挡板与成像光屏；
 * - 实时绘制主光线并随亮度调节透明度，遮挡半透镜时成像依然完整但亮度减半。
 */
export class Optics3DStage extends Edu3DStage {
  constructor(container: HTMLElement, theme: Edu3DTheme = "dark") {
    super(container, {
      theme,
      cameraPos: [0, 3.8, 9.2],
      target: [0, 1.25, 0],
      gridSize: 18,
      floorRadius: 10,
    });
  }

  setData(
    res: OpticsResult,
    focalLength: number,
    objectDistance: number,
    objectHeight: number,
    occludedHalf: boolean,
  ) {
    this.clearWorld();
    const p = this.palette;
    const s = 0.11; // cm -> world units

    // 光具座导轨
    const rail = new T.Mesh(
      new T.BoxGeometry(9.6, 0.16, 0.65),
      new T.MeshStandardMaterial({ color: p.muted, roughness: 0.4, metalness: 0.55 }),
    );
    rail.position.y = 0.08;
    this.world.add(rail);

    const axisY = 1.45;
    const axisLine = new T.Mesh(
      new T.CylinderGeometry(0.015, 0.015, 9.4, 8),
      new T.MeshStandardMaterial({ color: p.muted, transparent: true, opacity: 0.55 }),
    );
    axisLine.rotation.z = Math.PI / 2;
    axisLine.position.y = axisY;
    this.world.add(axisLine);

    // 玻璃凸透镜
    const lens = new T.Mesh(
      new T.SphereGeometry(1.05, 28, 22),
      new T.MeshPhysicalMaterial({
        color: p.accent,
        transparent: true,
        opacity: 0.34,
        roughness: 0.08,
        metalness: 0.05,
        depthWrite: false,
      }),
    );
    lens.scale.set(0.22, 1.0, 0.9);
    lens.position.set(0, axisY, 0);
    this.world.add(lens);

    // 遮挡下半个透镜挡板
    if (occludedHalf) {
      const shutter = new T.Mesh(
        new T.BoxGeometry(0.32, 1.12, 1.9),
        new T.MeshStandardMaterial({
          color: p.err,
          emissive: p.err,
          emissiveIntensity: 0.28,
          transparent: true,
          opacity: 0.78,
        }),
      );
      shutter.position.set(0.18, axisY - 0.56, 0);
      this.world.add(shutter);
    }

    // 焦点标记球
    const fX = Math.min(4.2, focalLength * s);
    const fGeo = new T.SphereGeometry(0.09, 12, 10);
    const fMat = new T.MeshStandardMaterial({ color: p.muted });
    for (const side of [-1, 1]) {
      const fDot = new T.Mesh(fGeo, fMat);
      fDot.position.set(side * fX, axisY, 0);
      this.world.add(fDot);
    }

    // 发光物体箭头
    const objX = Math.max(-4.3, -objectDistance * s);
    const objH = Math.max(0.45, Math.min(1.15, objectHeight * 0.17));
    const objArrow = new T.Mesh(
      new T.CylinderGeometry(0.06, 0.06, objH, 12),
      new T.MeshStandardMaterial({ color: p.warn, emissive: p.warn, emissiveIntensity: 0.7 }),
    );
    objArrow.position.set(objX, axisY + objH / 2, 0);
    this.world.add(objArrow);

    const objTip = new T.Mesh(
      new T.ConeGeometry(0.13, 0.24, 14),
      new T.MeshStandardMaterial({ color: p.warn, emissive: p.warn, emissiveIntensity: 0.7 }),
    );
    objTip.position.set(objX, axisY + objH + 0.08, 0);
    this.world.add(objTip);

    // 光路与成像
    if (res.imageDistance !== null && res.imageHeight !== null) {
      const imgX = Math.max(-4.3, Math.min(4.3, res.imageDistance * s));
      const imgH = Math.max(-1.25, Math.min(1.25, res.imageHeight * 0.17));
      const rayMat = new T.LineBasicMaterial({
        color: res.imageType === "virtual" ? p.accent2 : p.accent,
        transparent: true,
        opacity: Math.max(0.35, res.brightnessRatio),
      });
      const addRay = (pts: T.Vector3[]) => {
        const line = new T.Line(new T.BufferGeometry().setFromPoints(pts), rayMat);
        this.world.add(line);
      };
      const objTop = new T.Vector3(objX, axisY + objH, 0);
      const lensTop = new T.Vector3(0, axisY + objH, 0);
      const imgTop = new T.Vector3(imgX, axisY + imgH, 0);
      addRay([objTop, lensTop, imgTop]);
      addRay([objTop, new T.Vector3(0, axisY, 0), imgTop]);

      // 实像光屏 / 虚像箭头
      if (res.imageType === "real") {
        const screen = new T.Mesh(
          new T.BoxGeometry(0.08, 2.2, 1.5),
          new T.MeshStandardMaterial({
            color: p.done,
            transparent: true,
            opacity: 0.24 * res.brightnessRatio + 0.12,
          }),
        );
        screen.position.set(imgX, axisY, 0);
        this.world.add(screen);
      }
      const imgBar = new T.Mesh(
        new T.CylinderGeometry(0.055, 0.055, Math.abs(imgH), 12),
        new T.MeshStandardMaterial({
          color: p.done,
          emissive: p.done,
          emissiveIntensity: 0.65 * res.brightnessRatio,
          transparent: true,
          opacity: Math.max(0.42, res.brightnessRatio),
        }),
      );
      imgBar.position.set(imgX, axisY + imgH / 2, 0);
      this.world.add(imgBar);

      this.labels.push({
        pos: new T.Vector3(imgX, axisY + (imgH >= 0 ? imgH + 0.45 : imgH - 0.45), 0),
        title: res.imageType === "real" ? `实像 v=${res.imageDistance.toFixed(1)}cm` : `虚像`,
        sub: `亮度 ${Math.round(res.brightnessRatio * 100)}%`,
        accent: p.doneCss,
      });
    } else {
      this.labels.push({
        pos: new T.Vector3(2.2, axisY + 0.6, 0),
        title: `焦点 u=f 不成像`,
        sub: `出射为平行光`,
        accent: p.errCss,
        alert: true,
      });
    }

    this.labels.push({
      pos: new T.Vector3(objX, axisY + objH + 0.52, 0),
      title: `物距 u=${objectDistance}cm`,
      sub: `焦距 f=${focalLength}cm`,
      accent: p.warnCss,
    });
  }
}
