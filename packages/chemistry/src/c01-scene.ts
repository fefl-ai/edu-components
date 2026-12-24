import * as T from "three";
import type { Build } from "./types.ts";

const pnum = (p: Record<string, number>, key: string, fallback: number) =>
  Number.isFinite(p[key]) ? p[key] : fallback;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

const standard = (
  color: number,
  roughness = 0.62,
  metalness = 0.08,
  extra: T.MeshStandardMaterialParameters = {},
) =>
  new T.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: 0.26,
    ...extra,
  });

const glassMaterial = (opacity = 0.2, tint = 0xe8f0f1) =>
  new T.MeshPhysicalMaterial({
    color: tint,
    roughness: 0.34,
    metalness: 0,
    clearcoat: 0.02,
    clearcoatRoughness: 0.55,
    envMapIntensity: 0.22,
    transparent: true,
    opacity,
    depthWrite: false,
    side: T.DoubleSide,
  });

function roundedShape(w: number, d: number, r: number) {
  const x = -w / 2;
  const y = -d / 2;
  const shape = new T.Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + d - r);
  shape.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  shape.lineTo(x + r, y + d);
  shape.quadraticCurveTo(x, y + d, x, y + d - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function roundedSlab(
  w: number,
  h: number,
  d: number,
  r: number,
  material: T.Material,
) {
  const geo = new T.ExtrudeGeometry(roundedShape(w, d, r), {
    depth: h,
    bevelEnabled: true,
    bevelSize: 0.028,
    bevelThickness: 0.028,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -h / 2);
  geo.rotateX(Math.PI / 2);
  return new T.Mesh(geo, material);
}

function cylinder(
  parent: T.Object3D,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
  segments = 28,
) {
  const mesh = new T.Mesh(
    new T.CylinderGeometry(radiusTop, radiusBottom, height, segments),
    material,
  );
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function sphere(
  parent: T.Object3D,
  radius: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new T.Mesh(new T.SphereGeometry(radius, 20, 14), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function torus(
  parent: T.Object3D,
  radius: number,
  tube: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new T.Mesh(new T.TorusGeometry(radius, tube, 10, 48), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export const build: Build = (root, bind) => {
  root.name = "c01-molecule-diffusion";

  const ivory = standard(0xe7dfcd, 0.72, 0.04);
  const ivoryEdge = standard(0xd6cdbb, 0.72, 0.05);
  const graphite = standard(0x252a30, 0.58, 0.24);
  const rubber = standard(0x171a1e, 0.86, 0.02);
  const brass = standard(0xb88a4c, 0.5, 0.56);
  const amber = glassMaterial(0.5, 0xb35c19);
  const amberDark = glassMaterial(0.64, 0x7f3610);
  const clearGlass = glassMaterial(0.18);
  const glassRim = glassMaterial(0.42, 0xdfe8e8);
  const clearLiquid = new T.MeshPhysicalMaterial({
    color: 0xbad6df,
    roughness: 0.4,
    metalness: 0,
    clearcoat: 0.02,
    envMapIntensity: 0.2,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const roseLiquid = new T.MeshPhysicalMaterial({
    color: 0xf2dce4,
    roughness: 0.38,
    metalness: 0,
    clearcoat: 0.02,
    envMapIntensity: 0.2,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  const base = roundedSlab(7.4, 0.34, 2.95, 0.18, ivory);
  base.position.y = 0.25;
  root.add(base);
  const lowerTrim = roundedSlab(7.16, 0.08, 2.74, 0.16, ivoryEdge);
  lowerTrim.position.y = 0.07;
  root.add(lowerTrim);
  const amberStrip = new T.Mesh(
    new T.BoxGeometry(2.9, 0.035, 0.04),
    standard(0xc77b26, 0.48, 0.26),
  );
  amberStrip.position.set(0, 0.25, 1.49);
  root.add(amberStrip);

  for (const x of [-3.18, 3.18]) {
    for (const z of [-1.05, 1.05]) {
      cylinder(root, 0.22, 0.22, 0.12, rubber, x, 0.06, z, 20);
    }
  }

  for (const x of [-3.18, 3.18]) {
    cylinder(root, 0.25, 0.29, 0.08, brass, x, 0.46, -0.82, 24);
    cylinder(root, 0.08, 0.09, 3.52, graphite, x, 2.22, -0.82, 24);
    const clampBlock = roundedSlab(0.38, 0.34, 0.34, 0.07, graphite);
    clampBlock.position.set(x, 3.82, -0.82);
    root.add(clampBlock);
  }
  const rail = cylinder(root, 0.055, 0.055, 6.46, brass, 0, 3.82, -0.82, 24);
  rail.rotation.z = Math.PI / 2;
  const tempKnob = cylinder(
    root,
    0.18,
    0.18,
    0.16,
    brass,
    3.47,
    3.82,
    -0.82,
    24,
  );
  tempKnob.rotation.z = Math.PI / 2;
  for (const dx of [-0.05, 0.05]) {
    const ring = torus(root, 0.18, 0.018, brass, 0, 0, 0);
    ring.rotation.set(0, Math.PI / 2, 0);
    ring.position.set(3.47 + dx, 3.82, -0.82);
  }
  cylinder(root, 0.16, 0.16, 0.14, brass, -3.45, 3.82, -0.82, 24).rotation.z =
    Math.PI / 2;

  const dome = new T.Group();
  dome.position.set(0, 0.43, 0);
  root.add(dome);
  const domeProfile = [
    [1.72, 0],
    [1.76, 0.12],
    [1.73, 0.38],
    [1.67, 1.2],
    [1.52, 1.82],
    [1.28, 2.25],
    [0.94, 2.48],
    [0.46, 2.57],
    [0, 2.59],
  ].map(([radius, y]) => new T.Vector2(radius, y));
  const domeShell = new T.Mesh(
    new T.LatheGeometry(domeProfile, 72),
    clearGlass,
  );
  domeShell.renderOrder = 3;
  dome.add(domeShell);
  const domeFoot = torus(dome, 1.75, 0.045, glassRim, 0, 0.015, 0);
  torus(dome, 0.92, 0.032, glassRim, 0, 2.48, 0).renderOrder = 4;
  const domeCap = cylinder(dome, 0.35, 0.42, 0.09, glassRim, 0, 2.62, 0, 32);

  function makeBeaker(liquidMaterial: T.Material, side: number) {
    const group = new T.Group();
    const wall = new T.Mesh(
      new T.LatheGeometry([
        [0.5, 0.02], [0.518, 0.035], [0.52, 0.065], [0.52, 1.08],
        [0.525, 1.16], [0.55, 1.215], [0.55, 1.235], [0.524, 1.235],
        [0.498, 1.16], [0.49, 1.08], [0.49, 0.075], [0.47, 0.055],
      ].map(([r,y]) => new T.Vector2(r,y)), 64),
      clearGlass,
    );
    // Pull the lip and both wall surfaces together, away from the other cup.
    function formSpout(geometry: T.BufferGeometry, rim = false) {
      const pos = geometry.getAttribute("position");
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        const lift = rim ? 1 : T.MathUtils.smoothstep(pos.getY(i), 1.08, 1.22);
        const tip = Math.pow(Math.max(0, side * x / Math.hypot(x, rim ? pos.getY(i) : z)), 36) * lift;
        pos.setXY(i, x + side * tip * 0.115, pos.getY(i) + (rim ? 0 : tip * 0.025));
        if (rim) pos.setZ(i, z - tip * 0.025);
      }
      geometry.computeVertexNormals();
    }
    formSpout(wall.geometry);
    wall.renderOrder = 2;
    group.add(wall);
    const bottom = new T.Mesh(
      new T.CylinderGeometry(0.5, 0.52, 0.055, 36),
      glassRim,
    );
    bottom.position.y = 0.025;
    group.add(bottom);
    const rim = torus(group, 0.537, 0.019, glassRim, 0, 1.23, 0);
    formSpout(rim.geometry, true);
    rim.renderOrder = 4;
    const liquid = new T.Mesh(
      new T.LatheGeometry([
        [0, -0.5], [0.47, -0.5], [0.488, -0.47], [0.488, 0.53],
        [0.476, 0.51], [0.45, 0.5], [0, 0.5],
      ].map(([r,y]) => new T.Vector2(r,y)), 48),
      liquidMaterial,
    );
    liquid.name = side < 0 ? "ammonia-fill" : "indicator-fill";
    liquid.renderOrder = 1;
    group.add(liquid);
    const bottomRing = torus(group, 0.455, 0.02, glassRim, 0, 0.062, 0);
    bottomRing.renderOrder = 3;
    root.add(group);
    return { group, liquid };
  }

  const leftBeaker = makeBeaker(clearLiquid, -1);
  const rightBeaker = makeBeaker(roseLiquid, 1);
  leftBeaker.group.position.set(-0.68, 0.43, 0.18);
  rightBeaker.group.position.set(0.68, 0.43, 0.18);

  const particleGeo = new T.SphereGeometry(0.027, 8, 6);
  const particleMat = new T.MeshBasicMaterial({
    color: 0xff982e,
    toneMapped: false,
  });
  particleMat.userData.signal = true;
  const particles: T.Mesh[] = [];
  const particleSeeds = Array.from({ length: 60 }, (_, i) => ({
    angle: ((i * 137.5) % 360) * (Math.PI / 180),
    radius: 0.25 + (((i * 29) % 100) / 100) * 1.23,
    y: 0.88 + (((i * 47) % 100) / 100) * 1.36,
    speed: 0.55 + (((i * 71) % 100) / 100) * 0.75,
  }));
  for (let i = 0; i < particleSeeds.length; i++) {
    const p = new T.Mesh(particleGeo, particleMat);
    p.scale.setScalar(0.78 + ((i * 13) % 7) * 0.055);
    root.add(p);
    particles.push(p);
  }

  const bottle = new T.Group();
  bottle.position.set(3.02, 0.4, 0.68);
  root.add(bottle);
  cylinder(bottle, 0.36, 0.39, 0.9, amber, 0, 0.47, 0, 28);
  cylinder(bottle, 0.34, 0.36, 0.06, amberDark, 0, 0.05, 0, 28);
  const shoulder = sphere(bottle, 0.365, amber, 0, 0.98, 0);
  shoulder.scale.set(1, 0.62, 1);
  cylinder(bottle, 0.16, 0.18, 0.27, amberDark, 0, 1.27, 0, 24);
  cylinder(bottle, 0.25, 0.29, 0.58, amberDark, 0, 0.48, 0, 28);
  cylinder(bottle, 0.19, 0.19, 0.13, brass, 0, 1.45, 0, 28);
  const bulb = sphere(bottle, 0.145, rubber, 0, 1.72, 0);
  bulb.scale.set(1, 1.32, 1);
  cylinder(bottle, 0.04, 0.055, 0.92, glassRim, 0, 1.01, 0, 16);
  const bottleRim = torus(bottle, 0.19, 0.018, brass, 0, 1.5, 0);
  bottleRim.renderOrder = 3;

  bind(dome, "covered");
  bind(bottle, "volume");
  bind(leftBeaker.group, "volume");
  bind(rightBeaker.group, "distance");
  bind(tempKnob, "temp");

  const pale = new T.Color(0xc6dce2);
  const rose = new T.Color(0xcb3d72);

  return (p, t, values) => {
    const temp = clamp(pnum(p, "temp", 25), 10, 45);
    const distance = clamp(pnum(p, "distance", 4), 1, 8);
    const covered = pnum(p, "covered", 1) >= 0.5;
    const volume = clamp(values.effectiveVolume ?? pnum(p, "volume", 1), 0, 2);
    const pink = clamp(values.pink ?? 0, 0, 1);
    const progress = clamp(values.progress ?? 0, 0, 1);
    const tempFactor = ((temp + 273.15) / 298.15) ** 1.5;

    const separation = 1.12 + (distance - 1) * 0.08;
    leftBeaker.group.position.x = -separation / 2;
    rightBeaker.group.position.x = separation / 2;

    dome.position.set(
      covered ? 0 : -1.42,
      covered ? 0.43 : 1.1,
      covered ? 0 : 0.12,
    );
    dome.rotation.z = covered ? 0 : -0.07;
    domeFoot.scale.setScalar(covered ? 1 : 0.94);
    domeCap.position.y = covered ? 2.62 : 2.58;

    const leftHeight = volume * 0.42;
    leftBeaker.liquid.visible = volume > 0;
    leftBeaker.liquid.scale.y = leftHeight;
    leftBeaker.liquid.position.y = 0.06 + leftHeight / 2;
    const rightHeight = 0.44;
    rightBeaker.liquid.scale.y = rightHeight;
    rightBeaker.liquid.position.y = 0.06 + rightHeight / 2;
    roseLiquid.color.copy(pale).lerp(rose, pink);
    roseLiquid.opacity = 0.28 + pink * 0.48;
    roseLiquid.emissive.copy(rose).multiplyScalar(pink * 0.12);
    roseLiquid.emissiveIntensity = 0.35;

    const insideRatio = clamp(
      (values.insideParticles ?? 60) / (values.particleTotal ?? 120),
      0,
      1,
    );
    const phaseBase = t * (2.1 + tempFactor * 1.2);
    particles.forEach((particle, i) => {
      const seed = particleSeeds[i];
      particle.visible = volume > 0 && (i + 0.5) / particleSeeds.length <= insideRatio;
      if (!particle.visible) return;
      const drift = phaseBase * seed.speed * (0.45 + progress * 0.75);
      const angle = seed.angle + drift * 0.12;
      const radius = seed.radius * (1 - progress * 0.08);
      const gather =
        progress *
        0.24 *
        clamp(1 - Math.abs(i / particles.length - 0.55), 0, 1);
      particle.position.set(
        Math.cos(angle) * radius * (1 - gather) + gather * 0.2,
        seed.y + Math.sin(t * Math.PI * 2 + i * 0.7) * 0.055,
        Math.sin(angle) * radius * 0.72,
      );
    });

    tempKnob.rotation.x = (temp - 10) * 0.11;
    dome.rotation.y = covered ? 0 : 0.04;
    domeShell.scale.y = covered ? 1 : 0.985;
  };
};
