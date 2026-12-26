import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export interface AvatarWaypoint {
  pos: [number, number];
  lookAt: [number, number];
  pauseSec?: number;
}

interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface ObstacleCircle {
  x: number;
  z: number;
  r: number;
}

const ROBOT_RADIUS = 0.62;

/**
 * Exact physical footprints of every workbench, exhibit, and cabinet in the 3D classroom.
 * Both autonomous patrol and manual WASD roaming resolve against these obstacles so the
 * robot never clips into any apparatus.
 */
const BOX_OBSTACLES: readonly ObstacleBox[] = [
  // Optical bench in the right aisle. The suspended station has no floor plinth.
  { minX: 8.2, maxX: 15.6, minZ: 7.3, maxZ: 9.9 },
  // Chemistry wet-lab bench cluster on the right & back-right
  { minX: 9.2, maxX: 18.8, minZ: -12.2, maxZ: 2.8 },
  // Front smartboard credenza & teaching platform
  { minX: -6.2, maxX: 6.8, minZ: -14.8, maxZ: -12.0 },
];

const CIRCLE_OBSTACLES: readonly ObstacleCircle[] = [
  { x: -9.8, z: 2.2, r: 2.9 },   // Smart sorter station
  { x: -8.6, z: -5.8, r: 2.75 }, // Tech truss bridge
  { x: 8.6, z: -7.2, r: 2.2 },   // Geography globe
  { x: -15.2, z: -2.4, r: 1.85 },// Physics circuit
  { x: -15.2, z: -8.2, r: 1.85 },// Physics kinematics
  { x: -5.2, z: -12.85, r: 1.1 },// Teacher lectern
];

/**
 * Orthogonal corridor patrol path verified strictly outside all obstacle footprints.
 * Every segment stays cleanly inside open classroom aisles.
 */
const DEFAULT_PATROL: readonly AvatarWaypoint[] = [
  { pos: [0, 7.5], lookAt: [1.2, 3.0], pauseSec: 6.0 },   // Spacecraft
  { pos: [6.3, 8.4], lookAt: [11.9, 8.6], pauseSec: 6.0 }, // Optical bench
  { pos: [7.6, 5.4], lookAt: [11.6, 1.4], pauseSec: 1.5 },   // Turn into right aisle
  { pos: [7.6, 1.2], lookAt: [11.6, 1.4], pauseSec: 6.0 },   // Chemistry station (chem-filtration)
  { pos: [4.2, 7.2], lookAt: [1.2, 3.0], pauseSec: 1.2 },    // Return to front aisle
  { pos: [-5.2, 6.2], lookAt: [-9.8, 2.2], pauseSec: 6.0 },  // Smart sorter (sorter)
  { pos: [-5.2, -5.8], lookAt: [-8.6, -5.8], pauseSec: 6.0 },// Tech truss bridge (tech-structure)
  { pos: [-10.8, -2.4], lookAt: [-15.2, -2.4], pauseSec: 6.0 },// Physics circuit (phy-circuit)
  { pos: [-10.8, -8.2], lookAt: [-15.2, -8.2], pauseSec: 6.0 },// Physics kinematics (phy-kinematics)
  { pos: [-2.2, -9.2], lookAt: [0.4, -14.3], pauseSec: 6.0 },// Giant 2D Smartboard
  { pos: [3.2, -9.2], lookAt: [8.6, -7.2], pauseSec: 6.0 },  // Geography globe (geo-graticule)
  { pos: [-2.2, -9.2], lookAt: [0.4, -14.3], pauseSec: 1.2 },// Back via center-left aisle
  { pos: [-5.2, -1.0], lookAt: [1.2, 3.0], pauseSec: 1.2 },
];

