import * as T from "three";
import { EDU_3D_PALETTES, type Edu3DTheme } from "./core-3d.ts";
import { makeKnurledProfile, makeRulerTicks, OPTICS_BENCH } from "./optics-geometry.ts";

export interface OpticsMaterials {
  chassis: T.MeshPhysicalMaterial;
  chassisInset: T.MeshPhysicalMaterial;
  graphite: T.MeshPhysicalMaterial;
  graphiteSoft: T.MeshPhysicalMaterial;
  steel: T.MeshPhysicalMaterial;
  darkSteel: T.MeshPhysicalMaterial;
  brass: T.MeshPhysicalMaterial;
  accent: T.MeshPhysicalMaterial;
  rubber: T.MeshStandardMaterial;
  cable: T.MeshStandardMaterial;
  glass: T.MeshPhysicalMaterial;
  glassEdge: T.MeshPhysicalMaterial;
  screenPanel: T.MeshPhysicalMaterial;
  screenFrame: T.MeshPhysicalMaterial;
  shutter: T.MeshPhysicalMaterial;
  ruler: T.MeshStandardMaterial;
  backdrop: T.MeshBasicMaterial;
  floor: T.MeshPhysicalMaterial;
  marker: T.MeshBasicMaterial;
  imageMarker: T.MeshBasicMaterial;
  sourceAmber: T.MeshBasicMaterial;
  sourceCore: T.MeshBasicMaterial;
  screenGlow: T.SpriteMaterial;
  screenBlur: T.SpriteMaterial;
  sourceGlow: T.SpriteMaterial;
}

