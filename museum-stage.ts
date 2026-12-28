import * as T from "three";
import { buildOpticsStage, buildSorterStage, buildTrussStage } from "./museum/instruments";
import { buildGlobeStage, buildChemistryStage } from "./museum/earth-chemistry";
import { buildCircuitStage, buildKinematicsStage } from "./museum/motion-circuit";
import {standard,glowMaterial,type BoxSpec,addBoxInstances,createStageKit, type TheaterStageKind, type TheaterStage, mergeStaticMeshes} from "./museum/stage-kit";
export {type TheaterStageKind, type TheaterStage, mergeStaticMeshes};
import {type HallPortrait,createSideScreenPainter, createHallPortraitTexture, createSpacePosterTexture, HALL_PORTRAITS, SPACE_POSTERS} from "./museum/hall-art";
export function createTheaterStage(
  kind: TheaterStageKind,
  accent: number,
): TheaterStage {
  const kit = createStageKit(accent);
  kit.root.name = `theater-stage-${kind}`;
  switch (kind) {
    case "optics":
      return buildOpticsStage(kit);
    case "sorter":
      return buildSorterStage(kit);
    case "truss":
      return buildTrussStage(kit);
    case "globe":
      return buildGlobeStage(kit);
    case "chemistry":
      return buildChemistryStage(kit);
    case "circuit":
      return buildCircuitStage(kit);
    case "kinematics":
      return buildKinematicsStage(kit);
  }
}

