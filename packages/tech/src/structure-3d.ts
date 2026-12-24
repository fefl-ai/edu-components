import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import { frameScale, type StructureResult } from "./structure.ts";

interface SurfaceOptions {
  roughness?: number;
  metalness?: number;
  envMapIntensity?: number;
  clearcoat?: number;
  anisotropy?: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function makeSurface(color: number, options: SurfaceOptions = {}) {
  return new T.MeshPhysicalMaterial({
    color,
    roughness: clamp(options.roughness ?? 0.48, 0.38, 0.6),
    metalness: options.metalness ?? 0.5,
    envMapIntensity: clamp(options.envMapIntensity ?? 0.36, 0.25, 0.5),
    clearcoat: clamp(options.clearcoat ?? 0.03, 0, 0.08),
    clearcoatRoughness: 0.56,
    anisotropy: clamp(options.anisotropy ?? 0.16, 0, 0.3),
  });
}

function makeGussetGeometry(width: number, height: number, depth: number) {
  const chamfer = Math.min(width, height) * 0.2;
  const halfW = width / 2;
  const halfH = height / 2;
  const shape = new T.Shape();
  shape.moveTo(-halfW + chamfer, -halfH);
  shape.lineTo(halfW - chamfer, -halfH);
  shape.lineTo(halfW, -halfH + chamfer);
  shape.lineTo(halfW, halfH - chamfer);
  shape.lineTo(halfW - chamfer, halfH);
  shape.lineTo(-halfW + chamfer, halfH);
  shape.lineTo(-halfW, halfH - chamfer);
  shape.lineTo(-halfW, -halfH + chamfer);
  shape.closePath();
  const geometry = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 2,
  });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function structureColors(theme: Edu3DTheme) {
  if (theme === "light") {
    return {
      wood: 0xb77a43,
      woodBrace: 0x9d6233,
      steel: 0x7f8b96,
      steelLight: 0xc0c8cf,
      steelDark: 0x46515b,
      cream: 0xe0d7c5,
      rubber: 0x22272d,
    };
  }
  if (theme === "projector") {
    return {
      wood: 0xa76632,
      woodBrace: 0x8c5228,
      steel: 0x68747e,
      steelLight: 0xb7c0c7,
      steelDark: 0x3f4851,
      cream: 0xe8dfcc,
      rubber: 0x15191e,
    };
  }
  return {
    wood: 0xba8650,
    woodBrace: 0xa46f40,
    steel: 0x8c98a3,
    steelLight: 0xc8cdd2,
    steelDark: 0x4b5660,
    cream: 0xd8ccb7,
    rubber: 0x20252a,
  };
}

/**
 * 结构受力与稳定性 3D 舞台：
 * - 暖木矩形杆件、拉丝钢节点板、贯穿销轴与带地脚螺栓的底脚组成实体框架；
 * - 按实际倾角转动框架，并用重心垂线、支撑面投影与侧推力箭头解释稳定性判据。
 */
export class Structure3DStage extends Edu3DStage {
  constructor(container: HTMLElement, theme: Edu3DTheme = "dark", on2D?: () => void) {
    super(container, {
      theme,
      on2D,
      cameraPos: [0, 3.6, 8.2],
      target: [0, 2.05, 0],
      fov: 36,
      gridSize: 18,
      floorRadius: 10,
      hint: "拖拽旋转 · 看重心力线、支撑面与剪切变形",
      views: [
        { label: "正视", pos: [0, 2.05, 8.2], target: [0, 2.05, 0] },
        { label: "侧斜", pos: [5.8, 3.5, 6.4], target: [0, 2.05, 0] },
        { label: "俯视", pos: [0, 9.6, 1.2], target: [0, 1.4, 0] },
      ],
    });
  }