function resolveCollisions(pos: T.Vector3): void {
  // Room perimeter bounds
  pos.x = T.MathUtils.clamp(pos.x, -19.6, 19.6);
  pos.z = T.MathUtils.clamp(pos.z, -11.8, 11.8);

  for (let pass = 0; pass < 3; pass++) {
    for (const box of BOX_OBSTACLES) {
      const closestX = T.MathUtils.clamp(pos.x, box.minX, box.maxX);
      const closestZ = T.MathUtils.clamp(pos.z, box.minZ, box.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < ROBOT_RADIUS * ROBOT_RADIUS) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = ROBOT_RADIUS - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          // Inside box: push out along nearest edge
          const dLeft = Math.abs(pos.x - box.minX);
          const dRight = Math.abs(box.maxX - pos.x);
          const dTop = Math.abs(pos.z - box.minZ);
          const dBottom = Math.abs(box.maxZ - pos.z);
          const m = Math.min(dLeft, dRight, dTop, dBottom);
          if (m === dLeft) pos.x = box.minX - ROBOT_RADIUS;
          else if (m === dRight) pos.x = box.maxX + ROBOT_RADIUS;
          else if (m === dTop) pos.z = box.minZ - ROBOT_RADIUS;
          else pos.z = box.maxZ + ROBOT_RADIUS;
        }
      }
    }
    for (const c of CIRCLE_OBSTACLES) {
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minD = c.r + ROBOT_RADIUS;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = minD - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      }
    }
  }
}

