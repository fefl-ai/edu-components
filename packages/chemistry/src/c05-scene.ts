import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Build } from "./types.ts";
import {
  addMesh,
  beamGeometry,
  buildC05Trough,
  clamp01,
  createC05Base,
  createC05BubblesAndDrops,
  cylinder,
  material,
  mix,
  placeBeam,
  readIndex,
  seeded,
} from "./c05-parts.ts";

export const build: Build = (root, bind) => {
  root.name = "c05-gas-preparation";
  const mats = createC05Base(root);
  const {
    graphite, brass, brassDark,
    terracotta, darkReagent, marble, glass, glassEdge, tubeGlass, water,
    tubeCoreMat, leakMat, amberRubber,
    statusMat, staticDummy,
  } = mats;

  // Left conical flask.
  const flaskX = -1.55;
  const flaskY = 0.32;
  const flaskZ = 0.12;
  cylinder(
    root,
    "flask-coaster",
    0.69,
    0.72,
    0.055,
    graphite,
    flaskX,
    0.2875,
    flaskZ,
    "y",
    44,
  );
  const flaskCoasterRing = addMesh(
    root,
    new T.TorusGeometry(0.59, 0.027, 10, 44),
    amberRubber,
    "flask-coaster-ring",
    flaskX,
    0.319,
    flaskZ,
    false,
  );
  flaskCoasterRing.rotation.x = Math.PI / 2;
  const coasterClips = new T.InstancedMesh(
    new RoundedBoxGeometry(0.15, 0.052, 0.1, 3, 0.014),
    brass,
    4,
  );
  coasterClips.name = "flask-coaster-clips";
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2;
    staticDummy.position.set(
      flaskX + Math.cos(angle) * 0.64,
      0.335,
      flaskZ + Math.sin(angle) * 0.64,
    );
    staticDummy.rotation.set(0, 0, 0);
    staticDummy.scale.set(1, 1, 1);
    staticDummy.updateMatrix();
    coasterClips.setMatrixAt(i, staticDummy.matrix);
  }
  coasterClips.instanceMatrix.needsUpdate = true;
  root.add(coasterClips);
  const flaskProfile = [
    new T.Vector2(0.045, 0),
    new T.Vector2(0.37, 0.035),
    new T.Vector2(0.54, 0.17),
    new T.Vector2(0.57, 0.34),
    new T.Vector2(0.5, 0.78),
    new T.Vector2(0.34, 1.3),
    new T.Vector2(0.25, 1.52),
    new T.Vector2(0.25, 1.9),
    new T.Vector2(0.29, 1.96),
  ];
  const flask = addMesh(
    root,
    new T.LatheGeometry(flaskProfile, 48),
    glass,
    "conical-flask",
    flaskX,
    flaskY,
    flaskZ,
    false,
  );
  flask.renderOrder = 2;

  const flaskRim = addMesh(
    root,
    new T.TorusGeometry(0.29, 0.045, 12, 44),
    glassEdge,
    "flask-rim",
    flaskX,
    2.3,
    flaskZ,
    false,
  );
  flaskRim.rotation.x = Math.PI / 2;

  const liquidProfile = [
    new T.Vector2(0.03, 0.04),
    new T.Vector2(0.33, 0.07),
    new T.Vector2(0.49, 0.18),
    new T.Vector2(0.52, 0.3),
    new T.Vector2(0.48, 0.59),
    new T.Vector2(0.42, 0.64),
  ];
  const flaskLiquid = addMesh(
    root,
    new T.LatheGeometry(liquidProfile, 40),
    water,
    "flask-liquid",
    flaskX,
    flaskY + 0.015,
    flaskZ,
    false,
  );
  flaskLiquid.renderOrder = 1;
  const flaskMeniscus = addMesh(
    root,
    new T.TorusGeometry(0.425, 0.012, 8, 40),
    water,
    "flask-meniscus",
    flaskX,
    flaskY + 0.64,
    flaskZ,
    false,
  );
  flaskMeniscus.rotation.x = Math.PI / 2;
  flaskMeniscus.renderOrder = 2;
  const flaskFootRing = addMesh(
    root,
    new T.TorusGeometry(0.39, 0.04, 10, 40),
    glassEdge,
    "flask-foot-ring",
    flaskX,
    flaskY + 0.105,
    flaskZ,
    false,
  );
  flaskFootRing.rotation.x = Math.PI / 2;
  flaskFootRing.renderOrder = 2;
  const flaskNeckCollar = addMesh(
    root,
    new T.TorusGeometry(0.255, 0.036, 10, 38),
    glassEdge,
    "flask-neck-collar",
    flaskX,
    flaskY + 1.76,
    flaskZ,
    false,
  );
  flaskNeckCollar.rotation.x = Math.PI / 2;
  flaskNeckCollar.renderOrder = 2;

  const reagentGroup = new T.Group();
  reagentGroup.name = "reagent-chunks";
  root.add(reagentGroup);
  const random = seeded(505);
  const chunkDummy = new T.Object3D();
  const reagentChunks = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 0),
    darkReagent,
    34,
  );
  reagentChunks.name = "dark-reagent-instances";
  reagentChunks.frustumCulled = false;
  for (let i = 0; i < 34; i++) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * 0.36;
    const size = 0.06 + random() * 0.06;
    chunkDummy.position.set(
      flaskX + Math.cos(angle) * radius,
      flaskY + 0.055 + random() * 0.07,
      flaskZ + Math.sin(angle) * radius * 0.78,
    );
    chunkDummy.rotation.set(random() * 2, random() * 2, random() * 2);
    chunkDummy.scale.setScalar(size);
    chunkDummy.updateMatrix();
    reagentChunks.setMatrixAt(i, chunkDummy.matrix);
  }
  reagentChunks.instanceMatrix.needsUpdate = true;
  reagentGroup.add(reagentChunks);
  const marbleGroup = new T.Group();
  marbleGroup.name = "marble-chunks";
  root.add(marbleGroup);
  const marbleChunks = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 0),
    marble,
    28,
  );
  marbleChunks.name = "marble-reagent-instances";
  marbleChunks.frustumCulled = false;
  for (let i = 0; i < 28; i++) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * 0.36;
    const size = 0.055 + random() * 0.06;
    chunkDummy.position.set(
      flaskX + Math.cos(angle) * radius,
      flaskY + 0.055 + random() * 0.07,
      flaskZ + Math.sin(angle) * radius * 0.78,
    );
    chunkDummy.rotation.set(random() * 2, random() * 2, random() * 2);
    chunkDummy.scale.setScalar(size);
    chunkDummy.updateMatrix();
    marbleChunks.setMatrixAt(i, chunkDummy.matrix);
  }
  marbleChunks.instanceMatrix.needsUpdate = true;
  marbleGroup.add(marbleChunks);

  // Vertical outlet stem, rubber stopper, second funnel port and leak ring.
  const inletTube = cylinder(
    root,
    "flask-inlet-tube",
    0.036,
    0.036,
    1.37,
    tubeGlass,
    flaskX,
    2.135,
    flaskZ,
    "y",
    20,
    true,
  );
  inletTube.renderOrder = 2;

  const sealGapRing = addMesh(
    root,
    new T.TorusGeometry(0.295, 0.024, 10, 42),
    leakMat,
    "seal-gap-ring",
    flaskX,
    2.325,
    flaskZ,
    false,
  );
  sealGapRing.rotation.x = Math.PI / 2;
  sealGapRing.visible = false;

  const stopperHead = new T.Group();
  stopperHead.name = "stopper-head";
  stopperHead.position.set(flaskX, 2.5, flaskZ);
  root.add(stopperHead);
  const stopper = cylinder(
    stopperHead,
    "terracotta-stopper",
    0.305,
    0.235,
    0.26,
    terracotta,
    0,
    -0.05,
    0,
    "y",
    36,
  );
  const jointBand = addMesh(
    stopperHead,
    new T.TorusGeometry(0.31, 0.028, 10, 36),
    brassDark,
    "stopper-joint-band",
    0,
    0.09,
    0,
  );
  jointBand.rotation.x = Math.PI / 2;
  for (const [name, x] of [
    ["stopper-port-outlet", 0],
    ["stopper-port-funnel", -0.14],
  ] as const) {
    const port = addMesh(
      stopperHead,
      new T.TorusGeometry(0.056, 0.017, 8, 26),
      brassDark,
      name,
      x,
      0.096,
      0,
    );
    port.rotation.x = Math.PI / 2;
  }
  cylinder(
    stopperHead,
    "dropping-funnel-inlet",
    0.018,
    0.02,
    0.68,
    glassEdge,
    -0.14,
    -0.25,
    0,
    "y",
    16,
    true,
  );

  const droppingFunnel = new T.Group();
  droppingFunnel.name = "dropping-funnel";
  stopperHead.add(droppingFunnel);
  const funnelBulb = addMesh(
    droppingFunnel,
    new T.SphereGeometry(0.17, 28, 18),
    tubeGlass,
    "dropping-funnel-bulb",
    -0.42,
    0.58,
    0,
    false,
  );
  funnelBulb.scale.y = 1.25;
  funnelBulb.renderOrder = 3;
  const funnelLiquid = addMesh(
    droppingFunnel,
    new T.SphereGeometry(0.112, 20, 12),
    water,
    "dropping-funnel-liquid",
    -0.42,
    0.54,
    0,
    false,
  );
  funnelLiquid.scale.y = 1.18;
  funnelLiquid.renderOrder = 1;
  const funnelRim = addMesh(
    droppingFunnel,
    new T.TorusGeometry(0.12, 0.022, 8, 30),
    glassEdge,
    "dropping-funnel-rim",
    -0.42,
    0.79,
    0,
    false,
  );
  funnelRim.rotation.x = Math.PI / 2;
  cylinder(
    droppingFunnel,
    "dropping-funnel-neck",
    0.052,
    0.065,
    0.16,
    glassEdge,
    -0.42,
    0.36,
    0,
    "y",
    20,
    true,
  );
  const stopcock = cylinder(
    droppingFunnel,
    "dropping-funnel-stopcock",
    0.048,
    0.048,
    0.17,
    brass,
    -0.4,
    0.255,
    0,
    "z",
    20,
  );
  addMesh(
    droppingFunnel,
    new T.BoxGeometry(0.13, 0.03, 0.03),
    brassDark,
    "dropping-funnel-stopcock-handle",
    -0.4,
    0.255,
    0.13,
  );
  const funnelStem = addMesh(
    droppingFunnel,
    new T.TubeGeometry(
      new T.CatmullRomCurve3([
        new T.Vector3(-0.42, 0.32, 0),
        new T.Vector3(-0.41, 0.22, 0),
        new T.Vector3(-0.36, 0.13, 0),
        new T.Vector3(-0.27, 0.09, 0),
        new T.Vector3(-0.14, 0.09, 0),
      ]),
      24,
      0.021,
      10,
      false,
    ),
    tubeGlass,
    "dropping-funnel-stem",
    0,
    0,
    0,
    false,
  );
  funnelStem.renderOrder = 3;

  // Left flask clamp and brass arm.
  const leftRing = addMesh(
    root,
    new T.TorusGeometry(0.325, 0.052, 12, 42),
    brass,
    "flask-clamp-ring",
    flaskX,
    2.2,
    flaskZ,
  );
  leftRing.rotation.x = Math.PI / 2;
  const leftBeam = addMesh(root, beamGeometry(), brass, "left-clamp-arm");
  placeBeam(
    leftBeam,
    new T.Vector3(-2.82, 2.2, -0.28),
    new T.Vector3(flaskX - 0.31, 2.2, flaskZ),
    0.055,
  );
  cylinder(
    root,
    "left-post-collar",
    0.135,
    0.135,
    0.19,
    brass,
    -2.82,
    2.2,
    -0.28,
    "y",
    28,
  );
  cylinder(
    root,
    "left-clamp-knob",
    0.07,
    0.07,
    0.08,
    brassDark,
    -2.98,
    2.2,
    -0.22,
    "x",
    20,
  );

  const { troughBottom, troughWater, troughMeniscus, glassBottom } = buildC05Trough(root, mats);

  // Inverted collection jar, with a closed dome and open mouth.
  const jarX = 1.23;
  const jarZ = 0.08;
  const jarGroup = new T.Group();
  jarGroup.name = "gas-jar";
  root.add(jarGroup);
  const jarH = 1.35;
  const jarR = 0.435;
  const jarProfile = [
    new T.Vector2(0.02, -jarH / 2),
    new T.Vector2(0.27, -jarH / 2),
    new T.Vector2(0.39, -jarH / 2 + 0.08),
    new T.Vector2(jarR, -jarH / 2 + 0.22),
    new T.Vector2(jarR, jarH / 2),
  ];
  const gasJar = addMesh(
    jarGroup,
    new T.LatheGeometry(jarProfile, 48),
    glass,
    "gas-jar-glass",
    0,
    0,
    0,
    false,
  );
  gasJar.renderOrder = 3;
  const jarRim = addMesh(
    jarGroup,
    new T.TorusGeometry(jarR, 0.038, 12, 48),
    glassEdge,
    "gas-jar-mouth",
    0,
    jarH / 2,
    0,
    false,
  );
  jarRim.rotation.x = Math.PI / 2;
  jarRim.renderOrder = 3;
  const jarCrownRing = addMesh(
    jarGroup,
    new T.TorusGeometry(0.365, 0.032, 10, 44),
    glassEdge,
    "gas-jar-crown-ring",
    0,
    -jarH / 2 + 0.1,
    0,
    false,
  );
  jarCrownRing.rotation.x = Math.PI / 2;
  jarCrownRing.renderOrder = 3;

  const jarWater = addMesh(
    jarGroup,
    new T.CylinderGeometry(jarR - 0.065, jarR - 0.065, 1, 36),
    water,
    "jar-collected-water",
    0,
    0,
    0,
    false,
  );
  jarWater.renderOrder = 1;
  const jarGasMat = material(0xa7cfd5, 0.36, 0, {
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });
  const jarGas = addMesh(
    jarGroup,
    new T.CylinderGeometry(jarR - 0.08, jarR - 0.08, 1, 32),
    jarGasMat,
    "collected-gas-volume",
    0,
    0,
    0,
    false,
  );
  jarGas.renderOrder = 1;

  const jarClampRing = addMesh(
    jarGroup,
    new T.TorusGeometry(jarR + 0.07, 0.045, 12, 44),
    brass,
    "gas-jar-clamp-ring",
    0,
    0,
    0,
  );
  jarClampRing.rotation.x = Math.PI / 2;

  const rightCollar = new T.Group();
  rightCollar.name = "right-post-clamp-head";
  root.add(rightCollar);
  cylinder(
    rightCollar,
    "right-post-collar",
    0.135,
    0.135,
    0.19,
    brass,
    2.82,
    0,
    -0.28,
    "y",
    28,
  );
  cylinder(
    rightCollar,
    "right-clamp-knob",
    0.07,
    0.07,
    0.085,
    brassDark,
    2.98,
    0,
    -0.21,
    "x",
    20,
  );
  const rightBeam = addMesh(root, beamGeometry(), brass, "right-clamp-arm");
  cylinder(
    root,
    "method-status-seat",
    0.072,
    0.082,
    0.055,
    brass,
    2.82,
    4.145,
    -0.28,
    "y",
    22,
  );
  const methodStatus = addMesh(
    root,
    new T.SphereGeometry(0.072, 22, 14),
    statusMat,
    "method-status-indicator",
    2.82,
    4.215,
    -0.28,
    false,
  );
  methodStatus.scale.y = 0.82;

  // Clear delivery tube following the target arch.
  const deliveryTube = addMesh(
    root,
    new T.TubeGeometry(
      new T.CatmullRomCurve3([
        new T.Vector3(flaskX, 2.82, flaskZ),
        new T.Vector3(-1.52, 3.48, 0.08),
        new T.Vector3(-1.02, 4.08, 0.02),
        new T.Vector3(-0.2, 4.28, 0.02),
        new T.Vector3(0.62, 3.82, 0.06),
        new T.Vector3(1.24, 3.02, 0.14),
        new T.Vector3(1.56, 2.04, 0.24),
        new T.Vector3(1.62, 0.88, 0.28),
        new T.Vector3(1.34, 0.62, 0.18),
        new T.Vector3(jarX, 1.55, jarZ),
      ]),
      64,
      0.055,
      12,
      false,
    ),
    tubeGlass,
    "delivery-tube",
    0,
    0,
    0,
    false,
  );
  deliveryTube.renderOrder = 4;
  const initialTubeCurve = new T.CatmullRomCurve3([
    new T.Vector3(flaskX, 2.82, flaskZ),
    new T.Vector3(-1.24, 3.86, 0.04),
    new T.Vector3(-0.18, 4.22, 0.02),
    new T.Vector3(1.05, 3.2, 0.12),
    new T.Vector3(1.62, 1.55, 0.22),
    new T.Vector3(jarX, 1.5, jarZ),
  ]);
  const tubeCore = addMesh(
    root,
    new T.TubeGeometry(initialTubeCurve, 64, 0.018, 8, false),
    tubeCoreMat,
    "delivery-tube-core",
    0,
    0,
    0,
    false,
  );
  tubeCore.renderOrder = 4;
  const tubeMouth = addMesh(
    root,
    new T.TorusGeometry(0.058, 0.012, 8, 24),
    glassEdge,
    "tube-mouth-ring",
    0,
    0,
    0,
    false,
  );
  tubeMouth.renderOrder = 5;

  const { flaskBubbles, jarBubbles, mouthBubbles, flowBubbles, leakPuffs, faultPuffs, droplets } = createC05BubblesAndDrops(root, mats, random);

  // Register direct manipulation targets.
  bind(flask, "reagent");
  bind(stopper, "seal");
  bind(stopperHead, "seal");
  bind(stopcock, "reagent");
  bind(funnelBulb, "reagent");
  bind(gasJar, "gas");
  bind(jarRim, "orientation");
  bind(deliveryTube, "tube");
  bind(glassBottom, "method");
  bind(leftRing, "reagent");
  bind(jointBand, "seal");

  const tempA = new T.Vector3();
  const tempB = new T.Vector3();
  const zAxis = new T.Vector3(0, 0, 1);
  let tubeKey = "";
  let currentCurve = new T.CatmullRomCurve3([
    new T.Vector3(flaskX, 2.82, flaskZ),
    new T.Vector3(jarX, 1.5, jarZ),
  ]);

  return (p, t, values) => {
    const progress = clamp01(t);
    const gas = readIndex(p, "gas", 0, 1);
    const reagent = readIndex(p, "reagent", 0, 1);
    const method = readIndex(p, "method", 0, 2);
    const orientation = readIndex(p, "orientation", 0, 1);
    const seal = readIndex(p, "seal", 1, 1);
    const tubeDepth = clamp01(p.tube ?? 0.9);
    const fill = clamp01(values.fill ?? 0);
    const bubbles = clamp01(values.bubbles ?? 0);
    const flow = clamp01(values.flow ?? 0);
    const leak = clamp01(values.leak ?? 0);
    const jarWaterLevel = clamp01(values.jarWater ?? 0);
    const reaction = clamp01(values.reaction ?? 0);
    const validMethod = (values.validMethod ?? 0) >= 0.5;
    const validAssembly = (values.validAssembly ?? 0) >= 0.5;
    const success = (values.success ?? 0) >= 0.5;
    const inverted = orientation === 0;
    const jarY = inverted ? 1.47 : 1.02;

    // Reagent, stopper seal and gas color.
    reagentGroup.visible = reagent === 0;
    marbleGroup.visible = reagent === 1;
    gasJar.material = glass;
    jarGasMat.color.setHex(gas === 0 ? 0xa7cfd5 : 0xd8d1bd);
    jointBand.material = seal ? brassDark : leakMat;
    sealGapRing.visible = !seal;
    stopperHead.position.set(flaskX, seal ? 2.5 : 2.555, flaskZ);
    stopperHead.rotation.z = seal ? 0 : -0.055;

    const matched = reaction > 0.5;
    const statusColor = !matched
      ? 0x7c898f
      : !seal
        ? 0xe95d48
        : !validMethod
          ? 0xf0a83a
          : !validAssembly
            ? 0xf08b45
            : success
              ? 0x55d77b
              : 0x48c9c1;
    const statusIntensity = !matched
      ? 0.34
      : !seal
        ? 1.08
        : !validMethod || !validAssembly
          ? 0.96
          : success
            ? 1.02
            : 0.68;
    statusMat.color.setHex(statusColor);
    statusMat.emissive.setHex(statusColor);
    statusMat.emissiveIntensity =
      statusIntensity *
      (matched && !success
        ? 1 + Math.sin(progress * Math.PI * 6) * 0.035
        : 1);
    const methodPulse =
      matched && !success
        ? 1 + Math.sin(progress * Math.PI * 6) * 0.045
        : 1;
    methodStatus.scale.set(methodPulse, methodPulse * 0.82, methodPulse);

    // Jar pose and clamp linkage.
    jarGroup.position.set(jarX, jarY, jarZ);
    jarGroup.rotation.z = inverted ? Math.PI : 0;
    rightCollar.position.y = jarY;
    rightBeam.position.y = 0;
    placeBeam(
      rightBeam,
      tempA.set(2.82, jarY, -0.28),
      tempB.set(jarX + jarR + 0.08, jarY, jarZ),
      0.052,
    );

    // Trough water and collected jar volumes.
    const waterHeight = method === 0 ? 0.58 : 0;
    troughWater.scale.set(1, waterHeight, 1);
    troughWater.position.y = troughBottom + 0.045 + waterHeight / 2;
    troughWater.visible = method === 0;
    troughMeniscus.visible = method === 0;
    troughMeniscus.position.y = troughBottom + 0.045 + waterHeight + 0.006;

    const waterH =
      method === 0 && inverted ? clamp01(jarWaterLevel) * (jarH - 0.14) : 0;
    jarWater.visible = waterH > 0.015;
    if (jarWater.visible) {
      jarWater.scale.set(1, waterH, 1);
      jarWater.position.y = jarH / 2 - 0.08 - waterH / 2;
    }

    const gasH = fill * (method === 0 ? 0.88 : 1) * (jarH - 0.14);
    jarGas.visible = gasH > 0.015;
    if (jarGas.visible) {
      jarGas.scale.set(1, gasH, 1);
      jarGas.position.y = -jarH / 2 + 0.09 + gasH / 2;
      jarGasMat.opacity = 0.05 + fill * 0.18;
    }

    // Rebuild the delivery tube only when its endpoint changes.
    const mouthY = inverted ? jarY - jarH / 2 : jarY + jarH / 2;
    const waterSurface = troughBottom + 0.045 + waterHeight;
    let endX = jarX;
    let endY: number;
    if (inverted) {
      if (method === 0) {
        const underMouthY = mouthY - 0.08;
        if (tubeDepth <= 0.35) {
          endX = jarX + 0.78;
          endY = mix(mouthY - 0.18, underMouthY, tubeDepth / 0.35);
        } else if (tubeDepth < 0.6) {
          endX = mix(jarX + 0.78, jarX + 0.02, (tubeDepth - 0.35) / 0.25);
          endY = underMouthY;
        } else {
          const insertion = clamp01((tubeDepth - 0.6) / 0.35);
          const deepY = Math.min(
            waterSurface - 0.08,
            mouthY + 0.02 + tubeDepth * 0.16,
          );
          endX = jarX + 0.02;
          endY = mix(mouthY + 0.025, deepY, insertion);
        }
      } else {
        endY = mouthY + 0.02 + tubeDepth * 0.16;
      }
    } else {
      const insertion = clamp01((tubeDepth - 0.15) / 0.8);
      endY = mouthY + 0.12 - insertion * (jarH - 0.25);
    }
    const tubeInsideJar =
      method === 0 &&
      inverted &&
      endY >= mouthY + 0.015 &&
      Math.abs(endX - jarX) < jarR - 0.08;
    const key = `${method}:${orientation}:${tubeDepth.toFixed(2)}:${jarY.toFixed(2)}`;
    if (key !== tubeKey) {
      tubeKey = key;
      const uprightGuideY = Math.min(mouthY + 0.08, endY);
      const points = [
        new T.Vector3(flaskX, 2.82, flaskZ),
        new T.Vector3(-1.52, 3.48, 0.08),
        new T.Vector3(-1.02, 4.08, 0.02),
        new T.Vector3(-0.2, 4.28, 0.02),
        ...(inverted
          ? [
              new T.Vector3(0.32, 3.81, 0.03),
              new T.Vector3(0.49, 2.16, 0.1),
              new T.Vector3(0.54, 0.91, 0.09),
              new T.Vector3(0.72, 0.565, 0.08),
              new T.Vector3(1.09, 0.535, 0.08),
              new T.Vector3(endX, endY, jarZ),
            ]
          : [
              new T.Vector3(0.62, 3.82, 0.06),
              new T.Vector3(1.24, 3.02, 0.14),
              new T.Vector3(1.42, 2.15, 0.22),
              new T.Vector3(1.32, mouthY + 0.28, 0.14),
              ...(uprightGuideY < endY - 0.01
                ? [new T.Vector3(jarX, uprightGuideY, jarZ)]
                : []),
              new T.Vector3(endX, endY, jarZ),
            ]),
      ];
      currentCurve = new T.CatmullRomCurve3(points);
      deliveryTube.geometry.dispose();
      tubeCore.geometry.dispose();
      deliveryTube.geometry = new T.TubeGeometry(
        currentCurve,
        72,
        0.055,
        14,
        false,
      );
      tubeCore.geometry = new T.TubeGeometry(currentCurve, 72, 0.018, 8, false);
    }
    currentCurve.getPointAt(1, tempA);
    tubeMouth.position.copy(tempA);
    currentCurve.getTangentAt(1, tempB).normalize();
    tubeMouth.quaternion.setFromUnitVectors(zAxis, tempB);

    // Flask bubbles: visible for a matched reaction even when the joint leaks.
    for (const item of flaskBubbles) {
      const local = (item.phase + progress * item.speed * 2.8) % 1;
      const y = flaskY + 0.08 + local * 0.56;
      const spread = 0.31 * (1 - local * 0.25);
      item.mesh.position.set(
        flaskX + item.nx * spread,
        y,
        flaskZ + item.nz * spread * 0.7,
      );
      item.mesh.scale.setScalar(item.size * (0.55 + bubbles * 0.75));
      item.mesh.visible = bubbles > 0.02;
    }

    // Bubbles rise only during water-displacement collection.
    for (const item of jarBubbles) {
      const local = (item.phase + progress * item.speed * 2.2) % 1;
      const bubbleRange = Math.max(0.06, waterH - 0.05);
      const y = mouthY + 0.025 + local * bubbleRange;
      item.mesh.position.set(jarX + item.nx * 0.27, y, jarZ + item.nz * 0.27);
      item.mesh.scale.setScalar(item.size * (0.5 + bubbles * 0.7));
      item.mesh.visible =
        tubeInsideJar &&
        validAssembly &&
        validMethod &&
        flow > 0 &&
        method === 0 &&
        inverted &&
        bubbles > 0.02 &&
        jarWaterLevel > 0.02;
    }

    // A shallow delivery tube releases bubbles outside the inverted jar.
    for (const item of mouthBubbles) {
      const local = (item.phase + progress * item.speed * 2.5) % 1;
      const rise = Math.min(0.28, Math.max(0.04, waterSurface - endY - 0.04));
      item.mesh.position.set(
        endX + item.nx * 0.055,
        endY + 0.018 + local * rise,
        jarZ + item.nz * 0.045,
      );
      item.mesh.scale.setScalar(item.size * (0.45 + bubbles * 0.62));
      item.mesh.visible =
        method === 0 &&
        inverted &&
        !tubeInsideJar &&
        flow > 0 &&
        bubbles > 0.02 &&
        endY < waterSurface - 0.03;
    }

    // Method or orientation faults visibly vent at the collection mouth.
    const setupFault =
      reaction > 0.5 &&
      seal === 1 &&
      (!validMethod || (validMethod && !validAssembly));
    for (const item of faultPuffs) {
      const local = (item.phase + progress * item.speed * 2.1) % 1;
      const angle = item.nx * Math.PI;
      item.mesh.position.set(
        jarX + Math.cos(angle) * (0.25 + local * 0.08),
        mouthY + (inverted ? 0.01 : 0.04) + local * (inverted ? 0.24 : 0.42),
        jarZ + Math.sin(angle) * (0.18 + local * 0.05),
      );
      item.mesh.scale.setScalar(item.size * (setupFault ? 0.96 : 0.5));
      item.mesh.visible =
        setupFault && bubbles > 0.02 && progress > 0.02 && item.nz > -0.45;
    }

    // Visible drops connect the addition funnel to the reaction in the flask.
    const adding =
      reaction > 0.5 && seal === 1 && progress > 0.03 && progress < 0.98;
    droplets.forEach((drop, index) => {
      const local = (index / droplets.length + progress * 1.8) % 1;
      drop.visible = adding;
      drop.position.set(
        flaskX - 0.14 + Math.sin(index * 2.1 + progress * 9) * 0.018,
        1.86 - local * 0.82,
        flaskZ + Math.cos(index * 1.7 + progress * 7) * 0.025,
      );
      drop.scale.setScalar(0.78 + local * 0.36);
    });

    // Sparse flow beads show gas travelling along the arch.
    for (const item of flowBubbles) {
      const along = (item.phase + progress * 0.92) % 1;
      currentCurve.getPointAt(along, item.mesh.position);
      item.mesh.scale.setScalar(item.size * 0.42 * (0.65 + flow * 0.55));
      item.mesh.visible = flow > 0.05 && bubbles > 0.02;
    }

    // Escaping beads around the stopper when the joint is not airtight.
    for (const item of leakPuffs) {
      const local = (item.phase + progress * 1.45) % 1;
      item.mesh.position.set(
        flaskX + item.nx * (0.26 + local * 0.2),
        2.38 + local * 0.74,
        flaskZ + item.nz * (0.18 + local * 0.18),
      );
      item.mesh.scale.setScalar(item.size * (0.45 + leak * 0.65));
      item.mesh.visible = leak > 0.02;
    }
  };
};