  private addTimberBeam(
    parent: T.Object3D,
    a: T.Vector3,
    b: T.Vector3,
    section: number,
    depth: number,
    material: T.Material,
    zOffset = 0,
  ) {
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-4) return;
    const radius = Math.min(section * 0.22, depth * 0.3);
    const mesh = new T.Mesh(
      new RoundedBoxGeometry(len, section, depth, 3, radius),
      material,
    );
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.position.z += zOffset;
    mesh.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), dir.normalize());
    parent.add(mesh);
  }

  setData(
    res: StructureResult,
    frameType: "quad" | "truss",
    lateralForce: number,
    baseWidth: number,
    cgHeight: number,
    tiltDeg: number,
  ) {
    this.clearWorld();
    const p = this.palette;
    const c = structureColors(this.theme);
    const scale = frameScale(baseWidth, cgHeight);
    const w = baseWidth * scale;
    const cgH = cgHeight * scale;
    const h = cgH + Math.max(0.35, cgH * 0.25);
    const shear = res.shearDeg * (Math.PI / 180) * (frameType === "truss" ? 0.15 : 1);
    const topShift = Math.tan(shear) * h;
    const tilt = (tiltDeg * Math.PI) / 180;

    // 局部坐标以支撑面中点为原点；按底脚下缘反算组高度，倾斜时低侧底脚仍贴地。
    const footBottom = -0.16;
    const footW = clamp(w * 0.22, 0.22, 0.72);
    const nodeW = w - footW;
    const frame = new T.Group();
    frame.position.y =
      0.035 + (w / 2) * Math.sin(tilt) - footBottom * Math.cos(tilt);
    frame.rotation.z = -tilt;
    this.world.add(frame);

    // 两个脚垫外缘正好构成 ±w/2 的支撑面边界，节点销轴略向内收。
    const bl = new T.Vector3(-nodeW / 2, 0, 0);
    const br = new T.Vector3(nodeW / 2, 0, 0);
    const tl = new T.Vector3(-nodeW / 2 + topShift, h, 0);
    const tr = new T.Vector3(nodeW / 2 + topShift, h, 0);

    const beamSection = clamp(w * 0.044, 0.075, 0.132);
    const beamDepth = beamSection * 0.82;
    const braceSection = clamp(beamSection * 0.76, 0.058, 0.102);
    const braceDepth = braceSection * 0.82;
    const woodMat = makeSurface(c.wood, {
      roughness: 0.54,
      metalness: 0.05,
      envMapIntensity: 0.3,
      clearcoat: 0,
      anisotropy: 0,
    });
    const braceMat = makeSurface(c.woodBrace, {
      roughness: 0.56,
      metalness: 0.05,
      envMapIntensity: 0.29,
      clearcoat: 0,
      anisotropy: 0,
    });
    const steelMat = makeSurface(c.steel, {
      roughness: 0.6,
      metalness: 0.68,
      envMapIntensity: 0.4,
      clearcoat: 0,
      anisotropy: 0.1,
    });
    const steelLightMat = makeSurface(c.steelLight, {
      roughness: 0.59,
      metalness: 0.72,
      envMapIntensity: 0.4,
      clearcoat: 0,
      anisotropy: 0.1,
    });
    const steelDarkMat = makeSurface(c.steelDark, {
      roughness: 0.5,
      metalness: 0.6,
      envMapIntensity: 0.34,
      clearcoat: 0,
      anisotropy: 0.22,
    });
    const creamMat = makeSurface(c.cream, {
      roughness: 0.5,
      metalness: 0.1,
      envMapIntensity: 0.32,
      clearcoat: 0.03,
      anisotropy: 0.06,
    });
    const rubberMat = makeSurface(c.rubber, {
      roughness: 0.58,
      metalness: 0.08,
      envMapIntensity: 0.28,
      clearcoat: 0,
      anisotropy: 0.05,
    });

    this.addTimberBeam(frame, bl, br, beamSection, beamDepth, woodMat);
    this.addTimberBeam(frame, bl, tl, beamSection, beamDepth, woodMat);
    this.addTimberBeam(frame, br, tr, beamSection, beamDepth, woodMat);
    this.addTimberBeam(frame, tl, tr, beamSection, beamDepth, woodMat);
    const braceOffset = (beamDepth + braceDepth) / 2;
    if (frameType === "truss") {
      this.addTimberBeam(frame, bl, tr, braceSection, braceDepth, braceMat, braceOffset);
      this.addTimberBeam(frame, br, tl, braceSection, braceDepth, braceMat, -braceOffset);
    }

    // 底脚由减振垫、浅色支座、垫圈和六角地脚螺栓组成。
    const footD = clamp(beamDepth * 3.5, 0.26, 0.46);
    const padGeo = new RoundedBoxGeometry(
      footW,
      0.08,
      footD,
      3,
      Math.min(0.024, footW * 0.12),
    );
    const riserGeo = new RoundedBoxGeometry(
      footW * 0.55,
      0.12,
      footD * 0.58,
      3,
      Math.min(0.03, footW * 0.1),
    );
    const washerR = clamp(footW * 0.055, 0.026, 0.037);
    const washerGeo = new T.CylinderGeometry(washerR, washerR, 0.012, 16);
    const boltR = clamp(footW * 0.035, 0.018, 0.025);
    const boltGeo = new T.CylinderGeometry(boltR, boltR, 0.026, 6);
    for (const pt of [bl, br]) {
      const pad = new T.Mesh(padGeo, rubberMat);
      pad.position.set(pt.x, -0.12, 0);
      frame.add(pad);

      const riser = new T.Mesh(riserGeo, creamMat);
      riser.position.set(pt.x, -0.055, 0);
      frame.add(riser);

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const washer = new T.Mesh(washerGeo, steelDarkMat);
          washer.position.set(
            pt.x + sx * footW * 0.33,
            -0.073,
            sz * footD * 0.31,
          );
          frame.add(washer);

          const bolt = new T.Mesh(boltGeo, steelLightMat);
          bolt.position.set(
            pt.x + sx * footW * 0.33,
            -0.06,
            sz * footD * 0.31,
          );
          frame.add(bolt);
        }
      }
    }

    // 节点板、贯穿销轴和铆钉共享同一铰点坐标，杆件变形或倾斜时不会脱节。
    const plateW = clamp(w * 0.095, 0.18, 0.36);
    const plateH = clamp(
      Math.max(beamSection * 2.25, plateW * 0.78),
      0.19,
      0.32,
    );
    const plateDepth = frameType === "truss"
      ? beamDepth + 2 * braceDepth + 0.025
      : Math.max(0.08, beamDepth + 0.035);
    const plateGeo = makeGussetGeometry(plateW, plateH, plateDepth);
    const pinR = clamp(plateH * 0.14, 0.032, 0.052);
    const pinGeo = new T.CylinderGeometry(pinR, pinR, plateDepth + 0.1, 20);
    pinGeo.rotateX(Math.PI / 2);
    const collarGeo = new T.CylinderGeometry(
      pinR * 1.52,
      pinR * 1.52,
      0.036,
      20,
    );
    collarGeo.rotateX(Math.PI / 2);
    const capGeo = new T.CylinderGeometry(pinR * 0.78, pinR * 0.78, 0.018, 20);
    capGeo.rotateX(Math.PI / 2);
    const rivetR = clamp(plateH * 0.075, 0.016, 0.023);
    const rivetGeo = new T.CylinderGeometry(
      rivetR,
      rivetR,
      plateDepth + 0.02,
      6,
    );
    rivetGeo.rotateX(Math.PI / 2);

    for (const pt of [bl, br, tl, tr]) {
      const plate = new T.Mesh(plateGeo, steelMat);
      plate.position.copy(pt);
      frame.add(plate);

      const pin = new T.Mesh(pinGeo, steelLightMat);
      pin.position.copy(pt);
      frame.add(pin);

      for (const side of [-1, 1]) {
        const collar = new T.Mesh(collarGeo, steelDarkMat);
        collar.position.set(pt.x, pt.y, side * (plateDepth / 2 + 0.018));
        frame.add(collar);

        const cap = new T.Mesh(capGeo, steelLightMat);
        cap.position.set(pt.x, pt.y, side * (plateDepth / 2 + 0.043));
        frame.add(cap);
      }

      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const rivet = new T.Mesh(rivetGeo, steelDarkMat);
          rivet.position.set(
            pt.x + sx * plateW * 0.27,
            pt.y + sy * plateH * 0.27,
            0,
          );
          frame.add(rivet);
        }
      }
    }

    // 重心严格按 cgHeight 放置，使几何垂线与临界角公式保持同一比例。
    const cg = new T.Vector3(0, cgH, 0.04);
    const cgBall = new T.Mesh(
      new T.SphereGeometry(0.16, 16, 12),
      this.matSignal(res.tipped ? p.err : p.accent2, 1),
    );
    cgBall.position.copy(cg);
    cgBall.userData.noShadow = true;
    frame.add(cgBall);

    frame.updateMatrixWorld(true);
    const tlWorld = frame.localToWorld(tl.clone());
    const trWorld = frame.localToWorld(tr.clone());
    const cgWorld = frame.localToWorld(cg.clone());
    const topCenter = tlWorld.clone().add(trWorld).multiplyScalar(0.5);

    // 地面支撑面投影与重心垂足：稳定时在面内，倾倒时明确落到面外。
    const halfSupport = (w / 2) * Math.cos(tilt);
    const supportLeft = -halfSupport;
    const supportRight = halfSupport;
    const supportColor = res.tipped ? p.err : p.done;
    const supportMat = new T.MeshBasicMaterial({
      color: supportColor,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      fog: false,
    });
    supportMat.userData.signal = true;
    const supportBar = new T.Mesh(
      new T.BoxGeometry(Math.max(0.08, supportRight - supportLeft), 0.028, 0.16),
      supportMat,
    );
    supportBar.position.set((supportLeft + supportRight) / 2, 0.03, 0.04);
    supportBar.userData.noShadow = true;
    supportBar.renderOrder = 7;
    this.world.add(supportBar);

    const plumbColor = res.tipped ? p.err : p.accent2;
    const plumbMat = new T.LineDashedMaterial({
      color: plumbColor,
      dashSize: 0.17,
      gapSize: 0.1,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      fog: false,
    });
    plumbMat.userData.signal = true;
    const plumbLine = new T.Line(
      new T.BufferGeometry().setFromPoints([
        cgWorld.clone(),
        new T.Vector3(cgWorld.x, 0.03, 0.04),
      ]),
      plumbMat,
    );
    plumbLine.computeLineDistances();
    plumbLine.userData.noShadow = true;
    plumbLine.renderOrder = 8;
    this.world.add(plumbLine);

    const footMat = new T.MeshBasicMaterial({
      color: plumbColor,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      depthTest: false,
      side: T.DoubleSide,
      toneMapped: false,
      fog: false,
    });
    footMat.userData.signal = true;
    const plumbFoot = new T.Mesh(new T.RingGeometry(0.075, 0.145, 28), footMat);
    plumbFoot.position.set(cgWorld.x, 0.035, 0.04);
    plumbFoot.rotation.x = -Math.PI / 2;
    plumbFoot.userData.noShadow = true;
    plumbFoot.renderOrder = 9;
    this.world.add(plumbFoot);

    // 侧向推力水平作用于重心高度，同时参与倾覆判据与四边形剪切变形。
    if (lateralForce > 0) {
      const len = clamp(lateralForce * 0.025, 0.6, 2.4);
      const origin = new T.Vector3(cgWorld.x - len - 0.24, cgWorld.y, 0.04);
      const arrow = new T.ArrowHelper(new T.Vector3(1, 0, 0), origin, len, p.err, 0.3, 0.2);
      this.world.add(arrow);
      this.labels.push({
        pos: new T.Vector3(origin.x + len / 2, origin.y + 0.34, 0.04),
        title: `侧推力 ${lateralForce} N`,
        sub: `作用于重心高度 · 参与倾覆 · 剪切 ${res.shearDeg.toFixed(1)}°`,
        accent: p.errCss,
        level: "secondary",
      });
    }

    const plumbOutside =
      cgWorld.x < supportLeft - 1e-6 || cgWorld.x > supportRight + 1e-6;
    const forceDriven = res.tipped && res.criticalAngleDeg <= 0;
    const frameName = frameType === "truss" ? "三角形桁架" : "四边形框架";
    const stateName = forceDriven
      ? "推力致倾"
      : res.tipped
        ? "已倾倒"
        : frameType === "truss"
          ? "抗剪稳固"
          : res.shearDeg > 0
            ? "受剪变形"
            : "无剪切";
    this.labels.push(
      {
        pos: new T.Vector3(topCenter.x, Math.max(tlWorld.y, trWorld.y) + 0.12, 0.04),
        title: `${frameName} · ${stateName}`,
        sub: forceDriven
          ? `临界 ${res.criticalAngleDeg.toFixed(1)}° · 裕度 ${res.marginDeg.toFixed(1)}° · 推力驱动矩已达倾覆条件`
          : res.tipped
            ? `倾角 ${tiltDeg.toFixed(1)}° > 临界 ${res.criticalAngleDeg.toFixed(1)}° · 裕度 ${res.marginDeg.toFixed(1)}° · 重心垂线出界`
          : `倾角 ${tiltDeg.toFixed(1)}° ≤ 临界 ${res.criticalAngleDeg.toFixed(1)}° · 裕度 +${res.marginDeg.toFixed(1)}°`,
        accent: res.tipped ? p.errCss : frameType === "truss" ? p.doneCss : p.warnCss,
        alert: res.tipped,
        level: res.tipped ? "primary" : "secondary",
      },
      {
        pos: new T.Vector3(cgWorld.x, 0.2, 0.04),
        title: `重心垂足 · ${
          plumbOutside ? "落出支撑面" : forceDriven ? "面内，推力致倾" : "在支撑面内"
        }`,
        accent: res.tipped ? p.errCss : p.doneCss,
        alert: res.tipped,
        level: "hint",
      },
    );
  }
}
