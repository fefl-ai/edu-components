import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import {
  SECTION_CUBE_CORNERS,
  SECTION_CUBE_EDGES,
  type SectionModel,
  type SectionPoint,
} from "./section.ts";

const SCALE = 1.05;
const CENTER = 3.15;
// Rotating a cutting plane can bring the projection of a cube corner
// anywhere within the cube's circumsphere. Keep a margin around every cut.
const PLANE_SIZE = 4 * Math.sqrt(3) + 0.24;
const MAX_VERTICES = 6;
const UP = new T.Vector3(0, 1, 0);

const vector = (point: SectionPoint) => new T.Vector3(...point);

function placeRod(rod: T.Mesh, from: T.Vector3, to: T.Vector3) {
  const direction = to.clone().sub(from);
  const length = direction.length();
  rod.position.copy(from).add(to).multiplyScalar(0.5);
  rod.quaternion.setFromUnitVectors(UP, direction.normalize());
  rod.scale.set(1, length, 1);
}

export class SectionStage extends Edu3DStage {
  private assembly = new T.Group();
  private cubeShell: T.Mesh;
  private cubeEdges: T.Mesh[] = [];
  private cubeCorners: T.Mesh[] = [];
  private plane = new T.Group();
  private planeSheet: T.Mesh;
  private planeBorder: T.LineLoop;
  private sectionFill: T.Mesh;
  private sectionEdges: T.Mesh[] = [];
  private sectionVertices: T.Mesh[] = [];
  private fillPosition: T.BufferAttribute;
  private fillNormal: T.BufferAttribute;