export function applyProceduralMicroSurface<T extends T.MeshStandardMaterial | T.MeshPhysicalMaterial>(
  mat: T,
  scale = 20,
  strength = 0.12,
): T {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vOpticsWorldPos;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvOpticsWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vOpticsWorldPos;
        float optHash31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float optNoise3(vec3 x){
          vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(optHash31(i), optHash31(i+vec3(1,0,0)), f.x),
                         mix(optHash31(i+vec3(0,1,0)), optHash31(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(optHash31(i+vec3(0,0,1)), optHash31(i+vec3(1,0,1)), f.x),
                         mix(optHash31(i+vec3(0,1,1)), optHash31(i+vec3(1,1,1)), f.x), f.y), f.z);
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float optMicro = optNoise3(vOpticsWorldPos * ${scale.toFixed(1)}) * 0.62
          + optNoise3(vOpticsWorldPos * ${(scale * 3.17).toFixed(2)}) * 0.38;
        roughnessFactor = clamp(roughnessFactor + (optMicro - 0.5) * ${strength.toFixed(2)}, 0.035, 1.0);`,
      );
  };
  mat.customProgramCacheKey = () => `optics-${scale}-${strength}`;
  return mat;
}

function paletteFor(theme: Edu3DTheme) {
  const p = EDU_3D_PALETTES[theme];
  if (theme === "light") {
    return {
      chassis: 0xf0ede5,
      chassisInset: 0xd7d2c6,
      graphite: 0x22272f,
      graphiteSoft: 0x343b46,
      steel: 0xaeb7c2,
      darkSteel: 0x59616d,
      brass: 0xc79343,
      accent: 0xd97a1f,
      rubber: 0x111419,
      backdropTop: p.bgTop,
      backdropBottom: p.bgBottom,
      backdropGlow: "rgba(255,255,255,0)",
      floor: 0xc7c7c3,
      rulerBg: p.bgTop,
      rulerInk: p.labelFg,
      rulerEdge: p.labelSub,
      panel: 0xfffaf0,
      rayBoost: 1.05,
    };
  }
  if (theme === "projector") {
    return {
      chassis: 0xfffaf0,
      chassisInset: 0xe7dcc5,
      graphite: 0x111827,
      graphiteSoft: 0x273244,
      steel: 0xbcc5cf,
      darkSteel: 0x4b5563,
      brass: 0xd19a3c,
      accent: 0xe07f1f,
      rubber: 0x080b10,
      backdropTop: p.bgTop,
      backdropBottom: p.bgBottom,
      backdropGlow: "rgba(255,255,255,0)",
      floor: 0xe8e8e4,
      rulerBg: p.bgTop,
      rulerInk: p.labelFg,
      rulerEdge: p.labelSub,
      panel: 0xfffdf5,
      rayBoost: 1.0,
    };
  }
  return {
    chassis: 0xe8e1cf,
    chassisInset: 0xc6bda8,
    graphite: 0x15181d,
    graphiteSoft: 0x252b34,
    steel: 0xaab2bd,
    darkSteel: 0x4d5560,
    brass: 0xd4a052,
    accent: 0xe8862a,
    rubber: 0x08090b,
    backdropTop: p.bgTop,
    backdropBottom: p.bgBottom,
    backdropGlow: "rgba(126,89,48,0.26)",
    floor: 0x0b0c0f,
    rulerBg: p.bgTop,
    rulerInk: p.labelFg,
    rulerEdge: p.labelSub,
    panel: 0xfff8e8,
    rayBoost: 1.4,
  };
}

function canvasTexture(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("当前环境不支持 2D Canvas，无法生成光学舞台程序化贴图");
  draw(g);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function makeRulerTexture(theme: Edu3DTheme) {
  const width = 2048;
  const height = 128;
  return canvasTexture(width, height, (g) => {
    // 真实光具座的浅色拉丝铝刻度带，深色蚀刻刻度，中心零位用主题焦点色。
    const bg = g.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, new T.Color(0xf5f2e9).getStyle());
    bg.addColorStop(0.5, new T.Color(0xdcd6c6).getStyle());
    bg.addColorStop(1, new T.Color(0xf1eee4).getStyle());
    g.fillStyle = bg;
    g.fillRect(0, 0, width, height);

    let seed = 0x9e3779b9;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    for (let i = 0; i < 420; i++) {
      const y = random() * height;
      const alpha = 0.02 + random() * 0.05;
      g.fillStyle = random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(96,92,82,${alpha})`;
      g.fillRect(0, y, width, 1);
    }
    g.fillStyle = "rgba(70,66,58,0.55)";
    g.fillRect(0, 0, width, 4);
    g.fillRect(0, height - 4, width, 4);
    g.fillStyle = "rgba(255,255,255,0.5)";
    g.fillRect(0, 4, width, 2);
    g.fillRect(0, height - 6, width, 2);

    const ink = new T.Color(0x2b2f36).getStyle();
    g.strokeStyle = ink;
    g.fillStyle = ink;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "700 22px ui-monospace, Consolas, monospace";
    for (const tick of makeRulerTicks(-OPTICS_BENCH.rulerHalfCm, OPTICS_BENCH.rulerHalfCm, 1, width)) {
      g.lineWidth = tick.major ? 2.8 : tick.mid ? 1.9 : 1.15;
      g.globalAlpha = tick.major ? 0.96 : tick.mid ? 0.82 : 0.68;
      g.beginPath();
      g.moveTo(tick.x, height - 4);
      g.lineTo(tick.x, height - tick.height);
      g.stroke();
      if (tick.label) {
        g.globalAlpha = 0.92;
        g.fillText(tick.label, tick.x, 47);
      }
    }
    g.globalAlpha = 1;
    g.fillStyle = EDU_3D_PALETTES[theme].focusCss;
    g.fillRect(width / 2 - 5, height - 45, 10, 39);
  });
}

