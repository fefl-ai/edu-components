import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import type { SeasonsResult } from "./seasons.ts";

export interface SeasonsStageCallbacks {
  on2D?: () => void;
}

const Y_AXIS = new T.Vector3(0, 1, 0);
const ORBIT_Y = 2.35;
const ORBIT_RADIUS = 4.45;
const EARTH_RADIUS = 0.82;
const SUN_RADIUS = 1.18;
const AXIS_EXTENT = 1.4;
const AXIAL_TILT_DEG = 23.44;
const SOLSTICE_DAY = 80 + 365 / 4;
const SUN_POSITION = new T.Vector3(0, ORBIT_Y, 0);
const DEG = Math.PI / 180;

const LAND_MASSES: [number, number][][] = [
  [
    [-168, 71],
    [-140, 70],
    [-124, 58],
    [-122, 48],
    [-117, 32],
    [-105, 20],
    [-90, 15],
    [-78, 18],
    [-82, 30],
    [-60, 48],
    [-55, 62],
    [-80, 76],
    [-120, 78],
  ],
  [
    [-81, 12],
    [-65, 10],
    [-50, -5],
    [-35, -8],
    [-40, -24],
    [-53, -55],
    [-70, -54],
    [-75, -20],
    [-81, 0],
  ],
  [
    [-10, 36],
    [0, 48],
    [-8, 58],
    [10, 70],
    [35, 72],
    [70, 72],
    [110, 68],
    [160, 65],
    [178, 52],
    [150, 42],
    [130, 30],
    [110, 12],
    [90, 8],
    [75, 22],
    [55, 25],
    [42, 12],
    [30, 30],
    [15, 44],
    [5, 40],
  ],
  [
    [-17, 35],
    [10, 37],
    [32, 30],
    [50, 12],
    [43, -15],
    [32, -34],
    [18, -35],
    [8, -20],
    [-10, 4],
    [-17, 16],
  ],
  [
    [113, -11],
    [153, -12],
    [154, -38],
    [136, -44],
    [114, -32],
  ],
  [
    [-55, 83],
    [-20, 80],
    [-18, 65],
    [-42, 60],
    [-62, 68],
  ],
  [
    [-180, -72],
    [-120, -68],
    [-60, -75],
    [0, -70],
    [60, -72],
    [120, -67],
    [180, -74],
    [180, -88],
    [-180, -88],
  ],
];

