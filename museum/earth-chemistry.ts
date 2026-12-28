import * as T from "three";
import { StageKit, BoxSpec, standard, addGlow, finishStage, addBox, addRound, addCylinder, addRod, addRing, addBoxInstances, addFeet } from "./stage-kit";
export function buildGlobeStage(kit: StageKit) {
  const root = kit.root;
  const surfaceY = 0.3;

  const terrace = new T.Mesh(
    new T.CylinderGeometry(2.68, 2.84, 0.14, 8),
    kit.mats.graphite,
  );
  terrace.position.y = 0.07;
  terrace.rotation.y = Math.PI / 8;
  terrace.castShadow = true;
  terrace.receiveShadow = true;
  terrace.name = "globe-observation-terrace";
  root.add(terrace);
  kit.pickMeshes.push(terrace);

  const plinth = new T.Mesh(
    new T.CylinderGeometry(0.95, 1.05, 0.16, 32),
    kit.mats.deck,
  );
  plinth.position.y = 0.22;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  plinth.name = "globe-calibration-plinth";
  root.add(plinth);
  kit.pickMeshes.push(plinth);

  addBox(kit, root, kit.mats.steelDark, 1.1, 0.07, 1.42, 0, 0.2, 1.18);
  addBox(
    kit,
    root,
    kit.mats.steelDark,
    1.38,
    0.07,
    0.72,
    -1.24,
    0.2,
    0.05,
    Math.PI / 5,
  );
  addBox(
    kit,
    root,
    kit.mats.steelDark,
    1.38,
    0.07,
    0.72,
    1.24,
    0.2,
    0.05,
    -Math.PI / 5,
  );
  addBox(
    kit,
    root,
    kit.accentSoft,
    0.72,
    0.02,
    0.08,
    0,
    0.243,
    1.85,
    0,
    false,
    false,
  );

  const ringGroup = new T.Group();
  ringGroup.rotation.y = Math.PI * 0.73;
  root.add(ringGroup);
  addRing(
    ringGroup,
    kit.mats.steelDark,
    1.86,
    0.05,
    0,
    0.205,
    0,
    Math.PI / 2,
    0,
    0,
    Math.PI * 1.34,
    64,
  );
  addRing(
    root,
    kit.mats.steelDark,
    2.61,
    0.035,
    0,
    0.145,
    0,
    Math.PI / 2,
    0,
    0,
    Math.PI * 2,
    64,
  );
  addRing(
    root,
    kit.accentSoft,
    2.36,
    0.018,
    0,
    0.151,
    0,
    Math.PI / 2,
    0,
    0,
    Math.PI * 1.18,
    64,
  );

  const arc = addRing(
    root,
    kit.mats.steelDark,
    1.82,
    0.047,
    0,
    1.55,
    -0.52,
    0,
    0,
    -Math.PI * 0.06,
    Math.PI * 1.12,
    64,
  );
  arc.name = "globe-calibration-arc";
  for (let index = 0; index < 9; index++) {
    const angle = -Math.PI * 0.06 + (index / 8) * Math.PI * 1.12;
    const length = index % 2 === 0 ? 0.14 : 0.085;
    const tick = new T.Mesh(kit.box, kit.accentSoft);
    tick.position.set(
      Math.cos(angle) * 1.82,
      1.55 + Math.sin(angle) * 1.82,
      -0.475,
    );
    tick.scale.set(0.035, length, 0.055);
    tick.rotation.z = angle - Math.PI / 2;
    tick.castShadow = false;
    tick.receiveShadow = false;
    root.add(tick);
  }
  for (const angle of [-Math.PI * 0.06, Math.PI * 1.06]) {
    const x = Math.cos(angle) * 1.82;
    const y = 1.55 + Math.sin(angle) * 1.82;
    addCylinder(
      kit,
      root,
      kit.mats.steelDark,
      0.09,
      y - 0.14,
      x,
      (y + 0.14) / 2,
      -0.52,
    );
    addCylinder(kit, root, kit.mats.steel, 0.12, 0.07, x, y, -0.52);
    addCylinder(kit, root, kit.accent, 0.06, 0.09, x, y, -0.46);
  }

  addRound(kit, root, kit.mats.graphite, 0.72, 0.86, 0.58, -2.02, 0.43, 0.56);
  const console = new T.Group();
  console.position.set(-2.02, 0.91, 0.65);
  console.rotation.x = -0.36;
  root.add(console);
  addRound(kit, console, kit.mats.steelDark, 0.72, 0.11, 0.46, 0, 0, 0);
  addBox(kit, console, kit.mats.black, 0.51, 0.02, 0.29, 0, 0.07, -0.03);
  addBox(
    kit,
    console,
    kit.accentSoft,
    0.32,
    0.014,
    0.035,
    0,
    0.084,
    -0.13,
    0,
    false,
    false,
  );
  addBox(
    kit,
    console,
    kit.accent,
    0.08,
    0.02,
    0.075,
    0.18,
    0.082,
    0.11,
    0,
    false,
    false,
  );

  const terraceTicks: BoxSpec[] = [];
  for (let index = 0; index < 10; index++) {
    const angle = Math.PI * (0.2 + index * 0.075);
    terraceTicks.push([
      Math.cos(angle) * 2.5,
      0.148,
      Math.sin(angle) * 2.5,
      0.24,
      0.016,
      0.055,
      -angle + Math.PI / 2,
    ]);
  }
  addBoxInstances(root, kit.box, kit.mats.steel, terraceTicks, false, false);

  return finishStage(kit, surfaceY);
}

