import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import { createEarthMapTexture } from "./earth-texture.ts";
import { buildOrrery, solarSurface } from "./orrery.ts";
import { orbitAngle, type SeasonsResult } from "./seasons.ts";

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
const SUN_POSITION = new T.Vector3(0, ORBIT_Y, 0);
const DEG = Math.PI / 180;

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
  float night = 1.0 - smoothstep(-0.08, 0.08, facing);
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
  private earthTexture?: T.CanvasTexture;
  private textureTheme?: Edu3DTheme;
  private readonly arm:T.Group;
  private readonly closeup: {pos:[number,number,number];target:[number,number,number]};
  private following=false;
  private readonly earthMaterial: T.MeshStandardMaterial;
  private readonly nightMaterial: T.ShaderMaterial;
  private readonly atmosphereMaterial: T.MeshBasicMaterial;
  private readonly sunMaterial = solarSurface();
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
    const closeup={label:"晨昏线",pos:[0,0,0] as [number,number,number],target:[0,0,0] as [number,number,number]};
    super(container, {
      theme,
      on2D: callbacks.on2D,
      cameraPos: [2.6, 5.9, -12.4],
      target: [0, ORBIT_Y - 0.57, 0],
      fov: 35,
      gridSize: 16,
      floorRadius: 9,
      hint: "金轴指北 · 青环为观察纬线 · 地轴方向保持不变",
      views: [
        {
          label: "侧视",
          pos: [9.8, 5.8, 6.5],
          target: [0, ORBIT_Y - 0.57, 0],
        },
        {
          label: "俯视",
          pos: [0, 20.7, 0.1],
          target: [0, ORBIT_Y, 0],
        },
        closeup,
      ],
    });
    this.closeup=closeup;
    this.arm=buildOrrery(this.world,SUN_POSITION,ORBIT_RADIUS);
    this.earthMaterial = new T.MeshStandardMaterial({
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
      new T.SphereGeometry(SUN_RADIUS, 80, 48),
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
    earth.rotation.y=-Math.PI/2;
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
      new T.SphereGeometry(0.063, 20, 14),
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

    if(this.textureTheme!==this.theme){
      this.earthTexture?.dispose();
      this.earthTexture=createEarthMapTexture(this.theme)??undefined;
      this.earthMaterial.map=this.earthTexture??null;
      this.earthMaterial.needsUpdate=true;
      this.textureTheme=this.theme;
    }
    this.earthMaterial.envMapIntensity = dark ? 0.42 : 0.65;
    this.nightMaterial.uniforms.uNightColor.value
      .set(0x041024);
    this.nightMaterial.uniforms.uNightStrength.value = dark ? 0.88 : 0.84;
    this.atmosphereMaterial.color.setHex(p.signal);
    this.atmosphereMaterial.opacity = dark ? 0.085 : 0.045;
    this.sunLight.color.setHex(0xffe8bc);
    this.sunLight.intensity = dark ? 24 : 14;
    this.orbitMaterial.color.setHex(p.object);
    this.orbitMaterial.dashSize=.14;
    this.orbitMaterial.gapSize=.1;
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

    const phase = orbitAngle(result.params.dayOfYear);
    this.arm.rotation.y=phase;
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

    this.closeup.target=earthPosition.toArray();
    this.closeup.pos=earthPosition.clone().add(new T.Vector3(-sunDirection.z,.1,sunDirection.x).multiplyScalar(4.55)).toArray();
    if(this.following && !earthPosition.equals(this.earthGroup.position)) this.flyTo(3,0);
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
    this.spinGroup.rotation.y = noonSpin + hourAngle;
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
        pos: SUN_POSITION.clone().add(new T.Vector3(0,1.25,0)),
        title: `太阳 · ${result.params.tiltMode==="earth"?"地轴倾角 23.44°":"地轴直立"}`,
        sub: `直射${result.directLatitudeLabel}`,
        accent: p.focusCss,
        level: "secondary",
      },
    ];
  }

  override flyTo(index:number, ms=800) {
    this.following=index===3;
    super.flyTo(index, this.following?0:ms);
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
    this.earthTexture?.dispose();
    super.dispose();
  }
}