const EARTH_NIGHT_VERTEX = `
varying vec3 vWorldNormal;
void main() {
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const EARTH_NIGHT_FRAGMENT = `
uniform vec3 uSunDir;
uniform vec3 uNightColor;
uniform float uNightStrength;
varying vec3 vWorldNormal;
void main() {
  float facing = dot(normalize(vWorldNormal), normalize(uSunDir));
  float night = smoothstep(0.10, -0.30, facing);
  if (night <= 0.004) discard;
  gl_FragColor = vec4(uNightColor, night * uNightStrength);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function createGraticule(radius: number) {
  const positions: number[] = [];
  for (let latitude = -60; latitude <= 60; latitude += 30) {
    const lat = latitude * DEG;
    const ringRadius = Math.cos(lat) * radius;
    const y = Math.sin(lat) * radius;
    const segments = 48;
    for (let index = 0; index < segments; index++) {
      const a = (index / segments) * Math.PI * 2;
      const b = ((index + 1) / segments) * Math.PI * 2;
      positions.push(
        Math.cos(a) * ringRadius,
        y,
        Math.sin(a) * ringRadius,
        Math.cos(b) * ringRadius,
        y,
        Math.sin(b) * ringRadius,
      );
    }
  }
  for (let longitude = 0; longitude < 360; longitude += 30) {
    const lon = longitude * DEG;
    const segments = 32;
    for (let index = 0; index < segments; index++) {
      const latA = -Math.PI / 2 + (index / segments) * Math.PI;
      const latB = -Math.PI / 2 + ((index + 1) / segments) * Math.PI;
      const cosA = Math.cos(latA);
      const cosB = Math.cos(latB);
      positions.push(
        Math.sin(lon) * cosA * radius,
        Math.sin(latA) * radius,
        Math.cos(lon) * cosA * radius,
        Math.sin(lon) * cosB * radius,
        Math.sin(latB) * radius,
        Math.cos(lon) * cosB * radius,
      );
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(positions, 3),
  );
  return geometry;
}

function createLatitudeRing() {
  const segments = 72;
  const positions = new Float32Array((segments + 1) * 3);
  for (let index = 0; index <= segments; index++) {
    const angle = (index / segments) * Math.PI * 2;
    positions[index * 3] = Math.cos(angle);
    positions[index * 3 + 1] = 0;
    positions[index * 3 + 2] = Math.sin(angle);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
  return geometry;
}

/**
 * 昼夜与季节 3D 舞台。采用均匀公转教学近似：地轴保持固定世界方向，
 * 昼夜由太阳方向与地表法线实时决定，所有读数由 SeasonsPanel 的内核结果驱动。
 */
export class Seasons3DStage extends Edu3DStage {
  private readonly earthCanvas = document.createElement("canvas");
  private readonly earthTexture: T.CanvasTexture;
  private readonly earthMaterial: T.MeshStandardMaterial;
  private readonly nightMaterial: T.ShaderMaterial;
  private readonly atmosphereMaterial: T.MeshBasicMaterial;
  private readonly sunMaterial: T.MeshStandardMaterial;
  private readonly sunLight: T.PointLight;
  private readonly orbitMaterial: T.LineDashedMaterial;
  private readonly orbitDotMaterial: T.PointsMaterial;
  private readonly sunRayMaterial: T.LineBasicMaterial;
  private readonly axisMaterial: T.MeshStandardMaterial;
  private readonly referenceAxisMaterial: T.LineDashedMaterial;
  private readonly latitudeMaterial: T.LineBasicMaterial;
  private readonly markerMaterial: T.MeshStandardMaterial;
  private readonly graticuleMaterial: T.LineBasicMaterial;
  private readonly earthGroup = new T.Group();
  private readonly tiltGroup = new T.Group();
  private readonly spinGroup = new T.Group();
  private readonly latitudeRing: T.Line;
  private readonly observationMarker: T.Mesh;
  private readonly sunRayPositions = new Float32Array(6);
  private readonly sunRayGeometry = new T.BufferGeometry();
  private runtimeDisposed = false;

  constructor(
    container: HTMLElement,
    theme: Edu3DTheme = "dark",
    callbacks: SeasonsStageCallbacks = {},
  ) {
    super(container, {
      theme,
      on2D: callbacks.on2D,
      cameraPos: [6.2, 5.5, 8.2],
      target: [0, ORBIT_Y + 0.05, 0],
      fov: 35,
      gridSize: 16,
      floorRadius: 9,
      hint: "均匀公转教学近似 · 拖拽旋转 · 季节由地轴倾斜产生",
      views: [
        {
          label: "侧视",
          pos: [8.8, 4.4, 3.8],
          target: [0, ORBIT_Y + 0.05, 0],
        },
        {
          label: "俯视",
          pos: [0, 10.8, 0.8],
          target: [0, ORBIT_Y, 0],
        },
      ],
    });

    this.earthCanvas.width = 512;
    this.earthCanvas.height = 256;
    this.earthTexture = new T.CanvasTexture(this.earthCanvas);
    this.earthTexture.colorSpace = T.SRGBColorSpace;
    this.earthTexture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    this.earthMaterial = new T.MeshStandardMaterial({
      map: this.earthTexture,
      roughness: 0.72,
      metalness: 0.02,
      envMapIntensity: 0.42,
    });
    this.nightMaterial = new T.ShaderMaterial({
      vertexShader: EARTH_NIGHT_VERTEX,
      fragmentShader: EARTH_NIGHT_FRAGMENT,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: new T.Vector3(1, 0, 0) },
        uNightColor: { value: new T.Color(0x020617) },
        uNightStrength: { value: 0.76 },
      },
    });
    this.atmosphereMaterial = new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.08,
      side: T.BackSide,
      depthWrite: false,
      toneMapped: false,
    });
    this.sunMaterial = new T.MeshStandardMaterial({
      roughness: 0.5,
      metalness: 0,
      envMapIntensity: 0.28,
    });
    this.sunLight = new T.PointLight(0xffffff, 22, 18, 2);
    this.orbitMaterial = new T.LineDashedMaterial({
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      toneMapped: false,
    });
    this.orbitDotMaterial = new T.PointsMaterial({
      transparent: true,
      opacity: 0.56,
      size: 0.055,
      sizeAttenuation: true,
      depthWrite: false,
      toneMapped: false,
    });
    this.sunRayMaterial = new T.LineBasicMaterial({
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      toneMapped: false,
    });
    this.axisMaterial = new T.MeshStandardMaterial({
      roughness: 0.34,
      metalness: 0.45,
      envMapIntensity: 0.42,
    });
    this.referenceAxisMaterial = new T.LineDashedMaterial({
      transparent: true,
      opacity: 0.38,
      dashSize: 0.09,
      gapSize: 0.08,
      depthWrite: false,
      toneMapped: false,
    });
    this.latitudeMaterial = new T.LineBasicMaterial({
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      toneMapped: false,
    });
    this.markerMaterial = new T.MeshStandardMaterial({
      roughness: 0.3,
      metalness: 0.12,
      envMapIntensity: 0.35,
    });
    this.graticuleMaterial = new T.LineBasicMaterial({
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      toneMapped: false,
    });

    const sun = new T.Mesh(
      new T.SphereGeometry(SUN_RADIUS, 36, 24),
      this.sunMaterial,
    );
    sun.position.copy(SUN_POSITION);
    sun.userData.noShadow = true;
    this.world.add(sun, this.sunLight);
    this.sunLight.position.copy(SUN_POSITION);

    const orbitPoints: T.Vector3[] = [];
    for (let index = 0; index <= 128; index++) {
      const angle = (index / 128) * Math.PI * 2;
      orbitPoints.push(
        new T.Vector3(
          -Math.cos(angle) * ORBIT_RADIUS,
          ORBIT_Y,
          Math.sin(angle) * ORBIT_RADIUS,
        ),
      );
    }
    const orbitGeometry = new T.BufferGeometry().setFromPoints(orbitPoints);
    const orbit = new T.Line(orbitGeometry, this.orbitMaterial);
    orbit.computeLineDistances();
    orbit.userData.noShadow = true;
    this.world.add(orbit);

    const dotPositions: number[] = [];
    for (let month = 0; month < 12; month++) {
      const angle = (month / 12) * Math.PI * 2;
      dotPositions.push(
        -Math.cos(angle) * ORBIT_RADIUS,
        ORBIT_Y,
        Math.sin(angle) * ORBIT_RADIUS,
      );
    }
    const dotGeometry = new T.BufferGeometry();
    dotGeometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(dotPositions, 3),
    );
    const orbitDots = new T.Points(dotGeometry, this.orbitDotMaterial);
    orbitDots.userData.noShadow = true;
    this.world.add(orbitDots);

    this.sunRayGeometry.setAttribute(
      "position",
      new T.BufferAttribute(this.sunRayPositions, 3),
    );
    const sunRay = new T.Line(this.sunRayGeometry, this.sunRayMaterial);
    sunRay.frustumCulled = false;
    sunRay.userData.noShadow = true;
    this.world.add(sunRay);

    this.earthGroup.position.set(
      -ORBIT_RADIUS,
      ORBIT_Y,
      0,
    );
    this.tiltGroup.add(this.spinGroup);
    this.earthGroup.add(this.tiltGroup);
    this.world.add(this.earthGroup);

    const earth = new T.Mesh(
      new T.SphereGeometry(EARTH_RADIUS, 48, 32),
      this.earthMaterial,
    );
    earth.castShadow = true;
    earth.receiveShadow = true;
    this.spinGroup.add(earth);

    const nightCap = new T.Mesh(
      new T.SphereGeometry(EARTH_RADIUS + 0.008, 48, 32),
      this.nightMaterial,
    );
    nightCap.renderOrder = 3;
    nightCap.userData.noShadow = true;
    this.spinGroup.add(nightCap);

    const atmosphere = new T.Mesh(
      new T.SphereGeometry(EARTH_RADIUS * 1.035, 36, 24),
      this.atmosphereMaterial,
    );
    atmosphere.renderOrder = 2;
    atmosphere.userData.noShadow = true;
    this.earthGroup.add(atmosphere);

    const graticule = new T.LineSegments(
      createGraticule(EARTH_RADIUS * 1.006),
      this.graticuleMaterial,
    );
    graticule.renderOrder = 4;
    graticule.userData.noShadow = true;
    this.spinGroup.add(graticule);

    this.latitudeRing = new T.Line(
      createLatitudeRing(),
      this.latitudeMaterial,
    );
    this.latitudeRing.frustumCulled = false;
    this.latitudeRing.renderOrder = 6;
    this.latitudeRing.userData.noShadow = true;
    this.spinGroup.add(this.latitudeRing);

    this.observationMarker = new T.Mesh(
      new T.SphereGeometry(0.12, 20, 14),
      this.markerMaterial,
    );
    this.observationMarker.renderOrder = 8;
    this.observationMarker.userData.noShadow = true;
    this.spinGroup.add(this.observationMarker);

    const referencePositions = [0, -AXIS_EXTENT, 0, 0, AXIS_EXTENT, 0];
    const referenceGeometry = new T.BufferGeometry();
    referenceGeometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(referencePositions, 3),
    );
    const referenceAxis = new T.Line(
      referenceGeometry,
      this.referenceAxisMaterial,
    );
    referenceAxis.computeLineDistances();
    referenceAxis.userData.noShadow = true;
    this.earthGroup.add(referenceAxis);

    const axis = new T.Mesh(
      new T.CylinderGeometry(0.018, 0.018, AXIS_EXTENT * 2, 10),
      this.axisMaterial,
    );
    axis.userData.noShadow = true;
    this.tiltGroup.add(axis);

    const northCap = new T.Mesh(
      new T.ConeGeometry(0.075, 0.2, 12),
      this.axisMaterial,
    );
    northCap.position.y = AXIS_EXTENT + 0.08;
    northCap.userData.noShadow = true;
    this.tiltGroup.add(northCap);
  }

  setData(result: SeasonsResult) {
    const p = this.palette;
    const dark = this.theme === "dark";

    this.paintEarthTexture();
    this.earthMaterial.envMapIntensity = dark ? 0.42 : 0.65;
    this.nightMaterial.uniforms.uNightColor.value
      .set(p.bg)
      .lerp(new T.Color(p.floor), 0.35);
    this.nightMaterial.uniforms.uNightStrength.value = dark ? 0.68 : 0.55;
    this.atmosphereMaterial.color.setHex(p.signal);
    this.atmosphereMaterial.opacity = dark ? 0.085 : 0.045;
    this.sunMaterial.color.setHex(p.focus);
    this.sunMaterial.emissive.setHex(p.focus);
    this.sunMaterial.emissiveIntensity = dark ? 0.58 : 0.2;
    this.sunLight.color.setHex(p.focus);
    this.sunLight.intensity = dark ? 24 : 14;
    this.orbitMaterial.color.setHex(p.gridLine);
    this.orbitDotMaterial.color.setHex(p.structure);
    this.sunRayMaterial.color.setHex(p.focus);
    this.axisMaterial.color.setHex(p.focus);
    this.axisMaterial.emissive.setHex(p.focus);
    this.axisMaterial.emissiveIntensity = dark ? 0.15 : 0.05;
    this.referenceAxisMaterial.color.setHex(p.structure);
    this.latitudeMaterial.color.setHex(p.signal);
    this.markerMaterial.color.setHex(p.signal);
    this.markerMaterial.emissive.setHex(p.signal);
    this.markerMaterial.emissiveIntensity = dark ? 0.46 : 0.18;
    this.graticuleMaterial.color.setHex(p.signal2);

    const phase =
      (Math.PI * 2 * (result.params.dayOfYear - SOLSTICE_DAY)) / 365;
    const earthPosition = new T.Vector3(
      -Math.cos(phase) * ORBIT_RADIUS,
      ORBIT_Y,
      Math.sin(phase) * ORBIT_RADIUS,
    );
    const sunDirection = SUN_POSITION.clone()
      .sub(earthPosition)
      .normalize();

    const tiltDeg =
      result.params.tiltMode === "earth" ? AXIAL_TILT_DEG : 0;
    const axisDirection =
      tiltDeg === 0
        ? Y_AXIS.clone()
        : new T.Vector3(
            Math.sin(tiltDeg * DEG),
            Math.cos(tiltDeg * DEG),
            0,
          ).normalize();

    this.earthGroup.position.copy(earthPosition);
    this.tiltGroup.quaternion.setFromUnitVectors(
      Y_AXIS,
      axisDirection,
    );
    this.tiltGroup.updateMatrixWorld(true);

    const localSunDirection = sunDirection
      .clone()
      .applyQuaternion(this.tiltGroup.quaternion.clone().invert())
      .normalize();
    const noonSpin = Math.atan2(
      localSunDirection.x,
      localSunDirection.z,
    );
    const hourAngle = ((result.params.hour - 12) * 15) * DEG;
    this.spinGroup.rotation.y = noonSpin - hourAngle;
    this.spinGroup.updateMatrixWorld(true);

    this.nightMaterial.uniforms.uSunDir.value.copy(sunDirection);

    const latitude = result.params.latitudeDeg * DEG;
    const sinLatitude = Math.sin(latitude);
    const cosLatitude = Math.cos(latitude);
    const bandScale = Math.max(0.001, cosLatitude) * (EARTH_RADIUS + 0.022);
    this.latitudeRing.scale.set(bandScale, 1, bandScale);
    this.latitudeRing.position.y = sinLatitude * (EARTH_RADIUS + 0.022);
    this.latitudeRing.visible = cosLatitude > 0.018;

    this.observationMarker.position.set(
      0,
      sinLatitude * (EARTH_RADIUS + 0.055),
      cosLatitude * (EARTH_RADIUS + 0.055),
    );

    this.sunRayPositions[0] = SUN_POSITION.x;
    this.sunRayPositions[1] = SUN_POSITION.y;
    this.sunRayPositions[2] = SUN_POSITION.z;
    this.sunRayPositions[3] = earthPosition.x;
    this.sunRayPositions[4] = earthPosition.y;
    this.sunRayPositions[5] = earthPosition.z;
    const rayAttribute = this.sunRayGeometry.getAttribute(
      "position",
    ) as T.BufferAttribute;
    rayAttribute.needsUpdate = true;

    this.labels = [
      {
        pos: SUN_POSITION.clone().add(new T.Vector3(1.95, 0.12, 0)),
        title: "太阳",
        sub: `直射${result.directLatitudeLabel}`,
        accent: p.focusCss,
        level: "secondary",
      },
    ];
  }

  private paintEarthTexture() {
    const context = this.earthCanvas.getContext("2d");
    if (!context) return;
    const p = this.palette;
    const dark = this.theme === "dark";
    const ocean = new T.Color(p.floor)
      .lerp(new T.Color(p.signal2), dark ? 0.68 : 0.52)
      .getStyle();
    const oceanDeep = new T.Color(p.bg)
      .lerp(new T.Color(p.signal2), dark ? 0.34 : 0.26)
      .getStyle();
    const land = new T.Color(p.structure)
      .lerp(new T.Color(p.object), dark ? 0.54 : 0.62)
      .getStyle();
    const coastline = new T.Color(p.object)
      .lerp(new T.Color(p.signal), dark ? 0.2 : 0.1)
      .getStyle();

    const width = this.earthCanvas.width;
    const height = this.earthCanvas.height;
    const gradient = context.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, oceanDeep);
    gradient.addColorStop(0.5, ocean);
    gradient.addColorStop(1, oceanDeep);
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);

    const point = (longitude: number, latitude: number): [number, number] => [
      ((longitude + 180) / 360) * width,
      ((90 - latitude) / 180) * height,
    ];
    context.fillStyle = land;
    context.strokeStyle = coastline;
    context.lineWidth = 1.2;
    context.lineJoin = "round";
    for (const landMass of LAND_MASSES) {
      context.beginPath();
      landMass.forEach(([longitude, latitude], index) => {
        const [x, y] = point(longitude, latitude);
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.closePath();
      context.fill();
      context.stroke();
    }
    this.earthTexture.needsUpdate = true;
  }

  /** 绕教学场景目标旋转观察方位，供面板或宿主快捷键调用。 */
  orbitView(deltaRadians: number) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const spherical = new T.Spherical().setFromVector3(offset);
    spherical.theta += deltaRadians;
    this.camera.position.copy(this.controls.target).add(
      new T.Vector3().setFromSpherical(spherical),
    );
    this.controls.update();
    this.invalidate();
  }

  /** 恢复默认全景与观察方向。 */
  resetView() {
    this.resetCamera();
  }

  dispose() {
    if (this.runtimeDisposed) return;
    this.runtimeDisposed = true;
    this.earthTexture.dispose();
    super.dispose();
  }
}