export function buildChemistryStage(kit: StageKit) {
  const root = kit.root;
  const surfaceY = 0.68;
  const warm = addGlow(kit, 0xe8b16e, 0.26, 0.86, 0.36, 0.34);
  const glass = new T.MeshPhysicalMaterial({
    color: 0xa7dce0,
    roughness: 0.12,
    metalness: 0,
    transparent: true,
    opacity: 0.24,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.8,
    depthWrite: false,
  });
  const copper = standard(0xa46f42, 0.32, 0.82, 0.52);

  const top = addRound(kit, root, kit.mats.deck, 5.15, 0.15, 2.35, 0, 0.605, 0);
  top.name = "chemistry-wet-bench-top";
  kit.pickMeshes.push(top);

  for (const x of [-2.03, 2.03]) {
    for (const z of [-0.78, 0.78]) {
      addBox(kit, root, kit.mats.steelDark, 0.14, 0.53, 0.14, x, 0.27, z);
    }
    addBox(kit, root, kit.mats.steel, 0.09, 0.09, 1.62, x, 0.18, 0);
    addBox(kit, root, kit.mats.steelDark, 0.08, 0.08, 1.56, x, 0.47, 0);
    addRod(
      kit,
      root,
      kit.mats.steelDark,
      new T.Vector3(x, 0.18, -0.68),
      new T.Vector3(x, 0.52, 0.68),
      0.025,
    );
  }
  addBox(kit, root, kit.mats.steelDark, 4.12, 0.08, 0.09, 0, 0.47, -0.78);
  addBox(kit, root, kit.mats.steelDark, 4.12, 0.08, 0.09, 0, 0.47, 0.78);
  addRound(kit, root, kit.mats.black, 4.3, 0.06, 1.7, 0, 0.17, 0);
  addFeet(
    kit,
    root,
    [
      [-2.03, -0.78],
      [-2.03, 0.78],
      [0, -0.78],
      [0, 0.78],
      [2.03, -0.78],
      [2.03, 0.78],
    ],
    0.09,
  );

  addBox(kit, root, kit.mats.black, 4.72, 0.18, 0.075, 0, 0.51, 1.185);
  addBox(kit, root, kit.mats.steelDark, 4.86, 0.05, 0.17, 0, 0.665, 1.15);
  addBox(
    kit,
    root,
    kit.accentSoft,
    1.55,
    0.026,
    0.028,
    1.32,
    0.5,
    1.23,
    0,
    false,
    false,
  );
  addRound(kit, root, kit.mats.graphite, 1.0, 0.42, 1.1, 1.65, 0.4, 0);
  const cabinetVents: BoxSpec[] = Array.from({ length: 5 }, (_, index) => [
    1.65,
    0.27 + index * 0.065,
    0.556,
    0.58,
    0.024,
    0.018,
  ]);
  addBoxInstances(root, kit.box, kit.mats.black, cabinetVents);

  addBox(kit, root, kit.mats.steelDark, 4.78, 0.42, 0.13, 0, 0.9, -1.13);
  addBox(kit, root, kit.mats.steel, 4.85, 0.075, 0.18, 0, 1.13, -1.08);
  addBox(kit, root, copper, 4.45, 0.045, 0.045, 0, 0.47, -1.04);
  const outlets: BoxSpec[] = Array.from({ length: 4 }, (_, index) => [
    -1.72 + index * 1.15,
    0.92,
    -1.055,
    0.28,
    0.16,
    0.035,
  ]);
  addBoxInstances(root, kit.box, kit.mats.black, outlets);
  for (const x of [-1.72, -0.57, 0.58, 1.73]) {
    addBox(
      kit,
      root,
      kit.accentSoft,
      0.09,
      0.02,
      0.018,
      x - 0.05,
      0.96,
      -1.028,
      0,
      false,
      false,
    );
    addBox(
      kit,
      root,
      kit.mats.steel,
      0.025,
      0.07,
      0.018,
      x + 0.05,
      0.92,
      -1.026,
    );
  }

  const shield = addBox(
    kit,
    root,
    glass,
    3.1,
    0.58,
    0.03,
    0.5,
    1.04,
    -1.02,
    0,
    false,
    false,
  );
  shield.name = "chemistry-glass-shield";
  for (const x of [-1.08, 2.08]) {
    addCylinder(kit, root, kit.mats.steel, 0.035, 0.66, x, 1.03, -1.015);
  }
  addBox(kit, root, kit.mats.graphite, 3.1, 0.06, 0.43, 0.5, 1.44, -0.92);
  for (const x of [-0.72, 1.72]) {
    addRod(
      kit,
      root,
      kit.mats.steelDark,
      new T.Vector3(x, 1.13, -1.02),
      new T.Vector3(x, 1.41, -1.02),
      0.028,
    );
  }

  const vialSpecs: Array<readonly [number, number, number, number]> = [
    [1.44, 0.075, 0.24, -0.93],
    [1.7, 0.058, 0.18, -0.92],
    [1.89, 0.047, 0.14, -0.93],
  ];
  for (const [x, radius, height, z] of vialSpecs) {
    const vial = new T.Mesh(
      new T.CylinderGeometry(radius, radius * 0.9, height, 20, 1, true),
      glass,
    );
    vial.position.set(x, 1.47 + height / 2, z);
    vial.castShadow = false;
    root.add(vial);
    addCylinder(kit, root, kit.mats.steelDark, radius * 0.86, 0.02, x, 1.48, z);
    addCylinder(
      kit,
      root,
      kit.accent,
      radius * 1.05,
      0.045,
      x,
      1.47 + height,
      z,
    );
  }

  for (const x of [-2.25, 2.35]) {
    addBox(kit, root, kit.mats.steelDark, 0.075, 1.28, 0.075, x, 1.32, -1.14);
  }
  addBox(kit, root, kit.mats.steelDark, 4.7, 0.1, 0.13, 0.05, 1.98, -1.14);
  addBox(
    kit,
    root,
    kit.accent,
    2.7,
    0.032,
    0.04,
    0.55,
    1.91,
    -1.06,
    0,
    false,
    false,
  );
  addBox(kit, root, warm, 1.1, 0.03, 0.04, -1.25, 1.91, -1.06, 0, false, false);

  addCylinder(kit, root, kit.mats.steel, 0.045, 1.0, -2.3, 1.18, -0.63);
  addRod(
    kit,
    root,
    kit.mats.steel,
    new T.Vector3(-2.3, 1.67, -0.63),
    new T.Vector3(-2.3, 1.67, -0.22),
    0.045,
  );
  addRod(
    kit,
    root,
    kit.mats.steel,
    new T.Vector3(-2.3, 1.67, -0.22),
    new T.Vector3(-2.3, 1.54, -0.15),
    0.045,
  );
  addRing(
    kit.root,
    kit.mats.steel,
    0.2,
    0.035,
    -2.3,
    0.705,
    -0.23,
    Math.PI / 2,
    0,
    0,
    Math.PI * 2,
    32,
  );
  addCylinder(kit, root, kit.accent, 0.07, 0.1, -2.3, 1.15, -0.58, Math.PI / 2);

  return finishStage(kit, surfaceY);
}
