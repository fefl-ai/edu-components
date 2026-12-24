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
  const acidFill = glassMaterial(0.5, 0xc78c58);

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
  const dropperRail = rodBetween(
    root,
    new T.Vector3(-2.0, 3.34, -0.48),
    new T.Vector3(1.48, 3.34, -0.16),
    0.052,
    graphite,
  );
  dropperRail.name = "c07-dropper-rail";
  const clampBlock = roundedSlab(0.46, 0.23, 0.24, 0.055, brass);
  clampBlock.position.set(0.18, 3.34, -0.16);
  clampBlock.name = "c07-dropper-clamp";
  root.add(clampBlock);
  const clampBoltA = sphere(root, 0.04, brass, 0.02, 3.34, -0.02);
  const clampBoltB = sphere(root, 0.04, brass, 0.34, 3.34, -0.02);
  const dockArm = rodBetween(
    root,
    new T.Vector3(1.27, 3.34, -0.16),
    new T.Vector3(1.27, 3.34, 0.02),
    0.028,
    brass,
  );
  dockArm.name = "c07-dropper-dock-arm";
  const dropperDock = torus(root, 0.105, 0.018, brass, 1.27, 3.28, 0.02);
  dropperDock.name = "c07-dropper-dock";

  const dropperBarrel = cylinder(
    dropper,
    0.075,
    0.075,
    0.7,
    glassRim,
    0.25,
    3.16,
    0.02,
    24,
  );
  dropperBarrel.name = "c07-dropper-barrel";
  const dropperTip = cylinder(
    dropper,
    0.075,
    0.025,
    0.32,
    glassRim,
    0.25,
    2.65,
    0.02,
    24,
  );
  dropperTip.name = "c07-dropper-tip-cone";
  const dropperTipPoint = new T.Object3D();
  dropperTipPoint.name = "c07-dropper-tip";
  dropperTipPoint.position.set(0.25, 2.47, 0.02);
  dropper.add(dropperTipPoint);
  const acidColumn = cylinder(
    dropper,
    0.044,
    0.044,
    0.46,
    acidFill,
    0.25,
    2.92,
    0.02,
    20,
  );
  acidColumn.name = "c07-dropper-acid";
  const bulbCollar = cylinder(
    dropper,
    0.13,
    0.13,
    0.16,
    bulb,
    0.25,
    3.57,
    0.02,
    28,
  );
  bulbCollar.name = "c07-dropper-collar";
  const rubberBulb = sphere(dropper, 0.155, bulb, 0.25, 3.84, 0.02);
  rubberBulb.scale.set(1, 1.22, 1);
  rubberBulb.name = "c07-dropper-bulb";
  const dropperRim = torus(dropper, 0.13, 0.018, bulb, 0, 3.61, 0);
  dropperRim.position.set(0.25, 3.65, 0.02);
  const pendant = sphere(dropper, 0.035, dropMat, 0.25, 2.43, 0.02);
  pendant.name = "c07-dropper-pendant";
  pendant.scale.set(0.78, 1.18, 0.78);
  pendant.renderOrder = 5;
  pendant.visible = false;

  const droplets = [0, 1, 2].map((i) => {
    const droplet = sphere(dropper, 0.048, dropMat, 0.25, 2.43, 0.02);
    droplet.name = `c07-droplet-${i}`;
    droplet.scale.set(0.84, 1.28, 0.84);
    droplet.renderOrder = 5;
    droplet.userData.phase = i / 3;
    return droplet;
  });

  const beaker = new T.Group();
  beaker.position.set(0.28, 0.565, 0.18);
  root.add(beaker);
  const beakerProfile: [number, number][] = [
    [0.008, 0.012],
    [0.48, 0.012],
    [0.61, 0.035],
    [0.665, 0.075],
    [0.68, 0.17],
    [0.68, 1.47],
    [0.695, 1.545],
    [0.73, 1.58],
    [0.708, 1.59],
    [0.676, 1.54],
    [0.655, 1.465],
    [0.655, 0.16],
    [0.62, 0.095],
    [0.47, 0.055],
    [0.008, 0.055],
  ];
  const beakerWall = new T.Mesh(
    new T.LatheGeometry(
      beakerProfile.map(([radius, y]) => new T.Vector2(radius, y)),
      48,
    ),
    glass,
  );
  const wallPosition = beakerWall.geometry.getAttribute("position");
  for (let i = 0; i < wallPosition.count; i++) {
    const x = wallPosition.getX(i);
    const y = wallPosition.getY(i);
    const z = wallPosition.getZ(i);
    const radial = Math.hypot(x, z);
    if (radial < 0.001) continue;
    const towardSpout = Math.max(0, -x / radial);
    const lift = T.MathUtils.smoothstep(y, 1.34, 1.59);
    const tip = Math.pow(towardSpout, 30) * lift;
    wallPosition.setXYZ(
      i,
      x - tip * 0.15,
      y + tip * 0.022,
      z * (1 - tip * 0.26),
    );
  }
  wallPosition.needsUpdate = true;
  beakerWall.geometry.computeVertexNormals();
  beakerWall.name = "c07-beaker-wall";
  beakerWall.renderOrder = 2;
  beaker.add(beakerWall);
  const beakerRim = torus(beaker, 0.73, 0.038, glassRim, 0, 1.58, 0);
  beakerRim.name = "c07-beaker-rim";
  beakerRim.renderOrder = 4;
  const beakerFoot = torus(beaker, 0.58, 0.02, glassRim, 0, 0.07, 0);
  beakerFoot.name = "c07-beaker-foot";
  beakerFoot.renderOrder = 3;
  const beakerSpout = new T.Mesh(
    new T.TubeGeometry(
      new T.QuadraticBezierCurve3(
        new T.Vector3(-0.69, 1.46, -0.12),
        new T.Vector3(-0.82, 1.53, 0),
        new T.Vector3(-0.7, 1.57, 0.12),
      ),
      14,
      0.025,
      8,
      false,
    ),
    glassRim,
  );
  beakerSpout.name = "c07-beaker-spout";
  beakerSpout.renderOrder = 4;
  beaker.add(beakerSpout);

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
  liquid.name = "c07-liquid";
  liquid.renderOrder = 1;
  beaker.add(liquid);
  const liquidMeniscus = torus(beaker, 0.638, 0.012, dropMat, 0, 0.8, 0);
  liquidMeniscus.name = "c07-liquid-meniscus";
  liquidMeniscus.renderOrder = 3;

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
    swirl.name = `c07-swirl-${i}`;
    return swirl;
  });
  const plumeMat = new T.MeshBasicMaterial({
    color: 0xffc2d5,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    toneMapped: false,
  });
  const unmixedPlume = new T.Group();
  unmixedPlume.name = "c07-unmixed-plume";
  unmixedPlume.position.set(0.02, 0.18, 0.02);
  beaker.add(unmixedPlume);
  const plumeArcs = [0.055, 0.105, 0.155].map((radius, i) => {
    const arc = torus(
      unmixedPlume,
      radius,
      0.009,
      plumeMat,
      0,
      0.18 + i * 0.22,
      0,
      Math.PI * 1.25,
    );
    arc.rotation.z = i * 0.85;
    return arc;
  });
  unmixedPlume.visible = false;

  const stirRod = new T.Group();
  stirRod.name = "c07-stir-rod";
  const stirGlass = cylinder(stirRod, 0.035, 0.035, 2.0, glassRim, 0, 0, 0, 20);
  stirGlass.renderOrder = 5;
  sphere(stirRod, 0.04, glassRim, 0, 1.0, 0);
  sphere(stirRod, 0.04, glassRim, 0, -1.0, 0);
  stirRod.position.set(0.72, 1.93, 0.44);
  stirRod.rotation.set(0.08, 0, -0.32);
  root.add(stirRod);

  const stateDefs = [
    { key: "base", state: 1, color: 0xe04a7a },
    { key: "neutral", state: 0, color: 0x39ad96 },
    { key: "acid", state: -1, color: 0x5b9bd5 },
  ];
  const statePips = stateDefs.map((item, i) => {
    const material = new T.MeshStandardMaterial({
      color: item.color,
      emissive: item.color,
      emissiveIntensity: 0.05,
      roughness: 0.32,
      metalness: 0.18,
    });
    const pip = sphere(root, 0.055, material, 3.08 + i * 0.17, 0.31, 1.51);
    pip.name = `c07-state-${item.key}`;
    pip.userData.state = item.state;
    return { pip, material, color: new T.Color(item.color), state: item.state };
  });

  bind(dropper, "dropper");
  bind(droplets[0], "drops");
  bind(beaker, "baseVolume");
  bind(stirRod, "mixed");
  bind(knob, "acidConc");
  bind(guard, "baseConc");

  const pale = new T.Color(0xc6dce2);
  const rose = new T.Color(0xd52f72);
  const swirlRose = new T.Color(0xffd3df);

  return (p, t, values) => {
    const pink = clampValue(values.pink ?? 1, 0, 1);
    const mixed = (values.mixed ?? pnum(p, "mixed", 0)) >= 0.5;
    const dropperOn = pnum(p, "dropper", 1) >= 0.5;
    const drops = clampValue(pnum(p, "drops", 0), 0, 80);
    const baseVolume = clampValue(pnum(p, "baseVolume", 40), 20, 60);
    const effectiveDrops = clampValue(values.effectiveDrops ?? drops, 0, 80);
    const acidConc = clampValue(pnum(p, "acidConc", 0.2), 0.05, 0.4);
    const baseConc = clampValue(pnum(p, "baseConc", 0.2), 0.05, 0.4);
    const state = Math.round(values.state ?? (pink > 0 ? 1 : 0));
    const hasPendingDrop =
      dropperOn && drops > 0 && effectiveDrops < Math.round(drops);

    const dropperOffset = dropperOn ? 0 : 1.02;
    dropper.position.set(dropperOffset, 0, 0);
    dropper.rotation.z = 0;
    clampBlock.position.x = 0.18 + dropperOffset;
    clampBoltA.position.x = 0.02 + dropperOffset;
    clampBoltB.position.x = 0.34 + dropperOffset;
    const liquidHeight = clampValue(
      0.56 + (baseVolume / 60) * 0.26 + (effectiveDrops / 80) * 0.18,
      0.48,
      1.08,
    );
    const beakerScale = 1 + (baseVolume - 40) * 0.0006;
    beaker.scale.y = beakerScale;
    liquid.scale.y = liquidHeight;
    liquid.position.y = 0.06 + liquidHeight / 2;
    liquidMeniscus.position.y = 0.06 + liquidHeight;
    const liquidTopY =
      beaker.position.y +
      (liquid.position.y + liquidHeight / 2) * beakerScale;
    const dropStartY = 2.49;
    const dropEndY = liquidTopY + 0.035;
    pendant.visible = hasPendingDrop && t < 0.995;
    if (pendant.visible) {
      pendant.scale.set(
        0.72 + Math.sin(t * Math.PI * 2) * 0.06,
        1.08 + Math.sin(t * Math.PI * 2) * 0.08,
        0.72 + Math.sin(t * Math.PI * 2) * 0.06,
      );
    }
    droplets.forEach((droplet) => {
      const offset = Number(droplet.userData.phase) || 0;
      const phase = (t * 5 + offset) % 1;
      droplet.visible =
        hasPendingDrop && effectiveDrops > 0 && t > 0.001 && t < 0.985;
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
    swirlMat.opacity = pink * (mixed ? 0.36 : 0.15);
    unmixedPlume.visible = pink > 0.04 && !mixed;
    unmixedPlume.rotation.y = t * 1.25;
    unmixedPlume.position.y = 0.18 + Math.sin(t * Math.PI * 2) * 0.02;
    plumeMat.opacity = 0.12 + pink * 0.24;
    plumeArcs.forEach((arc, i) => {
      arc.rotation.z = i * 0.85 + t * 0.55;
      arc.scale.setScalar(1 + Math.sin(t * Math.PI * 2 + i) * 0.06);
    });

    statePips.forEach(({ pip, material, color, state: pipState }) => {
      const active = pipState === state;
      material.color.copy(color).multiplyScalar(active ? 1 : 0.24);
      material.emissive.copy(color);
      material.emissiveIntensity = active ? 1.35 : 0.05;
      pip.scale.setScalar(active ? 1.22 : 0.9);
    });

    stirRod.rotation.z =
      -0.32 + (mixed ? Math.sin(t * Math.PI * 2) * 0.065 : 0);
    stirRod.rotation.x = 0.08 + (mixed ? Math.cos(t * Math.PI * 2) * 0.035 : 0);
    stirRod.position.x = 0.72 + (mixed ? Math.sin(t * Math.PI * 2) * 0.035 : 0);

    knob.rotation.x = (acidConc - 0.05) * 3.2;
    knobRing.position.x = -2.25 + (acidConc - 0.2) * 0.04;
    guard.position.z = -1.16 + (baseConc - 0.2) * 0.03;
    rubberBulb.scale.y = 1.22 + Math.sin(t * Math.PI * 2) * 0.015;
  };
};
