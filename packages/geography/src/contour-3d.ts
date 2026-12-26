import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import {
  CONTOUR_GRID_SIZE,
  profileCurtain,
  CONTOUR_PROFILE_SEGMENTS,
  type ContourPoint,
  type ContourResult,
} from "./contour.ts";

export type ContourEndpoint = "start" | "end";

export interface ContourStageCallbacks {
  onEndpointPreview?: (endpoint: ContourEndpoint, point: ContourPoint) => void;
  onEndpointEnd?: (endpoint: ContourEndpoint, point: ContourPoint) => void;
  onEndpointCancel?: () => void;
  on2D?: () => void;
}

const WORLD_SIZE = 6.4;
const WORLD_HALF = WORLD_SIZE / 2;
const CELL_SIZE = WORLD_SIZE / (CONTOUR_GRID_SIZE - 1);
const HEIGHT_SCALE = WORLD_SIZE / 2.3;
const DATUM = 0.29;
const HANDLE_RADIUS = 0.105;
const MAX_GRID_INDEX = CONTOUR_GRID_SIZE - 1;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

function gridToWorldX(index: number) {
  return (index / MAX_GRID_INDEX - 0.5) * WORLD_SIZE;
}

function heightToWorldY(heightM: number) {
  return DATUM + (heightM / 1000) * HEIGHT_SCALE;
}

function disposeGeometry(geometry: T.BufferGeometry | undefined) {
  geometry?.dispose();
}

/**
 * 等高线 3D 舞台：24×24 高斯地形网格、贴地等高线、剖面折线与实例化端点。
 * 端点拖动用地形射线拾取并吸附最近整数格点，取消时交给面板恢复预览前状态。
 */