  constructor(host: HTMLElement, theme: Edu3DTheme, on2D: () => void) {
    super(host, {
      theme,
      on2D,
      cameraPos: [14.1, 8.9, 5.9],
      target: [0, CENTER, 0],
      fov: 35,
      views: [
        { label: "正视", pos: [0, CENTER, 15.5], target: [0, CENTER, 0] },
        {
          label: "俯视",
          pos: [0, CENTER + 15.5, 0.02],
          target: [0, CENTER, 0],
        },
        {
          label: "轴测",
          pos: [9.3, CENTER + 9.3, 9.3],
          target: [0, CENTER, 0],
        },
      ],
      hint: "蓝色为截平面 · 橙色为截面 · 拖动旋转",
    });
    this.controls.minDistance = 6;
    this.controls.maxDistance = 19;
    this.controls.minPolarAngle = 0.001;
    this.controls.maxPolarAngle = Math.PI / 2;

    this.cubeShell = new T.Mesh(
      new T.BoxGeometry(4, 4, 4),
      new T.MeshPhysicalMaterial({
        color: this.palette.signal2,
        transparent: true,
        opacity: 0.09,
        roughness: 0.3,
        metalness: 0.02,
        envMapIntensity: 0.12,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    (this.cubeShell.material as T.Material).userData.tamed = true;
    this.cubeShell.userData.noShadow = true;
    this.cubeShell.renderOrder = 1;

    const cubeEdgeMaterial = new T.MeshStandardMaterial({
      color: this.palette.signal,
      emissive: this.palette.signal,
      emissiveIntensity: 0.16,
      metalness: 0.48,
      roughness: 0.32,
      envMapIntensity: 0.36,
    });
    cubeEdgeMaterial.userData.tamed = true;
    const rodGeometry = new T.CylinderGeometry(0.027, 0.027, 1, 10);
    for (const [start, end] of SECTION_CUBE_EDGES) {
      const rod = new T.Mesh(rodGeometry, cubeEdgeMaterial);
      placeRod(
        rod,
        vector(SECTION_CUBE_CORNERS[start]),
        vector(SECTION_CUBE_CORNERS[end]),
      );
      this.cubeEdges.push(rod);
    }
    const cornerGeometry = new T.SphereGeometry(0.058, 14, 10);
    for (const corner of SECTION_CUBE_CORNERS) {
      const marker = new T.Mesh(cornerGeometry, cubeEdgeMaterial);
      marker.position.set(...corner);
      this.cubeCorners.push(marker);
    }

    this.planeSheet = new T.Mesh(
      new T.PlaneGeometry(PLANE_SIZE, PLANE_SIZE),
      new T.MeshBasicMaterial({
        color: this.palette.signal2,
        transparent: true,
        opacity: 0.09,
        side: T.DoubleSide,
        depthWrite: false,
        toneMapped: true,
      }),
    );
    (this.planeSheet.material as T.Material).userData.tamed = true;
    this.planeSheet.userData.noShadow = true;
    this.planeSheet.renderOrder = 2;
    const half = PLANE_SIZE / 2;
    this.planeBorder = new T.LineLoop(
      new T.BufferGeometry().setFromPoints([
        new T.Vector3(-half, -half, 0),
        new T.Vector3(half, -half, 0),
        new T.Vector3(half, half, 0),
        new T.Vector3(-half, half, 0),
      ]),
      new T.LineBasicMaterial({
        color: this.palette.signal2,
        transparent: true,
        opacity: 0.76,
        depthWrite: false,
      }),
    );
    (this.planeBorder.material as T.Material).userData.tamed = true;
    this.planeBorder.renderOrder = 2;
    this.plane.add(this.planeSheet, this.planeBorder);

    const fillGeometry = new T.BufferGeometry();
    this.fillPosition = new T.BufferAttribute(
      new Float32Array(MAX_VERTICES * 9),
      3,
    );
    this.fillPosition.setUsage(T.DynamicDrawUsage);
    this.fillNormal = new T.BufferAttribute(
      new Float32Array(MAX_VERTICES * 9),
      3,
    );
    this.fillNormal.setUsage(T.DynamicDrawUsage);
    fillGeometry.setAttribute("position", this.fillPosition);
    fillGeometry.setAttribute("normal", this.fillNormal);
    fillGeometry.setDrawRange(0, 0);
    const fillMaterial = new T.MeshStandardMaterial({
      color: this.palette.focus,
      emissive: this.palette.focus,
      emissiveIntensity: 0.1,
      roughness: 0.46,
      metalness: 0.08,
      envMapIntensity: 0.25,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: true,
    });
    fillMaterial.userData.tamed = true;
    this.sectionFill = new T.Mesh(fillGeometry, fillMaterial);
    this.sectionFill.userData.noShadow = true;
    this.sectionFill.renderOrder = 3;

    const sectionEdgeMaterial = new T.MeshStandardMaterial({
      color: this.palette.focus,
      emissive: this.palette.focus,
      emissiveIntensity: 0.42,
      roughness: 0.3,
      metalness: 0.32,
      envMapIntensity: 0.3,
    });
    sectionEdgeMaterial.userData.tamed = true;
    const sectionRodGeometry = new T.CylinderGeometry(0.042, 0.042, 1, 12);
    for (let index = 0; index < MAX_VERTICES; index += 1) {
      this.sectionEdges.push(
        new T.Mesh(sectionRodGeometry, sectionEdgeMaterial),
      );
    }
    const pinGeometry = new T.SphereGeometry(0.075, 16, 12);
    const pinMaterial = new T.MeshBasicMaterial({
      color: this.palette.focus,
    });
    pinMaterial.userData.tamed = true;
    for (let index = 0; index < MAX_VERTICES; index += 1) {
      const pin = new T.Mesh(pinGeometry, pinMaterial);
      pin.userData.noShadow = true;
      this.sectionVertices.push(pin);
    }

    this.assembly.position.set(0, CENTER, 0);
    this.assembly.scale.setScalar(SCALE);
    this.assembly.add(
      this.cubeShell,
      ...this.cubeEdges,
      ...this.cubeCorners,
      this.plane,
      this.sectionFill,
      ...this.sectionEdges,
      ...this.sectionVertices,
    );
    this.world.add(this.assembly);
  }

  setData(model: SectionModel) {
    const focus = new T.Color(this.palette.focus);
    const signal = new T.Color(this.palette.signal);
    const signal2 = new T.Color(this.palette.signal2);

    const shellMaterial = this.cubeShell.material as T.MeshPhysicalMaterial;
    shellMaterial.color.copy(signal2);
    (this.planeSheet.material as T.MeshBasicMaterial).color.copy(signal2);
    (this.planeBorder.material as T.LineBasicMaterial).color.copy(signal2);
    for (const edge of this.cubeEdges) {
      const material = edge.material as T.MeshStandardMaterial;
      material.color.copy(signal);
      material.emissive.copy(signal);
    }
    for (const corner of this.cubeCorners) {
      const material = corner.material as T.MeshStandardMaterial;
      material.color.copy(signal);
      material.emissive.copy(signal);
    }
    const fillMaterial = this.sectionFill.material as T.MeshStandardMaterial;
    fillMaterial.color.copy(focus).multiplyScalar(0.62);
    fillMaterial.emissive.copy(focus);
    for (const edge of this.sectionEdges) {
      const material = edge.material as T.MeshStandardMaterial;
      material.color.copy(focus);
      material.emissive.copy(focus);
    }
    for (const pin of this.sectionVertices) {
      (pin.material as T.MeshBasicMaterial).color.copy(focus);
    }

    this.plane.position.set(...model.planePoint);
    this.plane.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(
        vector(model.u),
        vector(model.v),
        vector(model.normal),
      ),
    );

    const center = new T.Vector3();
    for (const point of model.vertices) center.add(vector(point));
    center.multiplyScalar(1 / model.vertices.length);
    const positions = this.fillPosition.array as Float32Array;
    const normals = this.fillNormal.array as Float32Array;
    let cursor = 0;
    const write = (point: T.Vector3) => {
      positions[cursor] = point.x;
      positions[cursor + 1] = point.y;
      positions[cursor + 2] = point.z;
      normals[cursor] = model.normal[0];
      normals[cursor + 1] = model.normal[1];
      normals[cursor + 2] = model.normal[2];
      cursor += 3;
    };
    for (let index = 0; index < model.sideCount; index += 1) {
      write(center);
      write(vector(model.vertices[index]));
      write(vector(model.vertices[(index + 1) % model.sideCount]));
    }
    this.fillPosition.needsUpdate = true;
    this.fillNormal.needsUpdate = true;
    this.sectionFill.geometry.setDrawRange(0, model.sideCount * 3);
    this.sectionFill.geometry.computeBoundingSphere();

    this.sectionEdges.forEach((edge, index) => {
      edge.visible = index < model.sideCount;
      if (!edge.visible) return;
      placeRod(
        edge,
        vector(model.vertices[index]),
        vector(model.vertices[(index + 1) % model.sideCount]),
      );
    });
    this.sectionVertices.forEach((pin, index) => {
      pin.visible = index < model.sideCount;
      if (pin.visible) pin.position.set(...model.vertices[index]);
    });
  }
}
