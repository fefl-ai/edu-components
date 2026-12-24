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
    bevelSize: 0.026,
    bevelThickness: 0.026,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -h / 2);
  geo.rotateX(Math.PI / 2);
  return new T.Mesh(geo, material);
}

function addMesh(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  material: T.Material,
  name: string,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function cylinder(
  parent: T.Object3D,
  name: string,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
  segments = 28,
) {
  return addMesh(
    parent,
    new T.CylinderGeometry(radiusTop, radiusBottom, height, segments),
    material,
    name,
    x,
    y,
    z,
  );
}

function sphere(
  parent: T.Object3D,
  name: string,
  radius: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
) {
  return addMesh(
    parent,
    new T.SphereGeometry(radius, 20, 14),
    material,
    name,
    x,
    y,
    z,
  );
}

function torus(
  parent: T.Object3D,
  name: string,
  radius: number,
  tube: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
) {
  const mesh = addMesh(
    parent,
    new T.TorusGeometry(radius, tube, 10, 48),
    material,
    name,
    x,
    y,
    z,
  );
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

function lathe(
  parent: T.Object3D,
  name: string,
  profile: Array<[number, number]>,
  material: T.Material,
  segments = 56,
) {
  const mesh = addMesh(
    parent,
    new T.LatheGeometry(
      profile.map(([radius, y]) => new T.Vector2(radius, y)),
      segments,
    ),
    material,
    name,
  );
  mesh.geometry.computeBoundingBox();
  return mesh;
}

export const build: Build = (root, bind) => {
  root.name = "c01-molecule-diffusion";

  const paleColor = 0xc6dce2;
  const roseColor = 0xcb3d72;
  const particleColor = 0xff982e;
  const ivory = standard(0xe7dfcd, 0.72, 0.04);
  const ivoryEdge = standard(0xd6cdbb, 0.72, 0.05);
  const graphite = standard(0x252a30, 0.58, 0.24);
  const graphiteDark = standard(0x171a1e, 0.74, 0.18);
  const rubber = standard(0x171a1e, 0.86, 0.02);
  const brass = standard(0xb88a4c, 0.5, 0.56);
  const brassSoft = standard(0xb88a4c, 0.6, 0.4);
  const amberBar = standard(0xc77b26, 0.44, 0.26, {
    emissive: 0x7f3610,
    emissiveIntensity: 0.18,
  });
  const amber = glassMaterial(0.5, 0xb35c19);
  const clearGlass = glassMaterial(0.16);
  const glassRim = glassMaterial(0.42, 0xdfe8e8);
  const clearLiquid = new T.MeshPhysicalMaterial({
    color: paleColor,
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
  const indicatorMeniscusMat = glassRim.clone();
  const frontMat = new T.MeshBasicMaterial({
    color: roseColor,
    toneMapped: false,
  });
  frontMat.userData.signal = true;
  const particleMat = new T.MeshBasicMaterial({
    color: particleColor,
    toneMapped: false,
  });
  particleMat.userData.signal = true;
  const escapeMat = new T.MeshBasicMaterial({
    color: particleColor,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    toneMapped: false,
  });
  escapeMat.userData.signal = true;

  // Rounded platform and front operating strip.
  const base = roundedSlab(7.7, 0.32, 3.14, 0.18, ivory);
  base.name = "c01-base";
  base.position.y = 0.24;
  root.add(base);
  const lowerTrim = roundedSlab(7.48, 0.08, 2.94, 0.16, ivoryEdge);
  lowerTrim.name = "c01-lower-trim";
  lowerTrim.position.y = 0.07;
  root.add(lowerTrim);
  addMesh(
    root,
    new T.BoxGeometry(2.8, 0.035, 0.045),
    amberBar,
    "c01-amber-strip",
    0,
    0.245,
    1.56,
  );
  for (const x of [-3.35, 3.35]) {
    for (const z of [-1.12, 1.12]) {
      cylinder(
        root,
        "c01-foot",
        0.22,
        0.22,
        0.12,
        rubber,
        x,
        0.06,
        z,
        20,
      );
    }
  }

  // Side posts keep the stage open so the parked cover remains readable.
  for (const side of [-1, 1]) {
    const x = side * 3.64;
    cylinder(
      root,
      `c01-post-${side < 0 ? "left" : "right"}`,
      0.085,
      0.105,
      3.36,
      graphite,
      x,
      2.1,
      0,
      24,
    );
    cylinder(
      root,
      `c01-post-foot-${side < 0 ? "left" : "right"}`,
      0.21,
      0.25,
      0.09,
      brassSoft,
      x,
      0.455,
      0,
      24,
    );
    cylinder(
      root,
      `c01-post-cap-${side < 0 ? "left" : "right"}`,
      0.11,
      0.13,
      0.11,
      brass,
      x,
      3.79,
      0,
      22,
    );
    cylinder(
      root,
      `c01-post-binder-${side < 0 ? "left" : "right"}`,
      0.125,
      0.125,
      0.08,
      brass,
      x,
      1.72,
      0,
      22,
    );
  }

  // Raised dock for the inverted cover; the brass cradle is visibly occupied
  // only when the upper beaker is moved aside.
  const coverPark = new T.Group();
  coverPark.name = "c01-cover-park";
  coverPark.position.set(-1.95, 1.77, 0);
  root.add(coverPark);
  torus(coverPark, "c01-cover-park-ring", 1.57, 0.032, brass, 0, 0, 0);
  for (const x of [-1.28, 1.28]) {
    addMesh(
      coverPark,
      new T.BoxGeometry(0.22, 0.07, 0.34),
      graphiteDark,
      "c01-cover-park-lug",
      x,
      -0.045,
      0,
    );
  }
  addMesh(
    root,
    new T.BoxGeometry(0.52, 0.09, 0.2),
    graphiteDark,
    "c01-cover-park-arm",
    -3.39,
    1.7,
    0,
  );
  addMesh(
    root,
    new T.BoxGeometry(0.24, 0.055, 0.3),
    brassSoft,
    "c01-cover-park-saddle",
    -3.5,
    1.735,
    0,
  ).rotation.z = -0.12;

  // Large inverted beaker with double wall, rolled rim, spout and lift knob.
  const cover = new T.Group();
  cover.name = "c01-cover-beaker";
  cover.position.set(0, 0.42, 0);
  root.add(cover);
  const coverShell = lathe(
    cover,
    "c01-cover-shell",
    [
      [1.54, 0.02],
      [1.58, 0.1],
      [1.57, 0.34],
      [1.55, 1.68],
      [1.49, 2.0],
      [1.32, 2.18],
      [1.04, 2.27],
      [0.58, 2.3],
      [0, 2.31],
      [0, 2.25],
      [0.56, 2.24],
      [1.0, 2.2],
      [1.27, 2.13],
      [1.42, 1.97],
      [1.48, 1.67],
      [1.5, 0.34],
      [1.52, 0.1],
      [1.54, 0.02],
    ],
    clearGlass,
    72,
  );
  coverShell.renderOrder = 3;
  const coverRim = torus(
    cover,
    "c01-cover-rim",
    1.55,
    0.043,
    glassRim,
    0,
    0.05,
    0,
  );
  coverRim.renderOrder = 4;
  const coverSpout = addMesh(
    cover,
    new T.TubeGeometry(
      new T.CatmullRomCurve3([
        new T.Vector3(1.4, 0.055, -0.34),
        new T.Vector3(1.57, 0.09, -0.13),
        new T.Vector3(1.69, 0.15, 0),
        new T.Vector3(1.57, 0.09, 0.13),
        new T.Vector3(1.4, 0.055, 0.34),
      ]),
      18,
      0.026,
      8,
      false,
    ),
    glassRim,
    "c01-cover-spout",
  );
  coverSpout.renderOrder = 4;
  cylinder(
    cover,
    "c01-cover-handle-base",
    0.29,
    0.35,
    0.08,
    glassRim,
    0,
    2.35,
    0,
    32,
  );
  const coverHandle = torus(
    cover,
    "c01-cover-handle",
    0.22,
    0.032,
    brass,
    0,
    2.48,
    0,
  );
  coverHandle.rotation.x = 0;
  torus(root, "c01-cover-seat", 1.62, 0.022, glassRim, 0, 0.415, 0);

  function makeBeaker(
    prefix: "ammonia" | "indicator",
    liquidMaterial: T.Material,
    side: number,
  ) {
    const group = new T.Group();
    group.name = `c01-${prefix}-beaker`;
    root.add(group);
    const wall = lathe(
      group,
      `c01-${prefix}-wall`,
      [
        [0, 0.015],
        [0.47, 0.015],
        [0.512, 0.045],
        [0.516, 0.09],
        [0.516, 1.1],
        [0.526, 1.18],
        [0.556, 1.235],
        [0.548, 1.255],
        [0.516, 1.23],
        [0.495, 1.15],
        [0.495, 0.1],
        [0.468, 0.065],
        [0, 0.06],
      ],
      clearGlass,
      64,
    );
    wall.renderOrder = 2;
    const spout = addMesh(
      group,
      new T.TubeGeometry(
        new T.CatmullRomCurve3([
          new T.Vector3(side * 0.47, 1.25, -0.15),
          new T.Vector3(side * 0.58, 1.28, -0.02),
          new T.Vector3(side * 0.64, 1.225, 0.09),
        ]),
        14,
        0.026,
        8,
        false,
      ),
      glassRim,
      `c01-${prefix}-spout`,
    );
    spout.renderOrder = 4;
    const rim = torus(group, `c01-${prefix}-rim`, 0.535, 0.019, glassRim, 0, 1.24, 0);
    rim.renderOrder = 4;
    torus(group, `c01-${prefix}-bottom-ring`, 0.48, 0.018, glassRim, 0, 0.062, 0).renderOrder =
      3;
    torus(group, `c01-${prefix}-seat`, 0.55, 0.015, graphite, 0, 0.014, 0);

    const ticks = new T.InstancedMesh(
      new T.BoxGeometry(0.1, 0.012, 0.014),
      graphiteDark,
      4,
    );
    ticks.name = `c01-${prefix}-ticks`;
    for (let i = 0; i < 4; i++) {
      ticks.setMatrixAt(
        i,
        new T.Matrix4()
          .makeScale(i === 0 ? 1.35 : 1, 1, 1)
          .setPosition(0, 0.34 + i * 0.22, 0.496),
      );
    }
    ticks.frustumCulled = false;
    group.add(ticks);

    const liquid = lathe(
      group,
      `${prefix}-fill`,
      [
        [0, 0],
        [0.448, 0],
        [0.478, 0.025],
        [0.486, 0.92],
        [0.475, 1],
        [0.452, 0.975],
        [0, 0.955],
      ],
      liquidMaterial,
      48,
    );
    liquid.position.y = 0.055;
    liquid.renderOrder = 1;
    const meniscus = torus(
      group,
      `c01-${prefix}-meniscus`,
      0.455,
      0.012,
      prefix === "ammonia" ? glassRim : indicatorMeniscusMat,
      0,
      0.539,
      0,
    );
    meniscus.renderOrder = 3;
    return { group, liquid, meniscus, wall, spout, rim };
  }

  const leftBeaker = makeBeaker("ammonia", clearLiquid, -1);
  const rightBeaker = makeBeaker("indicator", roseLiquid, 1);
  leftBeaker.group.position.set(-0.68, 0.43, 0.18);
  rightBeaker.group.position.set(0.68, 0.43, 0.18);

  // Symmetric distance rail with one stop for every 0.5 cm control increment.
  const distanceTrack = new T.Group();
  distanceTrack.name = "c01-distance-track";
  distanceTrack.position.set(0, 0.413, 0.82);
  root.add(distanceTrack);
  addMesh(
    distanceTrack,
    new T.BoxGeometry(2.08, 0.022, 0.1),
    graphiteDark,
    "c01-distance-track-bar",
  );
  const distanceStops = new T.InstancedMesh(
    new T.BoxGeometry(0.036, 0.014, 0.13),
    brass,
    30,
  );
  distanceStops.name = "c01-distance-stops";
  distanceStops.frustumCulled = false;
  distanceTrack.add(distanceStops);

  // Amber reagent bottle with a seated dropper, rubber bulb and parking tray.
  const bottleRest = new T.Group();
  bottleRest.name = "c01-bottle-rest";
  bottleRest.position.set(2.92, 0.4, 0.55);
  root.add(bottleRest);
  cylinder(
    bottleRest,
    "c01-bottle-rest-pad",
    0.42,
    0.44,
    0.025,
    graphiteDark,
    0,
    0.0125,
    0,
    36,
  );
  torus(bottleRest, "c01-bottle-rest-ring", 0.42, 0.02, brassSoft, 0, 0.03, 0);

  const bottle = new T.Group();
  bottle.name = "c01-ammonia-dropper-bottle";
  bottle.position.set(2.92, 0.425, 0.55);
  root.add(bottle);
  const bottleBody = lathe(
    bottle,
    "c01-bottle-body",
    [
      [0, 0],
      [0.33, 0],
      [0.37, 0.04],
      [0.36, 0.68],
      [0.29, 0.84],
      [0.18, 0.96],
      [0.16, 1.15],
      [0.16, 1.28],
      [0.125, 1.28],
      [0.125, 1.15],
      [0.23, 0.91],
      [0.32, 0.71],
      [0.33, 0.07],
      [0.29, 0.04],
      [0, 0.04],
    ],
    amber,
    48,
  );
  bottleBody.renderOrder = 1;
  addMesh(
    bottle,
    new T.BoxGeometry(0.28, 0.22, 0.022),
    ivoryEdge,
    "c01-bottle-label",
    0,
    0.44,
    0.365,
  );
  cylinder(
    bottle,
    "c01-bottle-neck-ring",
    0.19,
    0.19,
    0.12,
    brass,
    0,
    1.31,
    0,
    28,
  );
  torus(bottle, "c01-bottle-rim", 0.18, 0.018, brassSoft, 0, 1.37, 0);
  cylinder(
    bottle,
    "c01-dropper-collar",
    0.15,
    0.15,
    0.11,
    brass,
    0,
    1.43,
    0,
    24,
  );
  const dropperTube = cylinder(
    bottle,
    "c01-dropper-tube",
    0.028,
    0.04,
    1.02,
    glassRim,
    0,
    0.86,
    0,
    16,
  );
  dropperTube.renderOrder = 3;
  cylinder(
    bottle,
    "c01-dropper-liquid",
    0.016,
    0.024,
    0.34,
    clearLiquid,
    0,
    0.63,
    0,
    12,
  ).renderOrder = 2;
  const dropperBulb = sphere(
    bottle,
    "c01-dropper-bulb",
    0.13,
    rubber,
    0,
    1.59,
    0,
  );
  dropperBulb.scale.y = 1.28;

  // Front temperature column and top-rail knob share the same control value.
  const tempGauge = new T.Group();
  tempGauge.name = "c01-temp-gauge";
  tempGauge.position.set(2.45, 0.4, 1.15);
  root.add(tempGauge);
  const gaugeBack = roundedSlab(0.24, 0.8, 0.09, 0.05, graphiteDark);
  gaugeBack.name = "c01-temp-gauge-back";
  gaugeBack.position.set(0, 0.4, 0);
  tempGauge.add(gaugeBack);
  addMesh(
    tempGauge,
    new T.BoxGeometry(0.13, 0.66, 0.022),
    ivoryEdge,
    "c01-temp-gauge-face",
    0,
    0.4,
    0.052,
  );
  const tempFill = addMesh(
    tempGauge,
    new T.BoxGeometry(1, 1, 1),
    amberBar,
    "c01-temp-fill",
    -0.036,
    0.1,
    0.07,
  );
  const gaugeTicks = new T.InstancedMesh(
    new T.BoxGeometry(0.06, 0.014, 0.024),
    brass,
    6,
  );
  gaugeTicks.name = "c01-temp-gauge-ticks";
  for (let i = 0; i < 6; i++) {
    gaugeTicks.setMatrixAt(
      i,
      new T.Matrix4().setPosition(0.045, 0.11 + i * 0.108, 0.064),
    );
  }
  gaugeTicks.frustumCulled = false;
  tempGauge.add(gaugeTicks);
  cylinder(
    tempGauge,
    "c01-temp-gauge-cap",
    0.09,
    0.1,
    0.06,
    brass,
    0,
    0.83,
    0,
    22,
  );
  const tempKnob = cylinder(
    root,
    "c01-temp-knob",
    0.17,
    0.17,
    0.16,
    brass,
    3.4,
    3.55,
    0,
    26,
  );
  tempKnob.rotation.z = Math.PI / 2;
  torus(root, "c01-temp-knob-ring", 0.19, 0.018, graphiteDark, 3.4, 3.55, 0).rotation.set(
    0,
    Math.PI / 2,
    0,
  );

  // Instanced particle cloud with a sorted color-front layer inside the
  // phenolphthalein beaker. The front advances from the ammonia side.
  const airParticles = new T.InstancedMesh(
    new T.SphereGeometry(0.026, 8, 6),
    particleMat,
    60,
  );
  airParticles.name = "c01-air-particles";
  airParticles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  airParticles.frustumCulled = false;
  root.add(airParticles);
  const particleSeeds = Array.from({ length: 60 }, (_, i) => ({
    angle: 0.72 + i * 2.399,
    radius: 0.46 + (((i * 29) % 100) / 100) * 0.94,
    y: 0.9 + (((i * 47) % 100) / 100) * 1.28,
    speed: 0.55 + (((i * 71) % 100) / 100) * 0.75,
    reach: 0.35 + (((i * 37) % 100) / 100) * 0.55,
  }));

  const escapeParticles = new T.InstancedMesh(
    new T.SphereGeometry(0.034, 8, 6),
    escapeMat,
    32,
  );
  escapeParticles.name = "c01-escape-particles";
  escapeParticles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  escapeParticles.frustumCulled = false;
  escapeParticles.renderOrder = 5;
  root.add(escapeParticles);

  const colorFront = new T.InstancedMesh(
    new T.SphereGeometry(0.054, 8, 6),
    frontMat,
    28,
  );
  colorFront.name = "c01-color-front";
  colorFront.instanceMatrix.setUsage(T.DynamicDrawUsage);
  colorFront.frustumCulled = false;
  colorFront.renderOrder = 2;
  rightBeaker.group.add(colorFront);

  bind(cover, "covered");
  bind(bottle, "volume");
  bind(leftBeaker.group, "volume");
  bind(rightBeaker.group, "distance");
  bind(tempKnob, "temp");

  const pale = new T.Color(paleColor);
  const rose = new T.Color(roseColor);
  const dummy = new T.Object3D();
  const stopMatrix = new T.Matrix4();

  return (p, t, values) => {
    const temp = clamp(pnum(p, "temp", 25), 10, 45);
    const distance = clamp(pnum(p, "distance", 4), 1, 8);
    const covered = pnum(p, "covered", 1) >= 0.5;
    const volume = clamp(values.effectiveVolume ?? pnum(p, "volume", 1), 0, 2);
    const pink = clamp(values.pink ?? 0, 0, 1);
    const progress = clamp(values.progress ?? 0, 0, 1);
    const tempFactor = ((temp + 273.15) / 298.15) ** 1.5;

    const separation = 1.08 + (distance - 1) * 0.115;
    leftBeaker.group.position.x = -separation / 2;
    rightBeaker.group.position.x = separation / 2;

    if (covered) {
      cover.position.set(0, 0.42, 0);
      cover.rotation.set(0, 0, 0);
    } else {
      cover.position.copy(coverPark.position);
      cover.rotation.set(0, 0.035, -0.025);
    }
    coverShell.scale.y = covered ? 1 : 0.985;
    cover.userData.covered = covered;
    coverPark.userData.occupied = !covered;

    const leftHeight = volume * 0.42;
    leftBeaker.liquid.visible = volume > 0;
    leftBeaker.liquid.scale.y = leftHeight;
    leftBeaker.liquid.position.y = 0.055;
    leftBeaker.meniscus.visible = volume > 0;
    leftBeaker.meniscus.position.y = 0.055 + leftHeight + 0.004;
    leftBeaker.meniscus.scale.setScalar(volume > 0 ? 1 : 0.001);

    const rightHeight = 0.48;
    rightBeaker.liquid.visible = true;
    rightBeaker.liquid.scale.y = rightHeight;
    rightBeaker.liquid.position.y = 0.055;
    rightBeaker.meniscus.position.y = 0.055 + rightHeight + 0.004;
    roseLiquid.color.copy(pale).lerp(rose, pink);
    roseLiquid.opacity = 0.28 + pink * 0.48;
    roseLiquid.emissive.copy(rose).multiplyScalar(pink * 0.12);
    roseLiquid.emissiveIntensity = 0.35;
    indicatorMeniscusMat.color.copy(pale).lerp(rose, pink);
    indicatorMeniscusMat.opacity = 0.4 + pink * 0.34;

    const frontCount = Math.round(28 * pink);
    colorFront.count = frontCount;
    colorFront.visible = frontCount > 0;
    for (let i = 0; i < frontCount; i++) {
      const x = -0.31 + (i / 27) * 0.64;
      const wave = t * (3.2 + tempFactor * 1.8) + i * 0.71;
      dummy.position.set(
        x,
        0.12 + (i % 4) * 0.095 + Math.sin(wave) * 0.018,
        Math.cos(i * 1.87) * 0.21,
      );
      dummy.rotation.set(0, i * 0.35, 0);
      dummy.scale.setScalar(0.72 + ((i * 5) % 4) * 0.09);
      dummy.updateMatrix();
      colorFront.setMatrixAt(i, dummy.matrix);
    }
    colorFront.instanceMatrix.needsUpdate = true;
    colorFront.userData.front = pink;

    const insideRatio = clamp(
      (values.insideParticles ?? 60) / (values.particleTotal ?? 120),
      0,
      1,
    );
    const airCount = volume > 0 ? Math.round(60 * insideRatio) : 0;
    airParticles.count = airCount;
    const phaseBase = t * (2.3 + tempFactor * 3.2);
    const targetX = separation / 2;
    for (let i = 0; i < airCount; i++) {
      const seed = particleSeeds[i];
      const drift = phaseBase * seed.speed * (0.55 + progress * 0.72);
      const angle = seed.angle + drift * 0.72;
      const gather = progress * 0.42 * seed.reach;
      dummy.position.set(
        Math.cos(angle) * seed.radius * (1 - gather) + targetX * gather,
        seed.y + Math.sin(t * Math.PI * 2 + i * 0.73) * 0.06,
        Math.sin(angle) * seed.radius * 0.68,
      );
      dummy.rotation.set(0, angle, 0);
      dummy.scale.setScalar(
        (0.74 + ((i * 13) % 7) * 0.055) * (0.86 + tempFactor * 0.2),
      );
      dummy.updateMatrix();
      airParticles.setMatrixAt(i, dummy.matrix);
    }
    airParticles.instanceMatrix.needsUpdate = true;
    airParticles.userData.inside = airCount;

    const escapedRatio = clamp(
      (values.escapedParticles ?? 0) / (values.particleTotal ?? 120),
      0,
      1,
    );
    const escapeCount =
      !covered && volume > 0 ? Math.round(32 * escapedRatio) : 0;
    escapeParticles.count = escapeCount;
    for (let i = 0; i < escapeCount; i++) {
      const phase = (t * (0.65 + tempFactor * 0.25) + i * 0.137) % 1;
      const angle = i * 2.399 + phase * 0.55;
      const radius = 1.4 + phase * 0.95;
      dummy.position.set(
        Math.cos(angle) * radius + phase * 0.35,
        1.02 + phase * 1.62 + Math.sin(i * 1.3 + t * 5) * 0.07,
        Math.sin(angle) * (0.72 + phase * 0.32),
      );
      dummy.rotation.set(0, angle, 0);
      dummy.scale.setScalar((0.72 + ((i * 7) % 5) * 0.08) * (1 - phase * 0.34));
      dummy.updateMatrix();
      escapeParticles.setMatrixAt(i, dummy.matrix);
    }
    escapeParticles.instanceMatrix.needsUpdate = true;
    escapeParticles.userData.escaped = escapeCount;

    // Update temperature dial and vertical comparison column.
    tempKnob.rotation.x = (temp - 10) * 0.11;
    const tempNorm = clamp((temp - 10) / 35, 0, 1);
    const fillHeight = 0.14 + tempNorm * 0.5;
    tempFill.scale.set(0.052, fillHeight, 0.024);
    tempFill.position.y = 0.1 + fillHeight / 2;
    tempGauge.userData.temp = temp;

    // Snap indicators follow the discrete distance control positions.
    let stopIndex = 0;
    for (let step = 0; step < 15; step++) {
      const d = 1 + step * 0.5;
      const half = (1.08 + (d - 1) * 0.115) / 2;
      const active = Math.abs(d - distance) < 0.05;
      for (const side of [-1, 1]) {
        const major = d === 1 || d === 4 || d === 8;
        const scale = active ? 1.5 : major ? 1.14 : 1;
        stopMatrix.makeScale(scale, scale, scale);
        stopMatrix.setPosition(side * half, 0.02, 0);
        distanceStops.setMatrixAt(stopIndex++, stopMatrix);
      }
    }
    distanceStops.instanceMatrix.needsUpdate = true;
    distanceStops.userData.distance = distance;
    distanceTrack.userData.distance = distance;
    leftBeaker.group.userData.seat = -separation / 2;
    rightBeaker.group.userData.seat = separation / 2;
    bottle.userData.seat = bottle.position.clone();
    bottleRest.userData.occupied = true;
  };
};