export function buildTheaterArchitecture(scene: T.Scene): (sec: number) => void {
  const root = new T.Group();
  root.name = "theater-architecture";
  scene.add(root);

  const unitBox = new T.BoxGeometry(1, 1, 1);
  const unitCyl = new T.CylinderGeometry(0.5, 0.5, 1, 16);

  // Warm modern science classroom palette (slate + warm oak wood + light ceramic benchtops)
  const floorMaterial = standard(0x1b2328, 0.44, 0.22, 0.48);
  const floorTrim = standard(0x28333a, 0.36, 0.3, 0.52);
  const wallSlate = standard(0x202a30, 0.78, 0.14, 0.28);
  const wallLight = standard(0x2a363d, 0.72, 0.14, 0.32);
  const woodWarm = standard(0x8e6744, 0.62, 0.08, 0.34);
  const woodDark = standard(0x5e432d, 0.66, 0.08, 0.28);
  const benchWhite = standard(0xcfd8d8, 0.45, 0.12, 0.46);
  const metalDark = standard(0x1f282d, 0.38, 0.72, 0.56);
  const metalSilver = standard(0x8a9aa0, 0.28, 0.84, 0.62);
  const warmLightMat = glowMaterial(0xfff1d6, 1.15, 0.28, 0.15);
  const screenBackGlow = glowMaterial(0x5cd6d1, 0.45, 0.4, 0.2);

  const putBox = (
    material: T.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    castShadow = false,
    receiveShadow = true,
  ) => {
    const mesh = new T.Mesh(unitBox, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    root.add(mesh);
    return mesh;
  };

  const unitSphere = new T.SphereGeometry(0.5, 10, 8);
  const unitCone = new T.ConeGeometry(0.5, 1, 12);
  const leafGeo = new T.SphereGeometry(0.5, 8, 6);
  const toyTeal = standard(0x2dd4bf, 0.34, 0.32, 0.5);
  const toyCream = standard(0xe9e2cf, 0.55, 0.08, 0.35);
  const toyInk = standard(0x1d2a2f, 0.42, 0.4, 0.42);
  const toyGold = standard(0xd6a653, 0.32, 0.75, 0.55);
  const toyCoral = standard(0xd97757, 0.48, 0.12, 0.3);
  const toySky = standard(0x5fa8c7, 0.38, 0.2, 0.38);
  const pageMat = standard(0xf1ebd9, 0.82, 0.02, 0.2);
  const planterMat = standard(0xc9bc9f, 0.58, 0.06, 0.28);
  const soilMat = standard(0x2b2118, 0.9, 0.0, 0.1);
  const leafMat = standard(0x1f7a5c, 0.7, 0.04, 0.2);
  const leafLight = standard(0x35a67f, 0.62, 0.04, 0.22);

  const putPart = (
    geometry: T.BufferGeometry,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };

  const toyRocket = (x: number, y: number, z: number, s = 1) => {
    putPart(unitCyl, toyInk, x, y + 0.03 * s, z, 0.2 * s, 0.06 * s, 0.2 * s);
    putPart(unitCyl, toyCream, x, y + 0.28 * s, z, 0.2 * s, 0.42 * s, 0.2 * s);
    putPart(unitCyl, toyTeal, x, y + 0.5 * s, z, 0.24 * s, 0.05 * s, 0.24 * s);
    putPart(unitCone, toyCoral, x, y + 0.69 * s, z, 0.24 * s, 0.3 * s, 0.24 * s);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.35;
      putPart(
        unitBox,
        toyTeal,
        x + Math.cos(a) * 0.14 * s,
        y + 0.17 * s,
        z + Math.sin(a) * 0.14 * s,
        0.045 * s,
        0.26 * s,
        0.16 * s,
        0,
        -a + Math.PI / 2,
        0,
      );
    }
    putPart(
      unitCyl,
      toySky,
      x - 0.105 * s,
      y + 0.36 * s,
      z,
      0.055 * s,
      0.02 * s,
      0.055 * s,
      0,
      0,
      Math.PI / 2,
    );
  };

  const toyRobot = (x: number, y: number, z: number, s = 1) => {
    putPart(unitBox, toyInk, x, y + 0.035 * s, z, 0.3 * s, 0.07 * s, 0.24 * s);
    for (const dz of [-0.075, 0.075])
      putPart(unitBox, toyInk, x, y + 0.11 * s, z + dz * s, 0.09 * s, 0.12 * s, 0.07 * s);
    putPart(unitBox, toyCream, x, y + 0.28 * s, z, 0.25 * s, 0.24 * s, 0.2 * s);
    putPart(
      unitBox,
      toyTeal,
      x - 0.128 * s,
      y + 0.28 * s,
      z,
      0.016 * s,
      0.12 * s,
      0.1 * s,
    );
    putPart(unitBox, toyInk, x, y + 0.48 * s, z, 0.24 * s, 0.17 * s, 0.2 * s);
    for (const dz of [-0.05, 0.05])
      putPart(
        unitBox,
        toySky,
        x - 0.124 * s,
        y + 0.49 * s,
        z + dz * s,
        0.014 * s,
        0.05 * s,
        0.045 * s,
      );
    putPart(unitCyl, metalSilver, x, y + 0.61 * s, z, 0.025 * s, 0.12 * s, 0.025 * s);
    putPart(unitSphere, toyCoral, x, y + 0.68 * s, z, 0.06 * s, 0.06 * s, 0.06 * s);
    for (const sign of [-1, 1]) {
      putPart(unitBox, toyCream, x, y + 0.3 * s, z + sign * 0.14 * s, 0.08 * s, 0.18 * s, 0.08 * s);
      putPart(unitBox, toyTeal, x, y + 0.19 * s, z + sign * 0.14 * s, 0.09 * s, 0.09 * s, 0.09 * s);
    }
  };

  const toyRover = (x: number, y: number, z: number, s = 1) => {
    putPart(unitBox, toyTeal, x, y + 0.16 * s, z, 0.24 * s, 0.1 * s, 0.38 * s);
    putPart(unitBox, toyCream, x, y + 0.27 * s, z, 0.2 * s, 0.12 * s, 0.18 * s);
    putPart(unitBox, toySky, x - 0.102 * s, y + 0.28 * s, z, 0.012 * s, 0.06 * s, 0.11 * s);
    putPart(unitBox, toyGold, x, y + 0.15 * s, z - 0.19 * s, 0.2 * s, 0.05 * s, 0.03 * s);
    for (const dx of [-1, 1])
      for (const dz of [-1, 1]) {
        putPart(
          unitCyl,
          toyInk,
          x + dx * 0.14 * s,
          y + 0.08 * s,
          z + dz * 0.12 * s,
          0.14 * s,
          0.06 * s,
          0.14 * s,
          0,
          0,
          Math.PI / 2,
        );
        putPart(
          unitCyl,
          toyGold,
          x + dx * 0.172 * s,
          y + 0.08 * s,
          z + dz * 0.12 * s,
          0.06 * s,
          0.02 * s,
          0.06 * s,
          0,
          0,
          Math.PI / 2,
        );
      }
    putPart(unitCyl, metalSilver, x, y + 0.38 * s, z + 0.05 * s, 0.018 * s, 0.16 * s, 0.018 * s);
    putPart(unitSphere, toyCoral, x, y + 0.47 * s, z + 0.05 * s, 0.05 * s, 0.05 * s, 0.05 * s);
  };

  const toyBooks = (x: number, y: number, z: number, s = 1) => {
    const covers = [toyCoral, toyTeal, toySky, toyGold];
    let yy = y;
    for (let i = 0; i < 4; i++) {
      const h = (0.07 + (i % 2) * 0.02) * s;
      const ry = i === 2 ? 0.14 : -0.06;
      putPart(unitBox, pageMat, x, yy + h / 2, z, 0.2 * s, h * 0.74, 0.28 * s, 0, ry, 0);
      putPart(unitBox, covers[i], x, yy + h * 0.065, z, 0.26 * s, h * 0.13, 0.34 * s, 0, ry, 0);
      putPart(unitBox, covers[i], x, yy + h * 0.935, z, 0.26 * s, h * 0.13, 0.34 * s, 0, ry, 0);
      putPart(
        unitBox,
        covers[i],
        x - 0.115 * s * Math.cos(ry),
        yy + h / 2,
        z + 0.115 * s * Math.sin(ry),
        0.035 * s,
        h,
        0.34 * s,
        0,
        ry,
        0,
      );
      yy += h;
    }
    putPart(unitCyl, planterMat, x, yy + 0.05 * s, z, 0.14 * s, 0.1 * s, 0.14 * s);
    putPart(unitCyl, soilMat, x, yy + 0.105 * s, z, 0.115 * s, 0.02 * s, 0.115 * s);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      putPart(
        leafGeo,
        k % 2 ? leafLight : leafMat,
        x + Math.cos(a) * 0.06 * s,
        yy + 0.14 * s,
        z + Math.sin(a) * 0.06 * s,
        0.07 * s,
        0.16 * s,
        0.06 * s,
        0.35 * Math.sin(a),
        a,
        0.35 * Math.cos(a),
      );
    }
  };

  const toyGyro = (x: number, y: number, z: number, s = 1) => {
    putPart(unitCyl, toyInk, x, y + 0.03 * s, z, 0.28 * s, 0.06 * s, 0.28 * s);
    putPart(unitCyl, toyGold, x, y + 0.16 * s, z, 0.055 * s, 0.26 * s, 0.055 * s);
    const ringGeo = new T.TorusGeometry(0.14 * s, 0.017 * s, 8, 24);
    putPart(ringGeo, toyTeal, x, y + 0.3 * s, z, 1, 1, 1, 0.9, 0, 0.25);
    putPart(ringGeo, toySky, x, y + 0.3 * s, z, 1, 1, 1, 0.3, 0.8, -0.35);
    putPart(unitSphere, toyGold, x, y + 0.3 * s, z, 0.12 * s, 0.12 * s, 0.12 * s);
    putPart(unitCyl, toyCoral, x, y + 0.47 * s, z, 0.04 * s, 0.14 * s, 0.04 * s);
    putPart(unitCyl, toyCream, x, y + 0.56 * s, z, 0.1 * s, 0.045 * s, 0.1 * s);
  };

  const toyGlobe = (x: number, y: number, z: number, s = 1) => {
    putPart(unitCyl, woodDark, x, y + 0.045 * s, z, 0.24 * s, 0.09 * s, 0.24 * s);
    putPart(unitCyl, toyGold, x, y + 0.14 * s, z, 0.032 * s, 0.16 * s, 0.032 * s);
    putPart(unitSphere, toySky, x, y + 0.34 * s, z, 0.26 * s, 0.26 * s, 0.26 * s);
    putPart(unitSphere, toyTeal, x - 0.035 * s, y + 0.37 * s, z - 0.02 * s, 0.12 * s, 0.16 * s, 0.22 * s, 0, 0, 0.4);
    const ringGeo = new T.TorusGeometry(0.15 * s, 0.012 * s, 6, 28);
    putPart(ringGeo, toyGold, x, y + 0.34 * s, z, 1, 1, 1, 0.35, 0, 0.45);
  };

  const toyTrophy = (x: number, y: number, z: number, s = 1) => {
    putPart(unitBox, toyInk, x, y + 0.035 * s, z, 0.26 * s, 0.07 * s, 0.26 * s);
    putPart(unitCyl, toyGold, x, y + 0.14 * s, z, 0.07 * s, 0.16 * s, 0.07 * s);
    const cup = new T.CylinderGeometry(0.16 * s, 0.085 * s, 0.24 * s, 12);
    putPart(cup, toyGold, x, y + 0.35 * s, z, 1, 1, 1);
    const handleGeo = new T.TorusGeometry(0.065 * s, 0.015 * s, 6, 14);
    putPart(handleGeo, toyGold, x, y + 0.35 * s, z - 0.155 * s, 1, 1, 1, 0, Math.PI / 2, 0);
    putPart(handleGeo, toyGold, x, y + 0.35 * s, z + 0.155 * s, 1, 1, 1, 0, Math.PI / 2, 0);
    putPart(new T.OctahedronGeometry(0.055 * s), toyCoral, x, y + 0.52 * s, z, 1, 1.2, 1);
  };

  const toyPlant = (x: number, y: number, z: number, s = 1) => {
    putPart(unitCyl, planterMat, x, y + 0.11 * s, z, 0.22 * s, 0.22 * s, 0.22 * s);
    putPart(unitCyl, soilMat, x, y + 0.23 * s, z, 0.19 * s, 0.03 * s, 0.19 * s);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + 0.3;
      const tilt = 0.45 + (k % 3) * 0.16;
      putPart(
        leafGeo,
        k % 2 ? leafLight : leafMat,
        x + Math.cos(a) * 0.1 * s,
        y + (0.36 + (k % 2) * 0.06) * s,
        z + Math.sin(a) * 0.1 * s,
        0.095 * s,
        0.34 * s,
        0.06 * s,
        Math.cos(a) * tilt,
        a,
        Math.sin(a) * tilt,
      );
    }
  };

  // 1. Spacious classroom floor & subtle lab tile grid (56m x 48m) + restrained central slate reflection sheen
  const floorGlaze = new T.MeshStandardMaterial({
    color: 0x1c252b,
    roughness: 0.25,
    metalness: 0.22,
  });
  putBox(floorGlaze, 28, 0.012, 22, 0.4, 0.002, -4.5, false, true);
  putBox(floorMaterial, 56, 0.24, 48, 0, -0.125, -2, false, true);
  // Subtle projected light-reflection pools in front of Smartboard and side screens
  const poolMat = new T.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.06,
    depthWrite: false,
  });
  putBox(poolMat, 9.2, 0.004, 3.6, 0.4, 0.007, -11.4, false, false);
  putBox(poolMat, 3.8, 0.004, 2.2, -11.6, 0.007, -12.0, false, false);
  putBox(poolMat, 3.8, 0.004, 2.2, 12.2, 0.007, -12.0, false, false);
  const gridSpecs: BoxSpec[] = [];
  for (let x = -22; x <= 22; x += 2) {
    gridSpecs.push([x, 0.004, -2, 0.02, 0.008, 40]);
  }
  for (let z = -16; z <= 14; z += 2) {
    gridSpecs.push([0, 0.004, z, 44, 0.008, 0.02]);
  }
  addBoxInstances(root, unitBox, floorTrim, gridSpecs, false, false);

  // Subtle warm wood floor inlay framing the teaching stage
  putBox(woodDark, 18.4, 0.014, 0.14, 0.4, 0.007, -10.8, false, true);
  putBox(woodDark, 18.4, 0.014, 0.14, 0.4, 0.007, 6.2, false, true);

  // Subject floor guide strips connecting aisles to each discipline cluster
  const guidePairs: Array<[number, number, number, number, number, number]> = [
    [0x2dd4bf, 0.4, -5.6, 0.06, 8.8, 0.01],   // Central aisle -> Smartboard
    [0x38bdf8, -4.8, 2.2, 6.4, 0.06, 0.01],   // Optical aisle -> IT Sorter
    [0x10b981, -4.5, -5.8, 5.4, 0.06, 0.01],  // Center -> Tech Truss
    [0x22c55e, 4.6, -7.2, 5.2, 0.06, 0.01],   // Center -> Geography Globe
    [0x14b8a6, 7.6, -1.6, 5.2, 0.06, 0.01],   // Right aisle -> Chemistry Bench
    [0xf59e0b, -11.4, -4.8, 5.8, 0.06, 0.01], // Left aisle -> Physics stations
  ];
  for (const [col, gx, gz, gw, gd, gh] of guidePairs) {
    putBox(glowMaterial(col, 0.35, 0.55, 0.2), gw, gh, gd, gx, 0.009, gz, false, false);
  }

  // 2. Front Teaching Wall (z = -14.8) — spacious depth & zero clutter
  putBox(wallSlate, 46, 9.6, 0.4, 0, 4.8, -14.8, false, true);
  // Warm wood acoustic slat panels flanking the central smartboard
  const slatSpecs: BoxSpec[] = [];
  for (let i = 0; i < 20; i++) {
    slatSpecs.push([-14.8 + i * 0.42, 4.4, -14.52, 0.18, 8.2, 0.12]);
    slatSpecs.push([6.8 + i * 0.42, 4.4, -14.52, 0.18, 8.2, 0.12]);
  }
  addBoxInstances(root, unitBox, woodWarm, slatSpecs, false, true);
  // Baseboard trim
  putBox(woodDark, 46, 0.24, 0.16, 0, 0.12, -14.54, false, true);

  // 3. Central Teaching Platform / Lectern & Smartboard Cabinet (under Smartboard at x=0.4, z=-14.34)
  putBox(woodWarm, 11.4, 0.22, 2.4, 0.4, 0.11, -13.4, true, true);
  putBox(metalDark, 11.5, 0.04, 2.46, 0.4, 0.22, -13.4, false, true);
  // Low media credenza beneath the smartboard
  putBox(wallLight, 9.0, 0.82, 0.72, 0.4, 0.63, -14.12, true, true);
  putBox(benchWhite, 9.16, 0.06, 0.8, 0.4, 1.07, -14.12, false, true);
  // Subtle ambient LED strip behind the smartboard frame
  putBox(screenBackGlow, 9.6, 0.06, 0.05, 0.4, 6.62, -14.48, false, false);
  putBox(screenBackGlow, 9.6, 0.06, 0.05, 0.4, 1.72, -14.48, false, false);

  // Teacher's Smart Lectern (slightly to the left of the board)
  putBox(woodWarm, 1.35, 1.06, 0.72, -5.2, 0.75, -12.85, true, true);
  putBox(benchWhite, 1.44, 0.06, 0.82, -5.2, 1.31, -12.85, false, true);
  putBox(metalDark, 0.62, 0.05, 0.42, -5.2, 1.37, -12.82, false, true);

  // 4. Left & Right Science Cabinets + Educational Wall Posters
  putBox(woodDark, 4.2, 1.28, 0.72, -11.6, 0.64, -14.05, true, true);
  putBox(benchWhite, 4.32, 0.06, 0.8, -11.6, 1.31, -14.05, false, true);
  putBox(woodDark, 4.2, 1.28, 0.72, 12.2, 0.64, -14.05, true, true);
  putBox(benchWhite, 4.32, 0.06, 0.8, 12.2, 1.31, -14.05, false, true);

  // Colored reagent bottles & glassware silhouettes on the left/right lab cabinets
  const bottleColors = [0x2dd4bf, 0xf59e0b, 0x38bdf8, 0xfb7185, 0x34d399];
  for (let i = 0; i < 5; i++) {
    const mat = new T.MeshStandardMaterial({
      color: bottleColors[i],
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
    });
    const bx = -12.8 + i * 0.58;
    const body = new T.Mesh(unitCyl, mat);
    body.position.set(bx, 1.56, -14.0);
    body.scale.set(0.2, 0.44, 0.2);
    root.add(body);
    const cap = new T.Mesh(unitCyl, metalDark);
    cap.position.set(bx, 1.82, -14.0);
    cap.scale.set(0.11, 0.1, 0.11);
    root.add(cap);
  }
  // Books / teaching binders on right cabinet
  const bookColors = [0x0d9488, 0xd97706, 0x4f46e5, 0x0891b2, 0x059669, 0xe11d48];
  for (let i = 0; i < 6; i++) {
    putBox(
      standard(bookColors[i], 0.7, 0.08, 0.2),
      0.16,
      0.46 + (i % 3) * 0.06,
      0.34,
      10.9 + i * 0.22,
      1.56 + (i % 3) * 0.03,
      -14.0,
      false,
      true,
    );
  }

  // Educational Live Side Screens (Periodic Table Orbital + Core Laws Harmonic Wave)
  const periodicPainter = createSideScreenPainter("periodic");
  const periodicBoard = new T.Mesh(
    new T.PlaneGeometry(3.8, 2.38),
    new T.MeshBasicMaterial({ map: periodicPainter.texture }),
  );
  periodicBoard.position.set(-11.6, 3.85, -14.42);
  putBox(metalDark, 3.94, 2.52, 0.08, -11.6, 3.85, -14.48, false, false);

  const formulaPainter = createSideScreenPainter("formulas");
  const formulaBoard = new T.Mesh(
    new T.PlaneGeometry(3.8, 2.38),
    new T.MeshBasicMaterial({ map: formulaPainter.texture }),
  );
  formulaBoard.position.set(12.2, 3.85, -14.42);
  putBox(metalDark, 3.94, 2.52, 0.08, 12.2, 3.85, -14.48, false, false);

  // 5. Left & Right Classroom Side Walls (x = ±22.4)
  putBox(wallSlate, 0.4, 9.6, 38, -22.4, 4.8, -2, false, true);
  putBox(wallSlate, 0.4, 9.6, 38, 22.4, 4.8, -2, false, true);

  // Left wall space-exploration poster gallery in the old window bays
  const posterFrames = SPACE_POSTERS.map((spec, i) => ({
    spec,
    z: [-9.5, -3.5, 2.5][i],
  }));
  for (const f of posterFrames) {
    putBox(metalDark, 0.14, 4.52, 4.12, -22.09, 4.5, f.z, false, false);
    putBox(woodWarm, 0.05, 4.24, 0.07, -22.02, 4.5, f.z - 1.96, false, false);
    putBox(woodWarm, 0.05, 4.24, 0.07, -22.02, 4.5, f.z + 1.96, false, false);
  }
  // Right wall warm wood shelving strips with curated miniature toys and books
  for (const y of [2.4, 3.8, 5.2]) {
    putBox(woodWarm, 0.46, 0.08, 22, 21.95, y, -3.5, false, true);
  }
  const shelfX = 21.92;
  toyRover(shelfX, 2.44, -12.0, 1.1);
  toyRobot(shelfX, 2.44, -8.8, 1.02);
  toyRocket(shelfX, 2.44, -5.4, 1.0);
  toyGlobe(shelfX, 2.44, -1.8, 1.12);
  toyPlant(shelfX, 2.44, 2.0, 1.1);
  toyTrophy(shelfX, 2.44, 5.0, 1.1);
  toyBooks(shelfX, 3.84, -11.2, 1.15);
  toyGyro(shelfX, 3.84, -7.6, 1.05);
  toyRover(shelfX, 3.84, -4.0, 1.0);
  toyRobot(shelfX, 3.84, -0.4, 1.0);
  toyBooks(shelfX, 3.84, 3.2, 1.1);
  toyPlant(shelfX, 3.84, 6.0, 1.0);
  toyBooks(shelfX, 5.24, -12.8, 0.85);
  toyGyro(shelfX, 5.24, -2.2, 0.9);
  toyPlant(shelfX, 5.24, 1.3, 0.95);
  toyBooks(shelfX, 5.24, 4.7, 0.9);

  // Corner greenery in tapered ceramic planters with layered broad leaves
  for (const px of [-18.8, 18.8]) {
    const pot = new T.CylinderGeometry(0.52, 0.38, 0.78, 10);
    putPart(pot, planterMat, px, 0.45, -13.4);
    const rim = new T.TorusGeometry(0.5, 0.045, 8, 20);
    putPart(rim, planterMat, px, 0.84, -13.4, 1, 1, 1, Math.PI / 2);
    putPart(unitCyl, soilMat, px, 0.83, -13.4, 0.92, 0.04, 0.92);
    for (let k = 0; k < 11; k++) {
      const a = k * 2.39996;
      const r = 0.14 + (k % 3) * 0.09;
      const h = 0.95 + (k % 4) * 0.13;
      const tilt = 0.5 + (k % 3) * 0.12;
      putPart(
        unitCyl,
        leafMat,
        px + Math.cos(a) * r * 0.5,
        h - 0.12,
        -13.4 + Math.sin(a) * r * 0.5,
        0.028,
        0.55 + (k % 3) * 0.08,
        0.028,
        Math.cos(a) * 0.25,
        0,
        Math.sin(a) * 0.25,
      );
      putPart(
        leafGeo,
        k % 2 ? leafLight : leafMat,
        px + Math.cos(a) * (r + 0.22),
        h + 0.08,
        -13.4 + Math.sin(a) * (r + 0.22),
        0.2,
        0.72,
        0.12,
        Math.cos(a) * tilt,
        a,
        Math.sin(a) * tilt,
      );
    }
  }

  // Framed "感动中国人物" portrait cards flanking the smartboard and on the right wall
  const portraitFrames: Array<{
    spec: HallPortrait;
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    wall: "front" | "right";
  }> = [
    { spec: HALL_PORTRAITS[0], x: -5.57, y: 5.25, z: -14.5, w: 1.08, h: 1.52, wall: "front" },
    { spec: HALL_PORTRAITS[1], x: 5.96, y: 5.25, z: -14.5, w: 1.08, h: 1.52, wall: "front" },
    { spec: HALL_PORTRAITS[2], x: 22.15, y: 6.75, z: -10.6, w: 1.48, h: 2.08, wall: "right" },
    { spec: HALL_PORTRAITS[3], x: 22.15, y: 6.75, z: -7.7, w: 1.48, h: 2.08, wall: "right" },
    { spec: HALL_PORTRAITS[4], x: 22.15, y: 6.75, z: -4.8, w: 1.48, h: 2.08, wall: "right" },
  ];
  for (const f of portraitFrames) {
    if (f.wall === "front") {
      putBox(woodDark, f.w + 0.14, f.h + 0.14, 0.08, f.x, f.y, f.z, false, false);
    } else {
      putBox(woodDark, 0.08, f.h + 0.14, f.w + 0.14, f.x, f.y, f.z, false, false);
    }
  }

  // 6. Ceiling Acoustic Baffles & Modern Linear Classroom Pendant Lamps
  const baffleSpecs: BoxSpec[] = [];
  for (let z = -12; z <= 12; z += 4) {
    baffleSpecs.push([0, 8.85, z, 40, 0.24, 0.14]);
  }
  addBoxInstances(root, unitBox, woodDark, baffleSpecs, false, false);

  const lampSpecs: BoxSpec[] = [
    [0.4, 7.95, -8.8, 9.6, 0.07, 0.22],
    [0.4, 7.95, 2.2, 9.6, 0.07, 0.22],
    [-10.4, 7.95, -3.2, 6.2, 0.07, 0.22],
    [10.8, 7.95, -3.2, 6.2, 0.07, 0.22],
  ];
  addBoxInstances(root, unitBox, warmLightMat, lampSpecs, false, false);
  const lampHousingSpecs: BoxSpec[] = lampSpecs.map(
    ([x, y, z, w]) => [x, y + 0.07, z, w + 0.2, 0.09, 0.28] as const,
  );
  addBoxInstances(root, unitBox, metalDark, lampHousingSpecs, false, false);
  const rodSpecs: BoxSpec[] = [];
  for (const [x, y, z, w] of lampSpecs) {
    rodSpecs.push([x - w * 0.36, y + 0.42, z, 0.03, 0.64, 0.03]);
    rodSpecs.push([x + w * 0.36, y + 0.42, z, 0.03, 0.64, 0.03]);
  }
  addBoxInstances(root, unitBox, metalSilver, rodSpecs, false, false);

  // Merge all static architectural meshes for crisp 60fps performance
  mergeStaticMeshes(root, undefined, "architecture");
  // Add textured posters after merge so their maps stay intact
  root.add(periodicBoard, formulaBoard);
  for (const f of portraitFrames) {
    const board = new T.Mesh(
      new T.PlaneGeometry(f.w, f.h),
      new T.MeshBasicMaterial({ map: createHallPortraitTexture(f.spec) }),
    );
    if (f.wall === "front") {
      board.position.set(f.x, f.y, f.z + 0.045);
    } else {
      board.position.set(f.x - 0.045, f.y, f.z);
      board.rotation.y = -Math.PI / 2;
    }
    root.add(board);
  }
  for (const f of posterFrames) {
    const board = new T.Mesh(
      new T.PlaneGeometry(3.78, 4.2),
      new T.MeshBasicMaterial({ map: createSpacePosterTexture(f.spec) }),
    );
    board.position.set(-21.99, 4.5, f.z);
    board.rotation.y = Math.PI / 2;
    root.add(board);
  }

  // 7. Warm Modern Classroom 3-Point + Ambient Lighting
  const hemi = new T.HemisphereLight(0xeef5f7, 0x2a241e, 1.05);
  hemi.name = "theater-hemisphere";
  const key = new T.DirectionalLight(0xfff4e2, 1.15);
  key.name = "theater-key";
  key.position.set(5, 11, 9);
  const rim = new T.DirectionalLight(0x88d8d4, 0.42);
  rim.name = "theater-rim";
  rim.position.set(-12, 7.5, -5);
  root.add(hemi, key, rim);

  let lastDraw = -1;
  return (sec: number) => {
    if (sec - lastDraw < 0.08) return;
    lastDraw = sec;
    periodicPainter.draw(sec);
    formulaPainter.draw(sec);
  };
}