export class Contour3DStage extends Edu3DStage {
  private readonly callbacks: ContourStageCallbacks;
  private readonly terrainGeometry = new T.BufferGeometry();
  private readonly terrainColors = new Float32Array(
    CONTOUR_GRID_SIZE * CONTOUR_GRID_SIZE * 3,
  );
  private readonly terrainMesh: T.Mesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >;
  private readonly contourMaterial: T.LineBasicMaterial;
  private readonly profileMaterial: T.LineBasicMaterial;
  private readonly handleMaterial: T.MeshStandardMaterial;
  private readonly profilePositions = new Float32Array(
    (CONTOUR_PROFILE_SEGMENTS + 1) * 3,
  );
  private readonly profileGeometry = new T.BufferGeometry();
  private readonly profileLine: T.Line;
  private readonly handleGeometry = new T.IcosahedronGeometry(HANDLE_RADIUS, 2);
  private readonly handles: T.InstancedMesh;
  private readonly canvas: HTMLCanvasElement;
  private readonly surfaceRaycaster = new T.Raycaster();
  private readonly pointer = new T.Vector2();
  private readonly matrix = new T.Matrix4();
  private readonly currentColor = new T.Color();
  private contourLines?: T.LineSegments;
  private readonly section = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({
    color:0xff8b26, transparent:true, opacity:.46, side:T.DoubleSide, depthTest:false, depthWrite:false, toneMapped:false,
  }));
  private readonly walls = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({
    vertexColors:true, side:T.DoubleSide, roughness:.81,
  }));
  private sceneKey = "";
  private surfaceDrag:
    | {
        pointerId: number;
        endpoint: ContourEndpoint;
        initial: ContourPoint;
        last: ContourPoint;
        changed: boolean;
      }
    | undefined;
  private hoveredEndpoint: ContourEndpoint | null = null;

  constructor(
    container: HTMLElement,
    theme: Edu3DTheme = "dark",
    callbacks: ContourStageCallbacks = {},
  ) {
    super(container, {
      theme,
      on2D: callbacks.on2D,
      cameraPos: [2.3, 7.4, 10.2],
      target: [0, 1.1, 0],
      fov: 38,
      gridSize: 16,
      floorRadius: 9,
      hint: "拖动 A / B · 暖色表示高处 · 橙色剖面可透视",
      views: [
        { label: "俯视", pos: [0, 12.7, 0.05], target: [0, 0, 0] },
        { label: "剖面侧", pos: [0, 3.7, 10.8], target: [0, 1.1, 0] },
      ],
    });
    this.callbacks = callbacks;
    this.canvas = this.renderer.domElement;

    this.contourMaterial = new T.LineBasicMaterial({
      color: this.palette.focus,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    this.profileMaterial = new T.LineBasicMaterial({
      color: this.palette.signal,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    this.handleMaterial = new T.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.38,
      metalness: 0.14,
      envMapIntensity: 0.32,
    });

    const base=new T.Mesh(new T.BoxGeometry(6.6,.225,6.6),new T.MeshStandardMaterial({color:0x172b3e,metalness:.52,roughness:.44}));
    base.position.y=.12;
    const trim=new T.Mesh(new T.BoxGeometry(6.54,.055,6.54),new T.MeshStandardMaterial({color:0xb59958,metalness:.58,roughness:.42}));
    trim.position.y=.252;
    this.section.renderOrder=5;
    this.section.frustumCulled=false;
    this.section.userData.noShadow=true;
    const indicesSection:number[]=[];
    for(let i=0;i<CONTOUR_PROFILE_SEGMENTS;i++){
      const k=2*i;
      indicesSection.push(k,k+1,k+2,k+2,k+1,k+3);
    }
    this.section.geometry.setIndex(indicesSection);
    this.section.geometry.setAttribute("position",new T.BufferAttribute(new Float32Array((CONTOUR_PROFILE_SEGMENTS+1)*6),3));
    this.world.add(base,trim,this.walls,this.section);
    this.profileMaterial.depthTest=false;
    const vertexCount = CONTOUR_GRID_SIZE * CONTOUR_GRID_SIZE;
    const positions = new Float32Array(vertexCount * 3);
    for (let y = 0; y < CONTOUR_GRID_SIZE; y++) {
      for (let x = 0; x < CONTOUR_GRID_SIZE; x++) {
        const vertex = y * CONTOUR_GRID_SIZE + x;
        positions[vertex * 3] = gridToWorldX(x);
        positions[vertex * 3 + 1] = 0;
        positions[vertex * 3 + 2] = gridToWorldX(y);
      }
    }
    const indices: number[] = [];
    for (let y = 0; y < CONTOUR_GRID_SIZE - 1; y++) {
      for (let x = 0; x < CONTOUR_GRID_SIZE - 1; x++) {
        const a = y * CONTOUR_GRID_SIZE + x;
        const b = a + 1;
        const c = a + CONTOUR_GRID_SIZE;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    this.terrainGeometry.setAttribute(
      "position",
      new T.BufferAttribute(positions, 3),
    );
    this.terrainGeometry.setAttribute(
      "color",
      new T.BufferAttribute(this.terrainColors, 3),
    );
    this.terrainGeometry.setIndex(indices);
    this.terrainGeometry.computeVertexNormals();
    const terrainMaterial = new T.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.03,
      envMapIntensity: 0.27,
    });
    this.terrainMesh = new T.Mesh(this.terrainGeometry, terrainMaterial);
    this.terrainMesh.frustumCulled = false;
    this.terrainMesh.receiveShadow = true;
    this.world.add(this.terrainMesh);

    this.profileGeometry.setAttribute(
      "position",
      new T.BufferAttribute(this.profilePositions, 3),
    );
    this.profileLine = new T.Line(this.profileGeometry, this.profileMaterial);
    this.profileLine.frustumCulled = false;
    this.profileLine.renderOrder = 6;
    this.profileLine.userData.noShadow = true;
    this.world.add(this.profileLine);

    this.handles = new T.InstancedMesh(
      this.handleGeometry,
      this.handleMaterial,
      2,
    );
    this.handles.frustumCulled = false;
    this.handles.renderOrder = 8;
    this.handles.userData.noShadow = true;
    this.world.add(this.handles);

    this.canvas.addEventListener("pointerdown", this.onPointerDown, {
      capture: true,
    });
    this.canvas.addEventListener("pointermove", this.onPointerMove, {
      capture: true,
    });
    this.canvas.addEventListener("pointerup", this.onPointerUp, {
      capture: true,
    });
    this.canvas.addEventListener("pointercancel", this.onPointerCancel, {
      capture: true,
    });
    this.canvas.addEventListener("pointerleave", this.onPointerLeave);
    this.canvas.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("blur", this.onWindowBlur);
  }

  setData(result: ContourResult) {
    const p = this.palette;
    this.cachedStart = [
      result.params.profileStart[0],
      result.params.profileStart[1],
    ];
    this.cachedEnd = [
      result.params.profileEnd[0],
      result.params.profileEnd[1],
    ];
    this.contourMaterial.color.setHex(0xfff6d5);
    this.profileMaterial.color.setHex(0xff5021);
    this.handleMaterial.emissive.setHex(p.focus);
    this.handleMaterial.emissiveIntensity =
      this.theme === "dark" ? 0.2 : 0.08;

    const key = `${this.theme}:${JSON.stringify(result.params.hills)}:${result.params.contourIntervalM}`;
    if (key !== this.sceneKey) {
      this.sceneKey = key;
      this.updateTerrain(result);
      this.updateContours(result);
    }
    this.updateProfile(result);
    this.updateHandles(result);
    this.updateLabels(result);
  }

  private updateTerrain(result: ContourResult) {
    const position = this.terrainGeometry.getAttribute(
      "position",
    ) as T.BufferAttribute;
    const color = this.terrainGeometry.getAttribute(
      "color",
    ) as T.BufferAttribute;
    const ramp=[0x07475b,0x09715e,0x417540,0x977634,0xc1842d,0xffdfa7].map(c=>new T.Color(c));
    const peak=Math.max(1,result.maxElevationM);
    for (let y = 0; y < CONTOUR_GRID_SIZE; y++) {
      for (let x = 0; x < CONTOUR_GRID_SIZE; x++) {
        const vertex = y * CONTOUR_GRID_SIZE + x;
        const height = result.heights[y][x];
        position.setY(vertex, heightToWorldY(height));
        const value=Math.min(ramp.length-1,height/peak*(ramp.length-1));
        const step=Math.min(ramp.length-2,Math.floor(value));
        this.currentColor.copy(ramp[step]).lerp(ramp[step+1],value-step);
        color.setXYZ(
          vertex,
          this.currentColor.r,
          this.currentColor.g,
          this.currentColor.b,
        );
      }
    }
    position.needsUpdate = true;
    color.needsUpdate = true;
    this.terrainGeometry.computeBoundingSphere();
    this.terrainGeometry.computeVertexNormals();
    // Close the vertical sides with the actual boundary elevations; no inferred rock strata.
    const edge:number[]=[];
    const n=CONTOUR_GRID_SIZE;
    for(let i=0;i<n-1;i++)edge.push(i);
    for(let i=0;i<n-1;i++)edge.push(i*n+n-1);
    for(let i=0;i<n-1;i++)edge.push(n*n-1-i);
    for(let i=0;i<n-1;i++)edge.push((n-1-i)*n);
    const sides:number[]=[],colors:number[]=[],faces:number[]=[];
    edge.push(0);
    edge.forEach((v,i)=>{
      const x=position.getX(v),z=position.getZ(v);
      sides.push(x,position.getY(v),z,x,DATUM-.011,z);
      colors.push(color.getX(v)*.55,color.getY(v)*.55,color.getZ(v)*.55,.015,.038,.052);
      const j=i*2;
      if(i)faces.push(j-2,j-1,j,j,j-1,j+1);
    });
    this.walls.geometry.dispose();
    this.walls.geometry=new T.BufferGeometry();
    this.walls.geometry.setAttribute("position",new T.Float32BufferAttribute(sides,3));
    this.walls.geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    this.walls.geometry.setIndex(faces);
    this.walls.geometry.computeVertexNormals();
    const normal = this.terrainGeometry.getAttribute("normal");
    if (normal) normal.needsUpdate = true;
  }

  private updateContours(result: ContourResult) {
    if (this.contourLines) {
      this.world.remove(this.contourLines);
      disposeGeometry(this.contourLines.geometry);
      this.contourLines = undefined;
    }
    const positions: number[] = [];
    for (const level of result.contourLevels) {
      const y = heightToWorldY(level.levelM) + 0.018;
      for (const segment of level.segments) {
        positions.push(
          gridToWorldX(segment.start[0]),
          y,
          gridToWorldX(segment.start[1]),
          gridToWorldX(segment.end[0]),
          y,
          gridToWorldX(segment.end[1]),
        );
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    this.contourLines = new T.LineSegments(geometry, this.contourMaterial);
    this.contourLines.frustumCulled = false;
    this.contourLines.renderOrder = 4;
    this.contourLines.userData.noShadow = true;
    this.world.add(this.contourLines);
  }

  showSection(visible:boolean){
    this.section.visible=visible;
    this.invalidate();
  }

  private updateProfile(result: ContourResult) {
    const curtain=this.section.geometry.getAttribute("position");
    profileCurtain(result.profile).forEach(([x,y,h],i)=>curtain.setXYZ(i,gridToWorldX(x),heightToWorldY(h)+.01,gridToWorldX(y)));
    curtain.needsUpdate=true;
    const position = this.profileGeometry.getAttribute(
      "position",
    ) as T.BufferAttribute;
    result.profile.samples.forEach((sample, index) => {
      position.setXYZ(
        index,
        gridToWorldX(sample.x),
        heightToWorldY(sample.elevationM) + 0.03,
        gridToWorldX(sample.y),
      );
    });
    position.needsUpdate = true;
  }

  private updateHandles(result: ContourResult) {
    const points: ContourPoint[] = [
      result.params.profileStart,
      result.params.profileEnd,
    ];
    points.forEach((point, index) => {
      const [x, y] = point;
      const height = result.heights[y][x];
      this.matrix.makeTranslation(
        gridToWorldX(x),
        heightToWorldY(height) + HANDLE_RADIUS + 0.025,
        gridToWorldX(y),
      );
      this.handles.setMatrixAt(index, this.matrix);
    });
    this.handles.instanceMatrix.needsUpdate = true;
    this.handles.computeBoundingSphere();
    const p = this.palette;
    this.handles.setColorAt(0, new T.Color(p.signal));
    this.handles.setColorAt(1, new T.Color(p.focus));
    if (this.handles.instanceColor) {
      this.handles.instanceColor.needsUpdate = true;
    }
  }

  private updateLabels(result: ContourResult) {
    const p = this.palette;
    const [start, end] = [
      result.params.profileStart,
      result.params.profileEnd,
    ];
    const startHeight = result.heights[start[1]][start[0]];
    const endHeight = result.heights[end[1]][end[0]];
    this.labels = [
      {
        pos: new T.Vector3(
          gridToWorldX(start[0]),
          heightToWorldY(startHeight) + 0.34,
          gridToWorldX(start[1]),
        ),
        title: "A · "+startHeight.toFixed(0)+" m",
        accent: p.signalCss,
        level: "secondary",
      },
      {
        pos: new T.Vector3(
          gridToWorldX(end[0]),
          heightToWorldY(endHeight) + 0.34,
          gridToWorldX(end[1]),
        ),
        title: "B · "+endHeight.toFixed(0)+" m",
        accent: p.focusCss,
        level: "secondary",
      },
    ];
  }

  private setPointer(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    this.pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.surfaceRaycaster.setFromCamera(this.pointer, this.camera);
    return true;
  }

  private pickHandle(): ContourEndpoint | null {
    const hits = this.surfaceRaycaster.intersectObject(this.handles, false);
    const instanceId = hits[0]?.instanceId;
    if (instanceId === 0) return "start";
    if (instanceId === 1) return "end";
    return null;
  }

  private snapTerrainPoint(): ContourPoint | null {
    const hits = this.surfaceRaycaster.intersectObject(this.terrainMesh, false);
    const hit = hits[0];
    if (!hit) return null;
    const x = clamp(
      Math.round((hit.point.x + WORLD_HALF) / CELL_SIZE),
      0,
      MAX_GRID_INDEX,
    );
    const y = clamp(
      Math.round((hit.point.z + WORLD_HALF) / CELL_SIZE),
      0,
      MAX_GRID_INDEX,
    );
    return [x, y];
  }

  private readonly onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || this.surfaceDrag) return;
    if (!this.setPointer(event)) return;
    const endpoint = this.pickHandle();
    if (!endpoint) return;
    const initial =
      endpoint === "start"
        ? this.lastResultStart()
        : this.lastResultEnd();
    this.surfaceDrag = {
      pointerId: event.pointerId,
      endpoint,
      initial: [initial[0], initial[1]],
      last: [initial[0], initial[1]],
      changed: false,
    };
    this.controls.enabled = false;
    this.canvas.setPointerCapture?.(event.pointerId);
    this.canvas.style.cursor = "grabbing";
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private lastResultStart(): ContourPoint {
    return this.cachedStart;
  }

  private lastResultEnd(): ContourPoint {
    return this.cachedEnd;
  }

  private cachedStart: ContourPoint = [0, 0];
  private cachedEnd: ContourPoint = [1, 0];

  private readonly onPointerMove = (event: PointerEvent) => {
    if (!this.surfaceDrag) {
      if (event.pointerType === "mouse" && this.setPointer(event)) {
        const hovered = this.pickHandle();
        if (hovered !== this.hoveredEndpoint) {
          this.hoveredEndpoint = hovered;
          this.canvas.style.cursor = hovered ? "grab" : "";
        }
      }
      return;
    }
    if (event.pointerId !== this.surfaceDrag.pointerId) return;
    if (!this.setPointer(event)) return;
    const point = this.snapTerrainPoint();
    if (!point) return;
    const other =
      this.surfaceDrag.endpoint === "start"
        ? this.cachedEnd
        : this.cachedStart;
    if (point[0] === other[0] && point[1] === other[1]) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const moved =
      point[0] !== this.surfaceDrag.last[0] ||
      point[1] !== this.surfaceDrag.last[1];
    this.surfaceDrag.last = point;
    if (moved) {
      this.surfaceDrag.changed =
        this.surfaceDrag.changed ||
        point[0] !== this.surfaceDrag.initial[0] ||
        point[1] !== this.surfaceDrag.initial[1];
      this.callbacks.onEndpointPreview?.(this.surfaceDrag.endpoint, point);
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private readonly onPointerUp = (event: PointerEvent) => {
    if (!this.surfaceDrag || event.pointerId !== this.surfaceDrag.pointerId) {
      return;
    }
    const drag = this.surfaceDrag;
    this.endDrag(event.pointerId);
    if (drag.changed) {
      this.callbacks.onEndpointEnd?.(drag.endpoint, drag.last);
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private readonly onPointerCancel = (event: PointerEvent) => {
    if (!this.surfaceDrag || event.pointerId !== this.surfaceDrag.pointerId) {
      return;
    }
    this.cancelInteraction();
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private readonly onPointerLeave = () => {
    if (this.surfaceDrag) return;
    this.hoveredEndpoint = null;
    this.canvas.style.cursor = "";
  };

  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !this.surfaceDrag) return;
    event.preventDefault();
    event.stopPropagation();
    this.cancelInteraction();
  };

  private readonly onWindowBlur = () => {
    if (this.surfaceDrag) this.cancelInteraction();
  };

  private endDrag(pointerId: number) {
    this.surfaceDrag = undefined;
    this.controls.enabled = true;
    if (this.canvas.hasPointerCapture?.(pointerId)) {
      this.canvas.releasePointerCapture(pointerId);
    }
    this.canvas.style.cursor = this.hoveredEndpoint ? "grab" : "";
  }

  cancelInteraction() {
    if (!this.surfaceDrag) return;
    const pointerId = this.surfaceDrag.pointerId;
    this.endDrag(pointerId);
    this.callbacks.onEndpointCancel?.();
  }

  dispose() {
    this.cancelInteraction();
    this.canvas.removeEventListener("pointerdown", this.onPointerDown, {
      capture: true,
    });
    this.canvas.removeEventListener("pointermove", this.onPointerMove, {
      capture: true,
    });
    this.canvas.removeEventListener("pointerup", this.onPointerUp, {
      capture: true,
    });
    this.canvas.removeEventListener("pointercancel", this.onPointerCancel, {
      capture: true,
    });
    this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
    this.canvas.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("blur", this.onWindowBlur);
    super.dispose();
  }
}
