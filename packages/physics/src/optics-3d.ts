import * as T from "three";
import { Brush, Evaluator, SUBTRACTION } from "three-bvh-csg";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";
import type { OpticsResult } from "./optics.ts";

export interface OpticsStageCallbacks {
  onObjectDistanceDrag?: (cm: number, final: boolean) => void;
  on2D?: () => void;
}

/** 为材质注入 GPU 三平面程序化微表面噪声（无需外部贴图、无 UV 拉伸） */
function applyProceduralMicroSurface(mat: T.MeshStandardMaterial | T.MeshPhysicalMaterial, scale = 18, strength = 0.14) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorldPos;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWorldPos;
        float hash31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float noise3(vec3 x){
          vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(hash31(i), hash31(i+vec3(1,0,0)), f.x),
                         mix(hash31(i+vec3(0,1,0)), hash31(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(hash31(i+vec3(0,0,1)), hash31(i+vec3(1,0,1)), f.x),
                         mix(hash31(i+vec3(0,1,1)), hash31(i+vec3(1,1,1)), f.x), f.y), f.z);
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float microN = noise3(vWorldPos * ${scale.toFixed(1)}) * 0.65 + noise3(vWorldPos * ${(scale * 3.1).toFixed(1)}) * 0.35;
        roughnessFactor = clamp(roughnessFactor + (microN - 0.5) * ${strength.toFixed(2)}, 0.04, 1.0);`,
      );
  };
  return mat;
}

/** 生成光具座高清刻度尺贴图（-40 ~ +40 cm） */
function makeRulerTexture(dark: boolean) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = dark ? "rgb(26,36,54)" : "rgb(203,213,225)";
  g.fillRect(0, 0, 1024, 128);
  g.strokeStyle = dark ? "rgba(226,232,240,0.7)" : "rgba(15,23,42,0.7)";
  g.fillStyle = dark ? "rgba(226,232,240,0.9)" : "rgba(15,23,42,0.9)";
  g.font = "600 18px ui-monospace, Consolas, monospace";
  g.textAlign = "center";
  for (let cm = -42; cm <= 42; cm++) {
    const x = ((cm + 43.6) / 87.2) * 1024;
    const major = cm % 10 === 0;
    const mid = cm % 5 === 0;
    const h = major ? 34 : mid ? 22 : 12;
    g.lineWidth = major ? 2.5 : 1.2;
    g.beginPath();
    g.moveTo(x, 128);
    g.lineTo(x, 128 - h);
    g.stroke();
    if (major && Math.abs(cm) <= 40) g.fillText(`${Math.abs(cm)}`, x, 82);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeWaxTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "rgb(255,247,237)");
  grad.addColorStop(0.18, "rgb(253,230,138)");
  grad.addColorStop(0.48, "rgb(254,243,199)");
  grad.addColorStop(1, "rgb(223,211,184)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 256);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeGlowTexture(hex: string) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, "rgb(255,255,255)");
  grad.addColorStop(0.25, hex);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/**
 * 薄凸透镜成像 3D 舞台 v2（CSG 布尔建模 + GPU 程序化微表面 PBR）：
 * - three-bvh-csg 布尔开槽：T 型槽光具座导轨、咬合式滑块卡扣、凹槽蜡池；
 * - GPU 三平面微表面噪声：各向异性拉丝金属 + 透光蜡质；
 * - LatheGeometry 双凸透镜 + 水滴形双层火焰 + 真实点光源 + 光子流。
 */
export class Optics3DStage extends Edu3DStage {
  private built = false;
  private axisY = 1.48;
  private scaleCm = 0.11;
  private csg = new Evaluator();

  private candleGroup = new T.Group();
  private candleBody!: T.Mesh;
  private candleDrips!: T.Group;
  private candleWick!: T.Mesh;
  private candleFlame!: T.Group;
  private flameLight!: T.PointLight;
  private flameGlow!: T.Sprite;
  private lensGroup = new T.Group();
  private shutter!: T.Mesh;
  private screenGroup = new T.Group();
  private screenImg!: T.Mesh;
  private screenFlame!: T.Mesh;
  private fMarkers: T.Mesh[] = [];
  private f2Markers: T.Mesh[] = [];
  private rayMeshes: T.Mesh[] = [];
  private photonDots: { mesh: T.Mesh; pts: T.Vector3[]; phase: number }[] = [];
  private callbacks: OpticsStageCallbacks;

  constructor(
    container: HTMLElement,
    theme: Edu3DTheme = "dark",
    callbacks: OpticsStageCallbacks = {},
  ) {
    super(container, {
      theme,
      cameraPos: [0, 3.5, 8.8],
      target: [0, 1.25, 0],
      gridSize: 18,
      floorRadius: 10,
      hint: "拖动蜡烛改变物距 · 滚轮缩放",
      on2D: callbacks.on2D,
      views: [
        { label: "正视", pos: [0, 1.48, 9.4], target: [0, 1.48, 0] },
        { label: "特写", pos: [1.7, 2.15, 4.0], target: [0, 1.48, 0] },
      ],
      onTick: (sec) => this.animatePhotons(sec),
    });
    this.callbacks = callbacks;
  }

  private metalMat(color?: number) {
    return applyProceduralMicroSurface(
      new T.MeshPhysicalMaterial({
        color: color ?? this.palette.structure,
        roughness: 0.32,
        metalness: 0.86,
        anisotropy: 0.75,
        clearcoat: 0.15,
      }),
      26,
      0.16,
    );
  }

  /** CSG 咬合式滑座：下表面挖出导轨凹槽，带滚花锁紧旋钮 */
  private buildSaddle(metal: T.Material) {
    const g = new T.Group();
    const block = new Brush(new T.BoxGeometry(0.48, 0.2, 0.82), metal);
    block.position.y = 0.2;
    block.updateMatrixWorld();
    const cutout = new Brush(new T.BoxGeometry(0.54, 0.17, 0.56), metal);
    cutout.position.y = 0.085;
    cutout.updateMatrixWorld();
    const saddleMesh = this.csg.evaluate(block, cutout, SUBTRACTION);
    g.add(saddleMesh);

    const knob = new T.Mesh(new T.CylinderGeometry(0.065, 0.065, 0.1, 20), metal);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0, 0.22, 0.45);
    const stem = new T.Mesh(new T.CylinderGeometry(0.045, 0.055, 0.35, 16), metal);
    stem.position.y = 0.42;
    g.add(knob, stem);
    return g;
  }

  private buildScene() {
    if (this.built) return;
    this.built = true;
    const p = this.palette;
    const dark = this.theme === "dark";
    const metal = this.metalMat();

    // 1. CSG T 型槽光具座导轨
    const railBase = new Brush(new T.BoxGeometry(9.6, 0.16, 0.68), metal);
    railBase.position.y = 0.08;
    railBase.updateMatrixWorld();
    const tSlot = new Brush(new T.BoxGeometry(9.62, 0.07, 0.14), metal);
    tSlot.position.set(0, 0.145, -0.1);
    tSlot.updateMatrixWorld();
    const rail = this.csg.evaluate(railBase, tSlot, SUBTRACTION);
    this.world.add(rail);

    // 导轨前侧高清刻度尺
    const ruler = new T.Mesh(
      new T.PlaneGeometry(9.6, 0.22),
      new T.MeshStandardMaterial({
        map: makeRulerTexture(dark),
        roughness: 0.45,
        metalness: 0.25,
      }),
    );
    ruler.rotation.x = -Math.PI / 2;
    ruler.position.set(0, 0.162, 0.16);
    this.world.add(ruler);

    // 主光轴
    const axis = new T.Mesh(
      new T.CylinderGeometry(0.01, 0.01, 9.4, 8),
      new T.MeshBasicMaterial({ color: p.structure, transparent: true, opacity: 0.4 }),
    );
    axis.rotation.z = Math.PI / 2;
    axis.position.y = this.axisY;
    this.world.add(axis);

    // 2. LatheGeometry 真实双凸透镜 + CSG 金属镜框 + 滑座
    const lensPts: T.Vector2[] = [];
    const R = 0.96;
    for (let i = 0; i <= 20; i++) {
      const t = (i / 20) * R;
      lensPts.push(new T.Vector2(t, 0.16 * (1 - (t * t) / (R * R))));
    }
    for (let i = 20; i >= 0; i--) {
      const t = (i / 20) * R;
      lensPts.push(new T.Vector2(t, -0.16 * (1 - (t * t) / (R * R))));
    }
    const lensGeo = new T.LatheGeometry(lensPts, 48);
    lensGeo.rotateZ(Math.PI / 2);
    const lens = new T.Mesh(lensGeo, this.matGlass(p.signal, 0.94));
    lens.position.y = this.axisY;

    const rim = new T.Mesh(new T.TorusGeometry(0.97, 0.048, 16, 56), metal);
    rim.rotation.y = Math.PI / 2;
    rim.position.y = this.axisY;
    this.lensGroup.add(lens, rim, this.buildSaddle(metal));
    this.world.add(this.lensGroup);

    // 半遮挡挡板
    this.shutter = new T.Mesh(
      new T.BoxGeometry(0.24, 1.02, 1.9),
      this.matObject(p.critical, 0.48),
    );
    this.shutter.position.set(0.2, this.axisY - 0.51, 0);
    this.shutter.visible = false;
    this.world.add(this.shutter);

    // F / 2F 标记环
    const ringGeo = new T.TorusGeometry(0.075, 0.016, 10, 24);
    for (let i = 0; i < 2; i++) {
      const f = new T.Mesh(ringGeo, this.matObject(p.signal, 0.4));
      f.rotation.y = Math.PI / 2;
      f.position.y = this.axisY;
      this.world.add(f);
      this.fMarkers.push(f);

      const f2 = new T.Mesh(ringGeo, metal);
      f2.rotation.y = Math.PI / 2;
      f2.position.y = this.axisY;
      this.world.add(f2);
      this.f2Markers.push(f2);
    }

    // 3. 蜡烛（CSG 凹槽蜡池 + 透光微表面蜡身 + 黄铜烛台 + 水滴形双层火焰 + 真实点光源）
    const candleSaddle = this.buildSaddle(metal);
    const brass = this.metalMat(0xd4a359);
    const cupOuter = new Brush(new T.CylinderGeometry(0.17, 0.14, 0.09, 24), brass);
    const cupInner = new Brush(new T.CylinderGeometry(0.135, 0.135, 0.07, 24), brass);
    cupInner.position.y = 0.03;
    cupInner.updateMatrixWorld();
    const holderCup = this.csg.evaluate(cupOuter, cupInner, SUBTRACTION);
    holderCup.position.y = 0.58;

    const waxMat = applyProceduralMicroSurface(
      new T.MeshPhysicalMaterial({
        map: makeWaxTexture(),
        roughness: 0.36,
        metalness: 0,
        transmission: 0.28,
        thickness: 0.55,
        clearcoat: 0.22,
      }),
      32,
      0.14,
    );
    const waxOuter = new Brush(new T.CylinderGeometry(0.122, 0.128, 0.96, 32), waxMat);
    waxOuter.position.y = 0.48;
    waxOuter.updateMatrixWorld();
    const waxPool = new Brush(new T.SphereGeometry(0.095, 20, 14), waxMat);
    waxPool.scale.set(1, 0.55, 1);
    waxPool.position.y = 0.96;
    waxPool.updateMatrixWorld();
    this.candleBody = this.csg.evaluate(waxOuter, waxPool, SUBTRACTION);
    this.candleBody.geometry.computeBoundingBox();
    const minY = this.candleBody.geometry.boundingBox?.min.y ?? 0;
    this.candleBody.geometry.translate(0, -minY, 0);

    this.candleDrips = new T.Group();
    const dripAngles = [0.4, 2.1, 4.3, 5.4];
    const dripLens = [0.22, 0.34, 0.16, 0.27];
    dripAngles.forEach((a, i) => {
      const len = dripLens[i];
      const drip = new T.Mesh(new T.CapsuleGeometry(0.016, len, 6, 10), waxMat);
      drip.position.set(Math.cos(a) * 0.122, -len / 2 - 0.02, Math.sin(a) * 0.122);
      this.candleDrips.add(drip);
    });

    this.candleWick = new T.Mesh(
      new T.CylinderGeometry(0.008, 0.01, 0.08, 8),
      this.matObject(0x1e293b, 0.9),
    );

    const flamePts = [
      new T.Vector2(0, 0),
      new T.Vector2(0.055, 0.05),
      new T.Vector2(0.072, 0.11),
      new T.Vector2(0.045, 0.19),
      new T.Vector2(0.012, 0.26),
      new T.Vector2(0, 0.29),
    ];
    const flameGeo = new T.LatheGeometry(flamePts, 24);
    this.candleFlame = new T.Group();
    const outerFlame = new T.Mesh(flameGeo, this.matSignal(0xff922b, 0.85));
    const innerFlame = new T.Mesh(flameGeo, this.matSignal(0xfff3bf, 0.95));
    innerFlame.scale.set(0.55, 0.65, 0.55);
    innerFlame.position.y = 0.02;
    this.candleFlame.add(outerFlame, innerFlame);

    this.flameLight = new T.PointLight(0xffb347, 0.75, 3.2, 2);
    this.flameGlow = new T.Sprite(
      new T.SpriteMaterial({
        map: makeGlowTexture("rgb(251,191,36)"),
        transparent: true,
        opacity: 0.32,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.flameGlow.scale.set(0.48, 0.48, 1);
    this.candleGroup.add(
      candleSaddle,
      holderCup,
      this.candleBody,
      this.candleDrips,
      this.candleWick,
      this.candleFlame,
      this.flameLight,
      this.flameGlow,
    );
    this.world.add(this.candleGroup);

    this.addDraggable(this.candleGroup, {
      axis: "x",
      min: -4.4,
      max: -0.33,
      hint: "拖动蜡烛改变物距 u",
      onDrag: (x) => {
        const cm = Math.max(3, Math.min(50, Math.round(-x / this.scaleCm)));
        this.callbacks.onObjectDistanceDrag?.(cm, false);
      },
      onEnd: (x) => {
        const cm = Math.max(3, Math.min(50, Math.round(-x / this.scaleCm)));
        this.callbacks.onObjectDistanceDrag?.(cm, true);
      },
    });

    // 4. CSG 金属边框磨砂光屏
    const sSaddle = this.buildSaddle(metal);
    const fw = 1.62;
    const fh = 2.22;
    const frameOuter = new Brush(new T.BoxGeometry(0.08, fh, fw), metal);
    frameOuter.position.y = this.axisY;
    frameOuter.updateMatrixWorld();
    const frameInner = new Brush(new T.BoxGeometry(0.12, fh - 0.12, fw - 0.12), metal);
    frameInner.position.y = this.axisY;
    frameInner.updateMatrixWorld();
    const frame = this.csg.evaluate(frameOuter, frameInner, SUBTRACTION);

    const screen = new T.Mesh(
      new T.BoxGeometry(0.04, fh - 0.12, fw - 0.12),
      this.matGlass(0xffffff, 0.42),
    );
    screen.position.y = this.axisY;
    this.screenImg = new T.Mesh(
      new T.CylinderGeometry(0.065, 0.075, 1.0, 20),
      this.matObject(0xfef3c7, 0.55),
    );
    this.screenFlame = new T.Mesh(
      new T.ConeGeometry(0.065, 0.2, 16),
      this.matSignal(p.ok),
    );
    this.screenGroup.add(sSaddle, frame, screen, this.screenImg, this.screenFlame);
    this.world.add(this.screenGroup);
  }

  private clearRays() {
    for (const m of this.rayMeshes) {
      this.world.remove(m);
      m.geometry.dispose();
      (m.material as T.Material).dispose();
    }
    for (const d of this.photonDots) {
      this.world.remove(d.mesh);
      d.mesh.geometry.dispose();
      (d.mesh.material as T.Material).dispose();
    }
    this.rayMeshes = [];
    this.photonDots = [];
  }

  private addRayTube(pts: T.Vector3[], color: number, opacity: number) {
    const curve = new T.CatmullRomCurve3(pts);
    const tube = new T.Mesh(
      new T.TubeGeometry(curve, 24, 0.015, 8, false),
      this.matSignal(color, opacity * 0.85),
    );
    tube.userData.noShadow = true;
    this.world.add(tube);
    this.rayMeshes.push(tube);

    const dot = new T.Mesh(
      new T.SphereGeometry(0.048, 10, 8),
      this.matSignal(color, Math.min(1, opacity + 0.2)),
    );
    dot.userData.noShadow = true;
    this.world.add(dot);
    this.photonDots.push({ mesh: dot, pts, phase: this.photonDots.length * 0.35 });
  }

  private animatePhotons(sec: number) {
    if (this.candleFlame) {
      const sway = Math.sin(sec * 5.5) * 0.06 + Math.sin(sec * 11.3) * 0.03;
      const pulse = 1 + Math.sin(sec * 7.2) * 0.05;
      this.candleFlame.rotation.z = sway;
      this.candleFlame.scale.set(1, pulse, 1);
      if (this.flameLight) this.flameLight.intensity = 0.75 + Math.sin(sec * 6.5) * 0.06;
    }
    for (const d of this.photonDots) {
      if (d.pts.length < 2) continue;
      const t = (sec * 0.45 + d.phase) % 1;
      const segs = d.pts.length - 1;
      const f = t * segs;
      const idx = Math.min(segs - 1, Math.floor(f));
      d.mesh.position.lerpVectors(d.pts[idx], d.pts[idx + 1], f - idx);
    }
  }

  setData(
    res: OpticsResult,
    focalLength: number,
    objectDistance: number,
    objectHeight: number,
    occludedHalf: boolean,
  ) {
    this.buildScene();
    const p = this.palette;

    const fX = focalLength * this.scaleCm;
    this.fMarkers[0].visible = fX <= 4.65;
    this.fMarkers[1].visible = fX <= 4.65;
    this.f2Markers[0].visible = fX * 2 <= 4.65;
    this.f2Markers[1].visible = fX * 2 <= 4.65;
    this.ease(this.fMarkers[0], "position", [-Math.min(4.65, fX), this.axisY, 0]);
    this.ease(this.fMarkers[1], "position", [Math.min(4.65, fX), this.axisY, 0]);
    this.ease(this.f2Markers[0], "position", [-Math.min(4.65, fX * 2), this.axisY, 0]);
    this.ease(this.f2Markers[1], "position", [Math.min(4.65, fX * 2), this.axisY, 0]);

    this.shutter.visible = occludedHalf;

    const objX = Math.max(-4.3, -objectDistance * this.scaleCm);
    const objH = Math.max(0.45, Math.min(1.15, objectHeight * 0.17));
    const waxBottom = 0.58;
    const waxScale = (this.axisY + objH - waxBottom) / 0.96;
    this.ease(this.candleGroup, "position", [objX, 0, 0]);
    this.ease(this.candleBody, "scale", [1, waxScale, 1]);
    this.ease(this.candleBody, "position", [0, waxBottom, 0]);
    this.ease(this.candleDrips, "position", [0, this.axisY + objH - 0.02, 0]);
    this.ease(this.candleWick, "position", [0, this.axisY + objH, 0]);
    this.ease(this.candleFlame, "position", [0, this.axisY + objH + 0.03, 0]);
    this.ease(this.flameLight, "position", [0, this.axisY + objH + 0.18, 0]);
    this.ease(this.flameGlow, "position", [0, this.axisY + objH + 0.16, 0]);

    this.clearRays();
    this.labels = [];

    if (res.imageDistance !== null && res.imageHeight !== null) {
      const rawImgX = res.imageDistance * this.scaleCm;
      const rawImgH = res.imageHeight * 0.17;
      const imgX = Math.max(-4.3, Math.min(4.3, rawImgX));
      const imgH = Math.max(-1.25, Math.min(1.25, rawImgH));
      const rayColor = res.imageType === "virtual" ? p.signal2 : p.signal;
      const opacity = Math.max(0.35, res.brightnessRatio);

      const clipRay = (a: T.Vector3, b: T.Vector3) => {
        const dx = b.x - a.x;
        if (Math.abs(dx) < 1e-4) return b;
        const tMax = Math.min(1, dx > 0 ? (4.4 - a.x) / dx : (-4.4 - a.x) / dx);
        return a.clone().lerp(b, Math.max(0, tMax));
      };

      const objTop = new T.Vector3(objX, this.axisY + objH, 0);
      const lensTop = new T.Vector3(0, this.axisY + objH, 0);
      const rawImgTop = new T.Vector3(rawImgX, this.axisY + rawImgH, 0);
      this.addRayTube([objTop, lensTop, clipRay(lensTop, rawImgTop)], rayColor, opacity);
      const center = new T.Vector3(0, this.axisY, 0);
      this.addRayTube([objTop, center, clipRay(center, rawImgTop)], rayColor, opacity);

      this.screenGroup.visible = res.imageType === "real";
      this.ease(this.screenGroup, "position", [imgX, 0, 0]);
      this.ease(this.screenImg, "scale", [1, Math.max(0.15, Math.abs(imgH)), 1]);
      this.ease(this.screenImg, "position", [0, this.axisY + imgH / 2, 0]);
      this.ease(this.screenFlame, "position", [0, this.axisY + imgH + (imgH >= 0 ? 0.12 : -0.12), 0]);
      this.screenFlame.rotation.x = imgH < 0 ? Math.PI : 0;

      this.labels.push({
        pos: new T.Vector3(imgX, this.axisY + (imgH >= 0 ? imgH + 0.45 : imgH - 0.45), 0),
        title: res.imageType === "real" ? "实像" : "虚像",
        sub: `v = ${res.imageDistance.toFixed(1)} cm · 亮度 ${Math.round(res.brightnessRatio * 100)}%`,
        accent: p.doneCss,
        level: "primary",
      });
    } else {
      this.screenGroup.visible = false;
      this.labels.push({
        pos: new T.Vector3(2.2, this.axisY + 0.6, 0),
        title: "焦点 u = f 不成像",
        sub: "出射为平行光",
        accent: p.errCss,
        alert: true,
        level: "primary",
      });
    }

    this.labels.push(
      {
        pos: new T.Vector3(objX, this.axisY + objH + 0.45, 0),
        title: "物距",
        sub: `u = ${objectDistance} cm`,
        accent: p.focusCss,
      },
      {
        pos: new T.Vector3(fX, this.axisY - 0.25, 0),
        title: `F = ${focalLength} cm`,
        level: "hint",
      },
    );
  }
}