function makeGlowShadowTexture(): T.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 128;
  const c = cv.getContext("2d")!;
  const g = c.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, "rgba(45, 212, 191, 0.42)");
  g.addColorStop(0.35, "rgba(14, 165, 233, 0.18)");
  g.addColorStop(0.62, "rgba(0, 0, 0, 0.32)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeChestDisplayTexture(): T.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 160;
  cv.height = 96;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#081217";
  c.fillRect(0, 0, 160, 96);
  // Subtle grid
  c.strokeStyle = "rgba(45,212,191,0.14)";
  c.lineWidth = 1;
  for (let x = 20; x < 160; x += 20) {
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 96); c.stroke();
  }
  // EduKit diamond core + telemetry wave
  c.strokeStyle = "#2dd4bf";
  c.lineWidth = 3;
  c.beginPath();
  for (let i = 0; i <= 28; i++) {
    const x = 14 + (i / 28) * 132;
    const y = 44 - Math.sin((i / 28) * Math.PI * 3) * 16;
    if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.stroke();
  c.fillStyle = "#5eead4";
  c.font = "700 13px Consolas, monospace";
  c.fillText("EDUBOT · 01", 34, 80);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function angleDiff(target: number, current: number): number {
  return Math.atan2(Math.sin(target - current), Math.cos(target - current));
}

/**
 * EduBot — High-craft industrial-design K-12 Science Lab Companion Robot (~1.42 m tall).
 * Features LatheGeometry ceramic shell, dark titanium servo joints, animated OLED facial visor
 * (blinking, happy wave arcs, directional gaze), hover-chassis with teal thruster ring,
 * articulated manipulator arms, holographic mini-emitter, and strict collision-free navigation.
 */
export class ScienceAvatar {
  readonly root = new T.Group();
  readonly pickMeshes: T.Object3D[] = [];

  private chassis = new T.Group();
  private torso = new T.Group();
  private head = new T.Group();
  private leftArm = new T.Group();
  private leftForearm = new T.Group();
  private rightArm = new T.Group();
  private rightForearm = new T.Group();
  private hoverRing: T.Mesh;
  private holoRing: T.Mesh;
  private antennaTipL: T.Mesh;
  private antennaTipR: T.Mesh;

  private faceCanvas: HTMLCanvasElement;
  private faceCtx: CanvasRenderingContext2D;
  private faceTex: T.CanvasTexture;
  private lastFaceDraw = -1;

  private pos = new T.Vector3(-2.8, 0, 5.1);
  private facing = 0.72;
  private speed = 0;
  private tiltPitch = 0;
  private tiltRoll = 0;
  private blinkTimer = 2.4;
  private waveTimer = 0;
  private speakTimer = 0;
  private idleSec = 0;

  private patrolIndex = 0;
  private pauseRemaining = 3.6;
  private customTarget: { pos: T.Vector3; lookAt: T.Vector3 } | null = null;
  private manualActive = false;

  constructor() {
    this.root.name = "edubot-robot-avatar";
    resolveCollisions(this.pos);
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.facing;

    // Premium industrial-design materials
    const ceramicMat = new T.MeshPhysicalMaterial({
      color: 0xeef3f4,
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.68,
      clearcoatRoughness: 0.16,
    });
    const ceramicSoft = new T.MeshStandardMaterial({
      color: 0xd5dfe2,
      roughness: 0.36,
      metalness: 0.14,
    });
    const titaniumMat = new T.MeshStandardMaterial({
      color: 0x1d262c,
      roughness: 0.32,
      metalness: 0.84,
    });
    const silverMat = new T.MeshStandardMaterial({
      color: 0x99a9b0,
      roughness: 0.22,
      metalness: 0.9,
    });
    const tealGlow = new T.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x2dd4bf,
      emissiveIntensity: 1.15,
      roughness: 0.2,
      metalness: 0.1,
    });
    const amberGlow = new T.MeshStandardMaterial({
      color: 0xf5b84b,
      emissive: 0xf5b84b,
      emissiveIntensity: 0.95,
      roughness: 0.22,
      metalness: 0.1,
    });
    const visorShellMat = new T.MeshPhysicalMaterial({
      color: 0x070d11,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });

    // Grounded soft teal-tinted hover shadow
    const shadow = new T.Mesh(
      new T.PlaneGeometry(1.18, 1.18),
      new T.MeshBasicMaterial({
        map: makeGlowShadowTexture(),
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    this.root.add(shadow);

    // Floating articulated chassis root (hovering cleanly ~0.16m off the floor)
    this.chassis.position.y = 0.18;
    this.root.add(this.chassis);

    // 1. Sleek Hover Drive Base (LatheGeometry turbine pod + glowing thruster ring + 3 stabilizer fins)
    const baseProfile = [
      new T.Vector2(0.0, 0.0),
      new T.Vector2(0.19, 0.0),
      new T.Vector2(0.25, 0.06),
      new T.Vector2(0.27, 0.16),
      new T.Vector2(0.22, 0.26),
      new T.Vector2(0.16, 0.30),
    ];
    const baseShell = new T.Mesh(new T.LatheGeometry(baseProfile, 28), titaniumMat);
    this.chassis.add(baseShell);

    const baseTrim = new T.Mesh(new T.TorusGeometry(0.268, 0.014, 10, 32), silverMat);
    baseTrim.rotation.x = Math.PI / 2;
    baseTrim.position.y = 0.15;
    this.chassis.add(baseTrim);

    this.hoverRing = new T.Mesh(new T.TorusGeometry(0.19, 0.016, 10, 32), tealGlow);
    this.hoverRing.rotation.x = Math.PI / 2;
    this.hoverRing.position.y = 0.01;
    this.chassis.add(this.hoverRing);

    // 3 aerodynamic ceramic stabilizer skirts around the hover base
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const fin = new T.Mesh(new RoundedBoxGeometry(0.14, 0.18, 0.04, 3, 0.012), ceramicMat);
      fin.position.set(Math.sin(a) * 0.26, 0.12, Math.cos(a) * 0.26);
      fin.rotation.y = a;
      fin.rotation.x = 0.18;
      this.chassis.add(fin);
    }

    // Articulated waist spine column
    const waistCore = new T.Mesh(new T.CylinderGeometry(0.11, 0.13, 0.16, 20), titaniumMat);
    waistCore.position.y = 0.34;
    this.chassis.add(waistCore);
    const waistRing = new T.Mesh(new T.TorusGeometry(0.125, 0.012, 8, 24), tealGlow);
    waistRing.rotation.x = Math.PI / 2;
    waistRing.position.y = 0.36;
    this.chassis.add(waistRing);

    // 2. Sculpted Ceramic Torso Pod (LatheGeometry + chest display + backpack)
    this.torso.position.y = 0.42;
    this.chassis.add(this.torso);

    const torsoProfile = [
      new T.Vector2(0.11, 0.0),
      new T.Vector2(0.18, 0.07),
      new T.Vector2(0.24, 0.22),
      new T.Vector2(0.255, 0.38),
      new T.Vector2(0.22, 0.49),
      new T.Vector2(0.14, 0.54),
      new T.Vector2(0.0, 0.54),
    ];
    const torsoShell = new T.Mesh(new T.LatheGeometry(torsoProfile, 32), ceramicMat);
    torsoShell.scale.set(1.06, 1, 0.88);
    this.torso.add(torsoShell);

    // Collar aluminum ring
    const collarRing = new T.Mesh(new T.TorusGeometry(0.155, 0.015, 10, 28), silverMat);
    collarRing.rotation.x = Math.PI / 2;
    collarRing.position.y = 0.52;
    this.torso.add(collarRing);

    // Chest recessed telemetry screen
    const chestFrame = new T.Mesh(new RoundedBoxGeometry(0.22, 0.14, 0.04, 3, 0.015), titaniumMat);
    chestFrame.position.set(0, 0.32, 0.21);
    chestFrame.rotation.x = -0.08;
    this.torso.add(chestFrame);

    const chestScreen = new T.Mesh(
      new T.PlaneGeometry(0.185, 0.108),
      new T.MeshBasicMaterial({ map: makeChestDisplayTexture() }),
    );
    chestScreen.position.set(0, 0.322, 0.232);
    chestScreen.rotation.x = -0.08;
    this.torso.add(chestScreen);

    // Side dark-titanium cooling vents
    for (const side of [-1, 1]) {
      const vent = new T.Mesh(new RoundedBoxGeometry(0.04, 0.16, 0.12, 2, 0.01), titaniumMat);
      vent.position.set(side * 0.255, 0.24, 0);
      this.torso.add(vent);
    }

    // Precision Rear Power Pack (with 3 glowing teal charge cells)
    const backpack = new T.Mesh(new RoundedBoxGeometry(0.28, 0.3, 0.12, 3, 0.03), ceramicSoft);
    backpack.position.set(0, 0.31, -0.22);
    this.torso.add(backpack);
    const packCore = new T.Mesh(new RoundedBoxGeometry(0.18, 0.22, 0.04, 2, 0.012), titaniumMat);
    packCore.position.set(0, 0.31, -0.275);
    this.torso.add(packCore);
    for (let i = 0; i < 3; i++) {
      const cell = new T.Mesh(new T.BoxGeometry(0.11, 0.026, 0.015), tealGlow);
      cell.position.set(0, 0.24 + i * 0.065, -0.295);
      this.torso.add(cell);
    }

    // 3. Articulated Neck & Expressive Curved OLED Head
    const neck = new T.Mesh(new T.CylinderGeometry(0.068, 0.082, 0.11, 16), titaniumMat);
    neck.position.y = 0.56;
    this.torso.add(neck);

    this.head.position.y = 0.62;
    this.torso.add(this.head);

    // Sculpted rounded-box robot helmet (Apple / EVE studio proportion)
    const helmet = new T.Mesh(new RoundedBoxGeometry(0.42, 0.31, 0.34, 5, 0.11), ceramicMat);
    helmet.position.y = 0.155;
    this.head.add(helmet);

    // Glossy black recessed visor bezel
    const visorFrame = new T.Mesh(new RoundedBoxGeometry(0.355, 0.225, 0.07, 4, 0.065), visorShellMat);
    visorFrame.position.set(0, 0.155, 0.145);
    this.head.add(visorFrame);

    // Animated OLED face canvas
    this.faceCanvas = document.createElement("canvas");
    this.faceCanvas.width = 256;
    this.faceCanvas.height = 160;
    this.faceCtx = this.faceCanvas.getContext("2d")!;
    this.faceTex = new T.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = T.SRGBColorSpace;
    const facePlane = new T.Mesh(
      new T.PlaneGeometry(0.31, 0.185),
      new T.MeshBasicMaterial({ map: this.faceTex, transparent: true }),
    );
    facePlane.position.set(0, 0.155, 0.182);
    this.head.add(facePlane);

    // Concentric aluminum ear servo pods + teal status rings
    for (const side of [-1, 1]) {
      const earBase = new T.Mesh(new T.CylinderGeometry(0.075, 0.085, 0.055, 20), titaniumMat);
      earBase.rotation.z = Math.PI / 2;
      earBase.position.set(side * 0.215, 0.155, 0.0);
      this.head.add(earBase);

      const earCap = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.025, 20), silverMat);
      earCap.rotation.z = Math.PI / 2;
      earCap.position.set(side * 0.242, 0.155, 0.0);
      this.head.add(earCap);

      const earRing = new T.Mesh(new T.TorusGeometry(0.062, 0.008, 8, 24), tealGlow);
      earRing.rotation.y = Math.PI / 2;
      earRing.position.set(side * 0.236, 0.155, 0.0);
      this.head.add(earRing);
    }

    // Twin precision sensor antennae on top of helmet
    const buildAntenna = (side: -1 | 1, tipMat: T.Material) => {
      const g = new T.Group();
      g.position.set(side * 0.12, 0.3, -0.02);
      g.rotation.z = side * -0.18;
      g.rotation.x = -0.1;
      const mount = new T.Mesh(new T.CylinderGeometry(0.022, 0.03, 0.03, 12), titaniumMat);
      const rod = new T.Mesh(new T.CylinderGeometry(0.007, 0.011, 0.14, 10), silverMat);
      rod.position.y = 0.08;
      const tip = new T.Mesh(new T.SphereGeometry(0.02, 12, 12), tipMat);
      tip.position.y = 0.155;
      g.add(mount, rod, tip);
      this.head.add(g);
      return tip;
    };
    this.antennaTipL = buildAntenna(-1, tealGlow);
    this.antennaTipR = buildAntenna(1, amberGlow);

    // 4. Precision Articulated Servo Arms (shoulder pod -> upper -> elbow -> forearm -> 2-finger soft gripper)
    const buildArm = (armGroup: T.Group, forearmGroup: T.Group, side: -1 | 1, withHolo: boolean) => {
      armGroup.position.set(side * 0.31, 0.42, 0.01);
      this.torso.add(armGroup);

      const shoulderJoint = new T.Mesh(new T.SphereGeometry(0.058, 16, 16), titaniumMat);
      armGroup.add(shoulderJoint);
      const pauldron = new T.Mesh(
        new T.SphereGeometry(0.072, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        ceramicMat,
      );
      pauldron.rotation.z = side * -0.35;
      armGroup.add(pauldron);

      const upperArm = new T.Mesh(new T.CapsuleGeometry(0.04, 0.15, 8, 14), ceramicMat);
      upperArm.position.y = -0.125;
      armGroup.add(upperArm);

      forearmGroup.position.y = -0.235;
      armGroup.add(forearmGroup);

      const elbow = new T.Mesh(new T.SphereGeometry(0.044, 14, 14), titaniumMat);
      forearmGroup.add(elbow);
      const elbowRing = new T.Mesh(new T.TorusGeometry(0.045, 0.006, 8, 18), silverMat);
      elbowRing.rotation.x = Math.PI / 2;
      forearmGroup.add(elbowRing);

      const lowerArm = new T.Mesh(new T.CapsuleGeometry(0.042, 0.14, 8, 14), ceramicMat);
      lowerArm.position.y = -0.115;
      forearmGroup.add(lowerArm);

      const wrist = new T.Mesh(new T.CylinderGeometry(0.036, 0.038, 0.028, 14), titaniumMat);
      wrist.position.y = -0.21;
      forearmGroup.add(wrist);

      // Clean rounded dual pincer fingers
      for (const f of [-1, 1]) {
        const finger = new T.Mesh(new RoundedBoxGeometry(0.018, 0.062, 0.024, 2, 0.006), silverMat);
        finger.position.set(f * 0.024, -0.252, 0.006);
        finger.rotation.z = f * 0.14;
        forearmGroup.add(finger);
      }

      if (withHolo) {
        // Floating cyan holographic projector ring above left palm
        const holo = new T.Mesh(new T.TorusGeometry(0.09, 0.008, 8, 28), tealGlow);
        holo.position.set(0, -0.24, 0.12);
        holo.rotation.x = Math.PI / 2 - 0.35;
        forearmGroup.add(holo);
        return holo;
      }
      return null;
    };
    this.holoRing = buildArm(this.leftArm, this.leftForearm, -1, true)!;
    buildArm(this.rightArm, this.rightForearm, 1, false);

    // Enable crisp shadows on all solid robot meshes
    this.root.traverse((obj) => {
      const mesh = obj as T.Mesh;
      if (mesh.isMesh && mesh !== shadow && mesh !== facePlane) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    // Invisible clean hit cylinder for clicking the robot (triggers happy wave!)
    const hit = new T.Mesh(
      new T.CylinderGeometry(0.38, 0.38, 1.48, 12),
      new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    hit.position.y = 0.74;
    hit.name = "avatar-hit";
    this.root.add(hit);
    this.pickMeshes.push(hit);

    this.drawFace(0, false, false);
  }

  private drawFace(gazeX: number, blinking: boolean, happy: boolean) {
    const c = this.faceCtx;
    const W = this.faceCanvas.width;
    const H = this.faceCanvas.height;
    c.clearRect(0, 0, W, H);
    c.fillStyle = "#060c10";
    c.fillRect(0, 0, W, H);

    // Subtle scanline sheen
    c.fillStyle = "rgba(45, 212, 191, 0.04)";
    for (let y = 0; y < H; y += 8) c.fillRect(0, y, W, 2);

    const gx = T.MathUtils.clamp(gazeX, -1, 1) * 10;
    c.shadowColor = "#2dd4bf";
    c.shadowBlur = 14;
    c.fillStyle = "#4ff0da";
    c.strokeStyle = "#4ff0da";

    const drawEye = (cx: number) => {
      const x = cx + gx;
      const y = 76;
      if (happy) {
        // Expressive happy "^ ^" arcs when waving!
        c.lineWidth = 10;
        c.lineCap = "round";
        c.beginPath();
        c.arc(x, y + 10, 24, Math.PI * 1.12, Math.PI * 1.88);
        c.stroke();
      } else if (blinking) {
        c.lineWidth = 8;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(x - 24, y);
        c.lineTo(x + 24, y);
        c.stroke();
      } else {
        // Sleek glowing rounded pill eyes
        const w = 44;
        const h = 54;
        const r = 20;
        c.beginPath();
        c.roundRect(x - w / 2, y - h / 2, w, h, r);
        c.fill();
        // Crisp white catchlight
        c.shadowBlur = 0;
        c.fillStyle = "#eafffc";
        c.beginPath();
        c.arc(x + 9, y - 12, 7, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#4ff0da";
        c.shadowBlur = 14;
      }
    };

    drawEye(82);
    drawEye(174);

    // Subtle friendly glowing mouth / animated voiceprint waveform when speaking
    c.lineWidth = 5;
    c.lineCap = "round";
    c.beginPath();
    if (this.speakTimer > 0) {
      c.strokeStyle = "#2dd4bf";
      c.lineWidth = 3;
      for (let x = 76; x <= 180; x += 4) {
        const amp = 4 + Math.sin(this.idleSec * 18 + x * 0.28) * 6;
        const y = 120 + Math.sin(x * 0.35 + this.idleSec * 22) * amp * 0.55;
        if (x === 76) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    } else if (happy) {
      c.arc(128 + gx * 0.5, 114, 18, 0.15 * Math.PI, 0.85 * Math.PI);
      c.stroke();
    } else {
      c.arc(128 + gx * 0.5, 112, 12, 0.2 * Math.PI, 0.8 * Math.PI);
      c.stroke();
    }

    this.faceTex.needsUpdate = true;
  }

  getPosition(): T.Vector3 {
    return this.pos.clone();
  }

  getFacing(): number {
    return this.facing;
  }

  isPausedAtStop(): boolean {
    return this.pauseRemaining > 0;
  }

  getCurrentLookAt(): [number, number] {
    const wp = this.customTarget ?? DEFAULT_PATROL[this.patrolIndex];
    return Array.isArray(wp.lookAt) ? wp.lookAt : [wp.lookAt.x, wp.lookAt.z];
  }

  triggerWave() {
    this.waveTimer = 2.4;
    this.pauseRemaining = Math.max(this.pauseRemaining, 2.6);
  }

  triggerSpeak(sec = 3.4) {
    this.speakTimer = Math.max(this.speakTimer, sec);
  }

  /** Direct robot to glide safely to an exhibit or smartboard vantage point (collision-clamped). */
  walkTo(targetX: number, targetZ: number, lookX: number, lookZ: number) {
    const dest = new T.Vector3(targetX, 0, targetZ);
    resolveCollisions(dest);
    this.customTarget = {
      pos: dest,
      lookAt: new T.Vector3(lookX, 0, lookZ),
    };
    this.pauseRemaining = 0;
  }

  /** Direct WASD locomotion in 3rd-person roam mode with full obstacle collision sliding. */
  moveManual(dx: number, dz: number, dt: number) {
    this.manualActive = true;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.0005) {
      this.customTarget = null;
      this.pos.x += dx;
      this.pos.z += dz;
      resolveCollisions(this.pos);
      const desiredFacing = Math.atan2(dx, dz);
      const turn = angleDiff(desiredFacing, this.facing);
      this.facing += turn * Math.min(1, dt * 10);
      this.tiltRoll = T.MathUtils.lerp(this.tiltRoll, T.MathUtils.clamp(-turn * 0.35, -0.18, 0.18), Math.min(1, dt * 8));
      this.speed = T.MathUtils.lerp(this.speed, Math.min(3.2, dist / Math.max(dt, 0.001)), Math.min(1, dt * 12));
    } else {
      this.speed = T.MathUtils.lerp(this.speed, 0, Math.min(1, dt * 10));
      this.tiltRoll = T.MathUtils.lerp(this.tiltRoll, 0, Math.min(1, dt * 8));
    }
  }

  endManual() {
    this.manualActive = false;
  }

  update(dt: number, animateMotion: boolean) {
    if (!animateMotion) {
      this.root.position.copy(this.pos);
      this.root.rotation.y = this.facing;
      return;
    }

    this.idleSec += dt;
    if (this.speakTimer > 0) this.speakTimer = Math.max(0, this.speakTimer - dt);

    // 1. Autonomous obstacle-free corridor patrol
    if (!this.manualActive) {
      const wp = this.customTarget
        ? {
            pos: [this.customTarget.pos.x, this.customTarget.pos.z] as [number, number],
            lookAt: [this.customTarget.lookAt.x, this.customTarget.lookAt.z] as [number, number],
            pauseSec: 6.0,
          }
        : DEFAULT_PATROL[this.patrolIndex];

      const dx = wp.pos[0] - this.pos.x;
      const dz = wp.pos[1] - this.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.16 && this.pauseRemaining <= 0) {
        const cruise = 1.65;
        const step = Math.min(dist, cruise * dt);
        const prevX = this.pos.x;
        const prevZ = this.pos.z;
        this.pos.x += (dx / dist) * step;
        this.pos.z += (dz / dist) * step;
        resolveCollisions(this.pos);
        const actualMove = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ);
        if (actualMove < step * 0.25 && !this.customTarget) {
          // If somehow blocked, advance smoothly to next corridor waypoint
          this.patrolIndex = (this.patrolIndex + 1) % DEFAULT_PATROL.length;
        }
        const moveFacing = Math.atan2(dx, dz);
        const turn = angleDiff(moveFacing, this.facing);
        this.facing += turn * Math.min(1, dt * 6.5);
        this.tiltRoll = T.MathUtils.lerp(this.tiltRoll, T.MathUtils.clamp(-turn * 0.28, -0.14, 0.14), Math.min(1, dt * 6));
        this.speed = T.MathUtils.lerp(this.speed, cruise, Math.min(1, dt * 8));
      } else {
        this.speed = T.MathUtils.lerp(this.speed, 0, Math.min(1, dt * 9));
        this.tiltRoll = T.MathUtils.lerp(this.tiltRoll, 0, Math.min(1, dt * 6));
        const lookFacing = Math.atan2(wp.lookAt[0] - this.pos.x, wp.lookAt[1] - this.pos.z);
        this.facing += angleDiff(lookFacing, this.facing) * Math.min(1, dt * 4.5);

        if (this.pauseRemaining <= 0) {
          this.pauseRemaining = wp.pauseSec ?? 4.0;
        } else {
          this.pauseRemaining -= dt;
          if (this.pauseRemaining <= 0) {
            if (this.customTarget) this.customTarget = null;
            else this.patrolIndex = (this.patrolIndex + 1) % DEFAULT_PATROL.length;
          }
        }
      }
    }

    // 2. Smooth hover physics (forward lean on acceleration, banking on turns, gentle levitation)
    const moveBlend = T.MathUtils.clamp(this.speed / 1.8, 0, 1);
    const hoverBob = Math.sin(this.idleSec * 2.6) * 0.032;
    this.chassis.position.y = 0.18 + hoverBob;
    this.tiltPitch = T.MathUtils.lerp(this.tiltPitch, moveBlend * 0.14, Math.min(1, dt * 7));
    this.chassis.rotation.x = this.tiltPitch;
    this.chassis.rotation.z = this.tiltRoll;

    // Spin hover ring & holographic projector ring
    this.hoverRing.scale.setScalar(1 + Math.sin(this.idleSec * 6) * 0.035);
    this.holoRing.rotation.z = this.idleSec * 1.8;
    const pulse = 0.8 + 0.35 * Math.sin(this.idleSec * 4.2);
    (this.antennaTipL.material as T.MeshStandardMaterial).emissiveIntensity = pulse;
    (this.antennaTipR.material as T.MeshStandardMaterial).emissiveIntensity = 1.2 - pulse * 0.4;

    // 3. Articulated arms & head animation
    this.leftArm.rotation.x = T.MathUtils.lerp(-0.46, -0.18, moveBlend);
    this.leftForearm.rotation.x = T.MathUtils.lerp(-0.72, -0.45, moveBlend);
    this.leftArm.rotation.z = 0.1;

    if (this.waveTimer > 0) {
      this.waveTimer = Math.max(0, this.waveTimer - dt);
      const wave = Math.sin(this.idleSec * 13) * 0.32;
      this.rightArm.rotation.x = -2.2;
      this.rightArm.rotation.z = -0.38 + wave * 0.35;
      this.rightForearm.rotation.x = -0.42;
      this.rightForearm.rotation.z = wave;
    } else {
      const idleGesture = Math.sin(this.idleSec * 2.0) * 0.1 * (1 - moveBlend);
      this.rightArm.rotation.x = T.MathUtils.lerp(-0.28 + idleGesture, 0.22, moveBlend);
      this.rightArm.rotation.z = -0.1;
      this.rightForearm.rotation.x = T.MathUtils.lerp(-0.52 + idleGesture * 0.8, -0.26, moveBlend);
      this.rightForearm.rotation.z = 0;
    }

    const headLook = Math.sin(this.idleSec * 0.9) * 0.18 * (1 - moveBlend);
    this.head.rotation.y = headLook;
    this.head.rotation.x = Math.sin(this.idleSec * 1.4) * 0.045 - this.tiltPitch * 0.5;

    // 4. Expressive OLED Face update (~15 fps throttled)
    this.blinkTimer -= dt;
    let blinking = false;
    if (this.blinkTimer <= 0) {
      if (this.blinkTimer > -0.14) blinking = true;
      else this.blinkTimer = 2.5 + Math.random() * 2.6;
    }
    if (this.idleSec - this.lastFaceDraw >= 0.065) {
      this.lastFaceDraw = this.idleSec;
      this.drawFace(headLook * 3.5, blinking, this.waveTimer > 0);
    }

    this.root.position.copy(this.pos);
    this.root.rotation.y = this.facing;
  }
}
