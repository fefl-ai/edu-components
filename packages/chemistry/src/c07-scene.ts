import * as T from "three";
import type { Build } from "./types.ts";

const pnum = (p: Record<string, number>, key: string, fallback: number) =>
  Number.isFinite(p[key]) ? p[key] : fallback;

const clampValue = (v: number, lo: number, hi: number) =>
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
    envMapIntensity: 0.27,
    ...extra,
  });

const glassMaterial = (opacity = 0.2, tint = 0xe8eff0) =>
  new T.MeshPhysicalMaterial({
    color: tint,
    roughness: 0.33,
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
    bevelSize: 0.025,
    bevelThickness: 0.025,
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
  arc = Math.PI * 2,
) {
  const mesh = new T.Mesh(
    new T.TorusGeometry(radius, tube, 10, 40, arc),
    material,
  );
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function rodBetween(
  parent: T.Object3D,
  a: T.Vector3,
  b: T.Vector3,
  radius: number,
  material: T.Material,
) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  const mesh = new T.Mesh(
    new T.CylinderGeometry(radius, radius, len, 20),
    material,
  );
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
  return mesh;
}

export const build: Build = (root, bind) => {
  root.name = "c07-neutralization-indicator";

  const ivory = standard(0xe7dfce, 0.72, 0.04);
  const ivoryLight = standard(0xeee8da, 0.7, 0.03);
  const recess = standard(0xd4ccba, 0.76, 0.02);
  const graphite = standard(0x24282d, 0.55, 0.26);
  const rubber = standard(0x171a1d, 0.86, 0.02);
  const brass = standard(0xb98b4b, 0.48, 0.58);
  const amber = standard(0xd08122, 0.5, 0.22);
  const glass = glassMaterial(0.17);
  const glassRim = glassMaterial(0.42, 0xdfe9ea);
  const bulb = standard(0xd46f30, 0.72, 0.02);
  const dropMat = glassMaterial(0.58, 0xe6f1f3);

  const base = roundedSlab(7.5, 0.36, 3.05, 0.2, ivory);
  base.position.y = 0.26;
  root.add(base);
  const baseLower = roundedSlab(
    7.24,
    0.08,
    2.82,
    0.18,
    standard(0xd6cebd, 0.75, 0.03),
  );
  baseLower.position.y = 0.07;
  root.add(baseLower);
  const amberLine = new T.Mesh(new T.BoxGeometry(7.02, 0.045, 0.035), amber);
  amberLine.position.set(0, 0.155, 1.515);
  root.add(amberLine);
  for (const x of [-3.18, 3.18]) {
    for (const z of [-1.08, 1.08]) {
      cylinder(root, 0.22, 0.22, 0.12, rubber, x, 0.06, z, 20);
    }
  }

  const trayRim = roundedSlab(6.72, 0.09, 2.38, 0.22, ivoryLight);
  trayRim.position.set(0, 0.49, 0.05);
  root.add(trayRim);
  const trayFloor = roundedSlab(6.16, 0.035, 1.86, 0.16, recess);
  trayFloor.position.set(0, 0.548, 0.05);
  root.add(trayFloor);

  const guard = roundedSlab(6.0, 2.62, 0.05, 0.15, glass);
  guard.position.set(0, 1.88, -1.16);
  guard.renderOrder = 3;
  root.add(guard);
  for (const x of [-2.74, 2.74]) {
    const bracket = roundedSlab(0.28, 0.46, 0.24, 0.06, graphite);
    bracket.position.set(x, 0.79, -1.08);
    root.add(bracket);
    sphere(root, 0.055, brass, x, 0.93, -0.94);
    sphere(root, 0.055, brass, x, 0.75, -0.94);
  }

  cylinder(root, 0.43, 0.45, 0.12, graphite, -2.05, 0.635, -0.56, 32);
  cylinder(root, 0.085, 0.095, 3.55, graphite, -2.05, 2.33, -0.56, 28);
  sphere(root, 0.055, brass, -2.25, 0.74, -0.5);
  sphere(root, 0.055, brass, -1.85, 0.74, -0.5);

  const poleCollar = roundedSlab(0.38, 0.32, 0.35, 0.07, graphite);
  poleCollar.position.set(-2.05, 3.34, -0.56);
  root.add(poleCollar);
  const knob = cylinder(root, 0.17, 0.17, 0.16, brass, -2.32, 3.34, -0.56, 28);
  knob.rotation.z = Math.PI / 2;
  const knobRing = torus(root, 0.17, 0.018, brass, 0, 0, 0);
  knobRing.rotation.set(0, Math.PI / 2, 0);
  knobRing.position.set(-2.25, 3.34, -0.56);

  const dropper = new T.Group();
  root.add(dropper);
  const rodEnd = new T.Vector3(0.24, 3.34, -0.16);
  rodBetween(root, new T.Vector3(-2.0, 3.34, -0.48), rodEnd, 0.052, graphite);
  const clampBlock = roundedSlab(0.46, 0.23, 0.24, 0.055, brass);
  clampBlock.position.set(0.18, 3.34, -0.16);
  root.add(clampBlock);
  sphere(root, 0.04, brass, 0.02, 3.34, -0.02);
  sphere(root, 0.04, brass, 0.34, 3.34, -0.02);

  cylinder(dropper, 0.075, 0.075, 0.7, glassRim, 0.25, 3.16, 0.02, 24);
  cylinder(dropper, 0.075, 0.025, 0.32, glassRim, 0.25, 2.65, 0.02, 24);
  cylinder(
    dropper,
    0.044,
    0.044,
    0.46,
    glassMaterial(0.5, 0xc78c58),
    0.25,
    2.92,
    0.02,
    20,
  );
  cylinder(dropper, 0.13, 0.13, 0.16, bulb, 0.25, 3.57, 0.02, 28);
  const rubberBulb = sphere(dropper, 0.155, bulb, 0.25, 3.84, 0.02);
  rubberBulb.scale.set(1, 1.22, 1);
  const dropperRim = torus(dropper, 0.13, 0.018, bulb, 0, 3.61, 0);
  dropperRim.position.set(0.25, 3.65, 0.02);

  const droplets = [0, 1, 2].map((i) => {
    const droplet = sphere(dropper, 0.048, dropMat, 0.25, 2.43, 0.02);
    droplet.scale.set(0.84, 1.28, 0.84);
    droplet.renderOrder = 5;
    droplet.userData.phase = i / 3;
    return droplet;
  });

  const beaker = new T.Group();
  beaker.position.set(0.28, 0.565, 0.18);
  root.add(beaker);
  const beakerWall = new T.Mesh(
    new T.CylinderGeometry(0.73, 0.68, 1.58, 40, 1, true),
    glass,
  );
  beakerWall.position.y = 0.79;
  beakerWall.renderOrder = 2;
  beaker.add(beakerWall);
  const beakerBottom = new T.Mesh(
    new T.CylinderGeometry(0.66, 0.68, 0.055, 40),
    glassRim,
  );
  beakerBottom.position.y = 0.028;
  beaker.add(beakerBottom);
  const beakerRim = torus(beaker, 0.73, 0.038, glassRim, 0, 1.58, 0);
  beakerRim.renderOrder = 4;
  const beakerFoot = torus(beaker, 0.58, 0.02, glassRim, 0, 0.07, 0);
  beakerFoot.renderOrder = 3;

  const liquidMat = new T.MeshPhysicalMaterial({
    color: 0xd93373,
    roughness: 0.38,
    metalness: 0,
    clearcoat: 0.02,
    envMapIntensity: 0.2,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const liquid = new T.Mesh(
    new T.CylinderGeometry(0.64, 0.61, 1, 36),
    liquidMat,
  );
  liquid.renderOrder = 1;
  beaker.add(liquid);

  const swirlMat = new T.MeshBasicMaterial({
    color: 0xffd4df,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    toneMapped: false,
  });
  swirlMat.userData.signal = true;
  const swirls = [0.46, 0.76, 1.04].map((y, i) => {
    const swirl = torus(
      beaker,
      0.21 + i * 0.08,
      0.012,
      swirlMat,
      0,
      y,
      0.02,
      Math.PI * 1.55,
    );
    swirl.rotation.z = i * 0.8;
    return swirl;
  });

  const stirRod = new T.Group();
  const stirGlass = cylinder(stirRod, 0.035, 0.035, 2.0, glassRim, 0, 0, 0, 20);
  stirGlass.renderOrder = 5;
  sphere(stirRod, 0.04, glassRim, 0, 1.0, 0);
  sphere(stirRod, 0.04, glassRim, 0, -1.0, 0);
  stirRod.position.set(0.72, 1.93, 0.44);
  stirRod.rotation.set(0.08, 0, -0.32);
  root.add(stirRod);

  bind(dropper, "dropper");
  bind(droplets[0], "drops");
  bind(beaker, "baseVolume");
  bind(stirRod, "mixed");
  bind(knob, "acidConc");
  bind(guard, "baseConc");

  const pale = new T.Color(0xdde7e8);
  const rose = new T.Color(0xd52f72);
  const swirlRose = new T.Color(0xffd3df);

  return (p, t, values) => {
    const pink = clampValue(values.pink ?? 1, 0, 1);
    const mixed = (values.mixed ?? pnum(p, "mixed", 0)) >= 0.5;
    const dropperOn = pnum(p, "dropper", 1) >= 0.5;
    const drops = pnum(p, "drops", 0);
    const baseVolume = clampValue(pnum(p, "baseVolume", 40), 20, 60);
    const effectiveDrops = clampValue(values.effectiveDrops ?? drops, 0, 80);
    const acidConc = clampValue(pnum(p, "acidConc", 0.2), 0.05, 0.4);
    const baseConc = clampValue(pnum(p, "baseConc", 0.2), 0.05, 0.4);

    dropper.position.x = dropperOn ? 0 : 0.62;
    dropper.position.z = dropperOn ? 0 : 0.22;
    dropper.rotation.z = dropperOn ? 0 : -0.08;
    const liquidHeight = clampValue(
      0.56 + (baseVolume / 60) * 0.26 + (effectiveDrops / 80) * 0.18,
      0.48,
      1.08,
    );
    liquid.scale.y = liquidHeight;
    liquid.position.y = 0.06 + liquidHeight / 2;
    const liquidTopY = beaker.position.y + liquid.position.y + liquidHeight / 2;
    const dropStartY = 2.49;
    const dropEndY = liquidTopY + 0.035;
    droplets.forEach((droplet) => {
      const offset = Number(droplet.userData.phase) || 0;
      const phase = (t * 5 + offset) % 1;
      droplet.visible = dropperOn && drops > 0 && t < 0.985;
      droplet.position.y =
        dropStartY - phase * Math.max(0.18, dropStartY - dropEndY);
      droplet.scale.set(
        0.82 - phase * 0.1,
        1.14 + (1 - phase) * 0.2,
        0.82 - phase * 0.1,
      );
    });
    liquidMat.color.copy(pale).lerp(rose, pink);
    liquidMat.opacity = 0.25 + pink * 0.52;
    liquidMat.emissive.copy(rose).multiplyScalar(pink * 0.12);
    liquidMat.emissiveIntensity = 0.4;

    swirls.forEach((swirl, i) => {
      swirl.visible = pink > 0.04;
      swirl.position.y = 0.24 + i * 0.24 + Math.sin(t * Math.PI * 2 + i) * 0.04;
      swirl.rotation.z = i * 0.8 + t * (mixed ? 2.6 : 0.35);
      swirl.scale.setScalar(
        (mixed ? 1.08 : 0.92) + Math.sin(t * Math.PI * 2 + i) * 0.05,
      );
    });
    swirlMat.color.copy(swirlRose).lerp(rose, 1 - pink);
    swirlMat.opacity = pink * (mixed ? 0.34 : 0.18);

    stirRod.rotation.z =
      -0.32 + (mixed ? Math.sin(t * Math.PI * 2) * 0.065 : 0);
    stirRod.rotation.x = 0.08 + (mixed ? Math.cos(t * Math.PI * 2) * 0.035 : 0);
    stirRod.position.x = 0.72 + (mixed ? Math.sin(t * Math.PI * 2) * 0.035 : 0);

    knob.rotation.x = (acidConc - 0.05) * 3.2;
    knobRing.position.x = -2.25 + (acidConc - 0.2) * 0.04;
    guard.position.z = -1.16 + (baseConc - 0.2) * 0.03;
    beaker.scale.y = 1 + (baseVolume - 40) * 0.0006;
    rubberBulb.scale.y = 1.22 + Math.sin(t * Math.PI * 2) * 0.015;
  };
};