function makeBackdropTexture(theme: Edu3DTheme) {
  const c = paletteFor(theme);
  return canvasTexture(512, 512, (g) => {
    const base = g.createLinearGradient(0, 0, 0, 512);
    base.addColorStop(0, c.backdropTop);
    base.addColorStop(0.58, c.backdropBottom);
    base.addColorStop(1, c.backdropBottom);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);

    const halo = g.createRadialGradient(256, 285, 12, 256, 285, 210);
    halo.addColorStop(0, c.backdropGlow);
    halo.addColorStop(0.48, theme === "dark" ? "rgba(82,64,43,0.12)" : "rgba(255,255,255,0.16)");
    halo.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, 512, 512);
    if (theme === "dark") {
      // 背景板下缘压暗：掠射角看到的板面读作深色摄影 Sweep 而非灰地面。
      const fade = g.createLinearGradient(0, 260, 0, 360);
      fade.addColorStop(0, "rgba(0,0,0,0)");
      fade.addColorStop(1, "rgba(0,0,0,0.94)");
      g.fillStyle = fade;
      g.fillRect(0, 260, 512, 100);
      g.fillStyle = "rgba(0,0,0,0.94)";
      g.fillRect(0, 360, 512, 152);
    }
  });
}

function makeFrostedTexture(theme: Edu3DTheme) {
  const c = paletteFor(theme);
  return canvasTexture(256, 256, (g) => {
    g.fillStyle = new T.Color(c.panel).getStyle();
    g.fillRect(0, 0, 256, 256);
    let seed = 0x5eed1234;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    for (let i = 0; i < 2600; i++) {
      const alpha = 0.025 + random() * 0.055;
      const value = random() > 0.5 ? 255 : 70;
      g.fillStyle = `rgba(${value},${value},${value},${alpha})`;
      g.fillRect(random() * 256, random() * 256, 1 + random() * 2, 1 + random() * 2);
    }
    const shade = g.createRadialGradient(128, 130, 20, 128, 130, 160);
    shade.addColorStop(0, "rgba(255,255,255,0.26)");
    shade.addColorStop(1, "rgba(90,86,78,0.18)");
    g.fillStyle = shade;
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = c.rulerEdge;
    g.globalAlpha = 0.34;
    g.lineWidth = 4;
    g.strokeRect(2, 2, 252, 252);
  });
}

function makeRadialTexture(stops: [number, string][], size = 256) {
  const tex = canvasTexture(size, size, (g) => {
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, 0.5, r, r, r);
    for (const [offset, color] of stops) grad.addColorStop(offset, color);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  });
  return tex;
}

