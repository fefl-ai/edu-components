import * as T from "three";
import { Brush, Evaluator, SUBTRACTION } from "three-bvh-csg";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import type { CircuitResult } from "./circuit.ts";

function applyMicroSurface(mat: T.MeshStandardMaterial | T.MeshPhysicalMaterial, scale = 22, strength = 0.14) {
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

/**
 * 闭合电路动态分析 3D 舞台 v2（CSG 布尔建模 + GPU 程序化微表面 PBR）：
 * - CSG 开槽实验台底座 + 电池卡槽 + 滑动变阻器滑轨；
 * - 圆角铜管导线 + 发光电子流（流速 ∝ 电流 I）；
 * - LatheGeometry 玻璃灯泡（亮度 ∝ 输出功率 P）。
 */
export class Circuit3DStage extends Edu3DStage {
  private built = false;
  private csg = new Evaluator();
  private electrons: T.Mesh[] = [];
  private loopCurve!: T.CatmullRomCurve3;
  private speed = 0.25;
  private filament!: T.Mesh;
  private bulbLight!: T.PointLight;
  private sliderKnob!: T.Mesh;

  constructor(container: HTMLElement, theme: Edu3DTheme = "dark", on2D?: () => void) {
    super(container, {
      theme,
      on2D,
      cameraPos: [0, 5.2, 8.2],
      target: [0, 0.7, 0],
      gridSize: 16,
      floorRadius: 9,
      hint: "拖拽旋转 · 观察电子流速与灯泡亮度",
      views: [
        { label: "俯视", pos: [0, 8.4, 1.0], target: [0, 0.4, 0] },
        { label: "特写", pos: [1.8, 2.4, 4.2], target: [0.6, 0.7, 0.4] },
      ],
      onTick: (sec) => this.animateElectrons(sec),
    });
  }

  private buildScene() {
    if (this.built) return;
    this.built = true;
    const p = this.palette;
    const metal = applyMicroSurface(
      new T.MeshPhysicalMaterial({ color: p.structure, roughness: 0.5, metalness: 0.75, anisotropy: 0.25, envMapIntensity: 0.4 }),
      24,
      0.15,
    );
    const copper = applyMicroSurface(
      new T.MeshPhysicalMaterial({ color: 0xc87d55, roughness: 0.58, metalness: 0.55, anisotropy: 0.2, envMapIntensity: 0.3 }),
      28,
      0.12,
    );
    const boardMat = applyMicroSurface(
      new T.MeshPhysicalMaterial({ color: p.floor, roughness: 0.78, metalness: 0.08, clearcoat: 0.05, envMapIntensity: 0.3 }),
      14,
      0.16,
    );

    // 1. CSG 开槽实验台底座
    const boardBase = new Brush(new T.BoxGeometry(7.2, 0.18, 4.4), boardMat);
    boardBase.position.y = 0.09;
    boardBase.updateMatrixWorld();
    const grooveOuter = new Brush(new T.BoxGeometry(5.5, 0.08, 2.9), boardMat);
    grooveOuter.position.y = 0.17;
    grooveOuter.updateMatrixWorld();
    const grooveInner = new Brush(new T.BoxGeometry(4.9, 0.1, 2.3), boardMat);
    grooveInner.position.y = 0.17;
    grooveInner.updateMatrixWorld();
    const ringCut = this.csg.evaluate(grooveOuter, grooveInner, SUBTRACTION);
    const board = this.csg.evaluate(boardBase, ringCut, SUBTRACTION);
    this.world.add(board);

    // 2. 圆角铜管导线回路
    const loopPts = [
      new T.Vector3(-2.6, 0.36, 1.3),
      new T.Vector3(-2.6, 0.36, -1.3),
      new T.Vector3(2.6, 0.36, -1.3),
      new T.Vector3(2.6, 0.36, 1.3),
    ];
    this.loopCurve = new T.CatmullRomCurve3(loopPts, true, "catmullrom", 0.12);
    // 绝缘软线：红去黑回，电子珠仍沿完整回路流动。
    const redLead = new T.CatmullRomCurve3([loopPts[0], loopPts[1], loopPts[2]], false, "catmullrom", 0.12);
    const blackLead = new T.CatmullRomCurve3([loopPts[2], loopPts[3], loopPts[0]], false, "catmullrom", 0.12);
    const redMat = applyMicroSurface(
      new T.MeshPhysicalMaterial({ color: 0xb3352c, roughness: 0.6, metalness: 0.05, envMapIntensity: 0.3 }),
      30,
      0.1,
    );
    const blackMat = applyMicroSurface(
      new T.MeshPhysicalMaterial({ color: 0x14161a, roughness: 0.65, metalness: 0.05, envMapIntensity: 0.3 }),
      30,
      0.1,
    );
    this.world.add(
      new T.Mesh(new T.TubeGeometry(redLead, 48, 0.055, 12, false), redMat),
      new T.Mesh(new T.TubeGeometry(blackLead, 48, 0.055, 12, false), blackMat),
    );
    // 香蕉头接线端：绝缘座+滚花 nut+金属插杆。
    const bananaAt = (x: number, z: number, red: boolean) => {
      const g = new T.Group();
      const insulator = new T.Mesh(new T.CylinderGeometry(0.09, 0.11, 0.16, 16), red ? redMat : blackMat);
      insulator.position.y = 0.08;
      const nut = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.08, 6), metal);
      nut.position.y = 0.2;
      const pin = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.14, 10), copper);
      pin.position.y = 0.3;
      g.add(insulator, nut, pin);
      g.position.set(x, 0.18, z);
      this.world.add(g);
    };
    bananaAt(-2.2, 1.3, true);
    bananaAt(-2.2, -1.3, false);
    bananaAt(2.2, -1.3, true);
    bananaAt(2.2, 1.3, false);

    // 3. CSG 电池卡座 + 金属电池
    const cradleBase = new Brush(new T.BoxGeometry(0.86, 0.24, 1.4), metal);
    cradleBase.position.set(-2.6, 0.26, 0);
    cradleBase.updateMatrixWorld();
    let cradle = cradleBase;
    for (const z of [-0.36, 0.36]) {
      const cut = new Brush(new T.CylinderGeometry(0.3, 0.3, 0.66, 20), metal);
      cut.rotation.x = Math.PI / 2;
      cut.position.set(-2.6, 0.56, z);
      cut.updateMatrixWorld();
      cradle = this.csg.evaluate(cradle, cut, SUBTRACTION);
    }
    this.world.add(cradle);
    const cellBody = new T.MeshPhysicalMaterial({ color: 0x1a1d22, roughness: 0.5, metalness: 0.3, envMapIntensity: 0.35 });
    for (const z of [-0.36, 0.36]) {
      const body = new T.Mesh(new T.CylinderGeometry(0.27, 0.27, 0.6, 20), cellBody);
      body.rotation.x = Math.PI / 2;
      body.position.set(-2.6, 0.56, z);
      const cap = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.1, 16), copper);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(-2.6, 0.56, z - 0.34);
      this.world.add(body, cap);
    }

    // 4. 玻璃灯泡 R1（上臂）
    const socket = new T.Mesh(new T.CylinderGeometry(0.24, 0.28, 0.24, 24), copper);
    socket.position.set(0, 0.32, -1.3);
    const glassPts = [
      new T.Vector2(0.18, 0),
      new T.Vector2(0.34, 0.25),
      new T.Vector2(0.32, 0.52),
      new T.Vector2(0.16, 0.72),
      new T.Vector2(0, 0.76),
    ];
    const bulb = new T.Mesh(new T.LatheGeometry(glassPts, 28), this.matGlass(0xffe9c4, 0.35));
    bulb.position.set(0, 0.42, -1.3);
    // 灯丝用阈值下暖色自发光，避免 bloom 把灯泡罩成白蘑菇。
    const filamentMat = new T.MeshBasicMaterial({
      color: new T.Color(0xffc266).multiplyScalar(1.2),
      fog: false,
    });
    filamentMat.userData.signal = true;
    this.filament = new T.Mesh(new T.TorusGeometry(0.1, 0.025, 10, 20), filamentMat);
    this.filament.position.set(0, 0.78, -1.3);
    this.bulbLight = new T.PointLight(0xfbbf24, 0.9, 3.8, 2);
    this.bulbLight.position.set(0, 0.85, -1.3);
    this.world.add(socket, bulb, this.filament, this.bulbLight);

    // 5. 滑动变阻器 R2（下臂，CSG 滑块）
    // 瓷芯 + 铜绕线：螺旋管表现电阻丝，滑片接触点落在绕线上方。
    const core = new T.Mesh(
      new T.CylinderGeometry(0.2, 0.2, 1.8, 20),
      applyMicroSurface(new T.MeshPhysicalMaterial({ color: 0xd8d2c2, roughness: 0.6, metalness: 0.05, envMapIntensity: 0.3 }), 36, 0.18),
    );
    core.rotation.z = Math.PI / 2;
    core.position.set(0, 0.48, 1.3);
    const helixPts: T.Vector3[] = [];
    const turns = 26;
    for (let i = 0; i <= turns * 12; i++) {
      const t = i / (turns * 12);
      const a = t * turns * Math.PI * 2;
      helixPts.push(new T.Vector3(-0.85 + t * 1.7, 0.48 + Math.cos(a) * 0.24, 1.3 + Math.sin(a) * 0.24));
    }
    // 漆包线：介质漆面而非裸金属，避免密集螺旋高光叠加触发 bloom。
    const enamel = applyMicroSurface(
      new T.MeshPhysicalMaterial({ color: 0xc87d55, roughness: 0.5, metalness: 0.15, envMapIntensity: 0.25, clearcoat: 0.04 }),
      40,
      0.08,
    );
    const winding = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(helixPts), turns * 12, 0.022, 8, false), enamel);
    winding.name = "rheostat-winding";
    this.world.add(core, winding);
    const slideBar = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 2.0, 12), metal);
    slideBar.rotation.z = Math.PI / 2;
    slideBar.position.set(0, 0.82, 1.3);

    const knobOuter = new Brush(new T.BoxGeometry(0.26, 0.24, 0.36), metal);
    const knobHole = new Brush(new T.CylinderGeometry(0.04, 0.04, 0.32, 12), metal);
    knobHole.rotation.z = Math.PI / 2;
    knobHole.updateMatrixWorld();
    this.sliderKnob = this.csg.evaluate(knobOuter, knobHole, SUBTRACTION);
    this.sliderKnob.position.set(0, 0.82, 1.3);
    const contact = new T.Mesh(new T.BoxGeometry(0.06, 0.12, 0.1), copper);
    contact.position.set(0, -0.16, 0);
    const knobCap = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.06, 16), this.matSignal(p.focus));
    knobCap.position.set(0, 0.15, 0);
    this.sliderKnob.add(contact, knobCap);
    this.world.add(slideBar, this.sliderKnob);

    // 6. 发光电子珠
    const eGeo = new T.SphereGeometry(0.065, 12, 10);
    const eMat = this.matSignal(p.signal);
    for (let i = 0; i < 16; i++) {
      const e = new T.Mesh(eGeo, eMat);
      e.userData.noShadow = true;
      this.world.add(e);
      this.electrons.push(e);
    }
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
    this.buildScene();
    const p = this.palette;

    this.speed = Math.min(1.1, Math.max(0.06, res.current * 0.22));
    const powerRatio = Math.min(1.4, Math.max(0.15, res.outputPower / 6));
    this.ease(this.filament, "scale", [powerRatio, powerRatio, powerRatio]);
    this.bulbLight.intensity = 0.35 + powerRatio * 0.9;

    const r2Norm = Math.max(0, Math.min(1, r2 / 20));
    this.ease(this.sliderKnob, "position", [-0.75 + r2Norm * 1.5, 0.82, 1.3]);

    this.labels = [
      {
        pos: new T.Vector3(-2.6, 1.2, 0),
        title: `电源 E = ${emf} V`,
        sub: `内阻 r = ${internalR} Ω`,
        accent: p.signalCss,
      },
      {
        pos: new T.Vector3(0, 1.45, -1.3),
        title: `负载 R₁ = ${r1} Ω`,
        sub: `P = ${res.outputPower.toFixed(2)} W`,
        accent: res.atMaxPower ? p.doneCss : p.focusCss,
        level: "primary",
      },
      {
        pos: new T.Vector3(0, 1.15, 1.3),
        title: `变阻器 R₂ = ${r2} Ω`,
        sub: `I = ${res.current.toFixed(2)} A`,
        accent: p.focusCss,
      },
    ];
  }
}