export function createKnurledGeometry(teeth = 28, radius = 0.112, depth = 0.12, inner = 0.098) {
  const pts = makeKnurledProfile(teeth, radius, inner);
  const shape = new T.Shape();
  pts.forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, {
    depth,
    curveSegments: 1,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.008,
    bevelThickness: 0.008,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createOpticsMaterials(theme: Edu3DTheme): OpticsMaterials {
  const c = paletteFor(theme);
  const dark = theme === "dark";
  const chassis = applyProceduralMicroSurface(
    new T.MeshPhysicalMaterial({
      color: c.chassis,
      roughness: 0.52,
      metalness: 0.1,
      clearcoat: 0.06,
      clearcoatRoughness: 0.5,
      envMapIntensity: 0.35,
    }),
    16,
    0.075,
  );
  const chassisInset = applyProceduralMicroSurface(
    new T.MeshPhysicalMaterial({
      color: c.chassisInset,
      roughness: 0.56,
      metalness: 0.12,
      clearcoat: 0.04,
      envMapIntensity: 0.3,
    }),
    22,
    0.08,
  );
  const graphite = applyProceduralMicroSurface(
    new T.MeshPhysicalMaterial({
      color: c.graphite,
      roughness: 0.52,
      metalness: 0.4,
      clearcoat: 0.04,
      clearcoatRoughness: 0.5,
      envMapIntensity: 0.3,
    }),
    26,
    0.12,
  );
  const graphiteSoft = applyProceduralMicroSurface(
    new T.MeshPhysicalMaterial({
      color: c.graphiteSoft,
      roughness: 0.6,
      metalness: 0.35,
      clearcoat: 0.03,
      envMapIntensity: 0.28,
    }),
    36,
    0.1,
  );
  const steel = applyProceduralMicroSurface(
    new T.MeshPhysicalMaterial({
      color: c.steel,
      roughness: 0.52,
      metalness: 0.82,
      anisotropy: 0.25,
      envMapIntensity: 0.42,
    }),
    34,
    0.1,
  );
  const darkSteel = applyProceduralMicroSurface(
    new T.MeshPhysicalMaterial({
      color: c.darkSteel,
      roughness: 0.55,
      metalness: 0.68,
      anisotropy: 0.25,
      envMapIntensity: 0.36,
    }),
    28,
    0.11,
  );
  const brass = applyProceduralMicroSurface(
    new T.MeshPhysicalMaterial({
      color: c.brass,
      roughness: 0.42,
      metalness: 0.85,
      anisotropy: 0.25,
      envMapIntensity: 0.4,
    }),
    32,
    0.09,
  );
  const accent = applyProceduralMicroSurface(
    new T.MeshPhysicalMaterial({
      color: c.accent,
      roughness: 0.46,
      metalness: 0.15,
      clearcoat: 0.06,
      clearcoatRoughness: 0.5,
      envMapIntensity: 0.32,
      emissive: new T.Color(c.accent),
      emissiveIntensity: dark ? 0.18 : 0.05,
    }),
    24,
    0.08,
  );
  const rubber = applyProceduralMicroSurface(
    new T.MeshStandardMaterial({
      color: c.rubber,
      roughness: 0.82,
      metalness: 0.04,
    }),
    34,
    0.18,
  );
  const cable = new T.MeshStandardMaterial({ color: 0x090b0e, roughness: 0.7, metalness: 0.08 });
  const glass = new T.MeshPhysicalMaterial({
    color: dark ? 0xbfe0f2 : 0x9cc4dc,
    roughness: 0.3,
    metalness: 0,
    transparent: true,
    opacity: 0.22,
    envMapIntensity: 0.12,
    specularIntensity: 0.1,
    depthWrite: false,
  });
  const glassEdge = new T.MeshPhysicalMaterial({
    color: 0xc8e4f1,
    roughness: 0.3,
    metalness: 0,
    transparent: true,
    opacity: 0.45,
    envMapIntensity: 0.15,
    specularIntensity: 0.15,
    depthWrite: false,
  });
  const screenPanel = new T.MeshPhysicalMaterial({
    color: c.panel,
    map: makeFrostedTexture(theme),
    roughness: 0.68,
    metalness: 0.02,
    clearcoat: 0.04,
    clearcoatRoughness: 0.5,
    emissive: new T.Color(0xffdfaa),
    emissiveIntensity: dark ? 0.22 : 0.12,
    envMapIntensity: 0.3,
  });
  const screenFrame = applyProceduralMicroSurface(
    new T.MeshPhysicalMaterial({
      color: dark ? 0x2d2b29 : 0x3b3a37,
      roughness: 0.52,
      metalness: 0.45,
      clearcoat: 0.04,
      envMapIntensity: 0.3,
    }),
    30,
    0.12,
  );
  const shutter = new T.MeshPhysicalMaterial({
    color: 0x12151a,
    roughness: 0.7,
    metalness: 0.25,
    transparent: true,
    opacity: 0.92,
  });
  const ruler = new T.MeshStandardMaterial({
    map: makeRulerTexture(theme),
    roughness: 0.46,
    metalness: 0.3,
    envMapIntensity: 0.35,
  });
  const backdrop = new T.MeshBasicMaterial({
    map: makeBackdropTexture(theme),
    depthWrite: true,
    fog: false,
    toneMapped: false,
  });
  const floor = applyProceduralMicroSurface(
    new T.MeshPhysicalMaterial({
      color: c.floor,
      emissive: c.floor,
      emissiveIntensity: dark ? 0.1 : 0.06,
      roughness: dark ? 0.62 : 0.68,
      metalness: dark ? 0.25 : 0.04,
      clearcoat: dark ? 0 : 0.1,
      clearcoatRoughness: dark ? 0.4 : 0.5,
      envMapIntensity: dark ? 0.06 : 0.3,
    }),
    12,
    0.06,
  );
  const marker = new T.MeshBasicMaterial({
    color: new T.Color(theme === "dark" ? 0xffc266 : 0xb45309).multiplyScalar(c.rayBoost),
    transparent: true,
    opacity: 0.95,
    fog: false,
  });
  marker.userData.signal = true;
  // 像标记独立于焦点标记，离焦淡出时不影响 F/2F 读数。
  const imageMarker = new T.MeshBasicMaterial({
    color: new T.Color(theme === "dark" ? 0xffc266 : 0xb45309).multiplyScalar(c.rayBoost),
    transparent: true,
    opacity: 0.95,
    fog: false,
  });
  imageMarker.userData.signal = true;
  const sourceAmber = new T.MeshBasicMaterial({
    color: new T.Color(0xff9d2e).multiplyScalar(c.rayBoost),
    transparent: true,
    opacity: 0.98,
    fog: false,
  });
  sourceAmber.userData.signal = true;
  const sourceCore = new T.MeshBasicMaterial({
    color: new T.Color(0xfff2c2).multiplyScalar(c.rayBoost),
    transparent: true,
    opacity: 1,
    fog: false,
  });
  sourceCore.userData.signal = true;
  const glowTex = makeRadialTexture([
    [0, "rgba(255,248,220,1)"],
    [0.16, "rgba(255,190,80,0.95)"],
    [0.46, "rgba(255,144,28,0.42)"],
    [1, "rgba(255,120,0,0)"],
  ]);
  const screenGlow = new T.SpriteMaterial({
    map: glowTex,
    color: 0xffd28a,
    transparent: true,
    opacity: 0.76,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const blurTex = makeRadialTexture([
    [0, "rgba(255,236,190,0.95)"],
    [0.35, "rgba(255,214,140,0.55)"],
    [0.7, "rgba(255,190,100,0.2)"],
    [1, "rgba(255,180,80,0)"],
  ]);
  const screenBlur = new T.SpriteMaterial({
    map: blurTex,
    color: 0xffe2ae,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const sourceGlow = new T.SpriteMaterial({
    map: glowTex,
    color: 0xffb045,
    transparent: true,
    opacity: 0.42,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  return {
    chassis,
    chassisInset,
    graphite,
    graphiteSoft,
    steel,
    darkSteel,
    brass,
    accent,
    rubber,
    cable,
    glass,
    glassEdge,
    screenPanel,
    screenFrame,
    shutter,
    ruler,
    backdrop,
    floor,
    marker,
    imageMarker,
    sourceAmber,
    sourceCore,
    screenGlow,
    screenBlur,
    sourceGlow,
  };
}

export function createRoundedRectShape(width: number, height: number, radius: number) {
  const w = width / 2;
  const h = height / 2;
  const r = Math.min(radius, w, h);
  const s = new T.Shape();
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h);
  s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r);
  s.quadraticCurveTo(-w, -h, -w + r, -h);
  return s;
}

export function createBeveledBoxGeometry(width: number, height: number, depth: number, radius = 0.05, bevel = 0.025) {
  const b = Math.min(bevel, width * 0.22, height * 0.22, depth * 0.22);
  const shape = createRoundedRectShape(width - b * 2, height - b * 2, Math.max(0.008, radius - b));
  const geo = new T.ExtrudeGeometry(shape, {
    depth: Math.max(0.005, depth - b * 2),
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: b,
    bevelThickness: b,
    curveSegments: 4,
  });
  geo.translate(0, 0, -(depth - b * 2) / 2);
  geo.computeVertexNormals();
  return geo;
}
