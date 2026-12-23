import * as T from "three";

// A broad diffuse ceiling and narrow vertical softboxes, without bloom.
export function studio(
  scene: T.Scene,
  root: T.Group,
  light: T.DirectionalLight,
) {
  const width = 256,
    height = 128;
  const pixels = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const u = x / width,
        v = y / height;
      let value = 0.06 + 0.28 * v;
      for (const center of [0.07, 0.32, 0.68, 0.91]) {
        value +=
          3.4 *
          Math.exp(-(((u - center) / 0.018) ** 2 + ((v - 0.57) / 0.25) ** 6));
      }
      value += 1.6 * Math.exp(-(((v - 0.82) / 0.055) ** 2));
      pixels.set([value, value * 0.975, value * 0.93, 1], (y * width + x) * 4);
    }
  const env = new T.DataTexture(
    pixels,
    width,
    height,
    T.RGBAFormat,
    T.FloatType,
  );
  env.mapping = T.EquirectangularReflectionMapping;
  env.needsUpdate = true;
  scene.environment = env;
  scene.environmentIntensity = 0.45;
  light.castShadow = true;
  Object.assign(light.shadow.camera, {
    left: -6,
    right: 6,
    bottom: -6,
    top: 6,
    near: 0.5,
    far: 23,
  });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.normalBias = 0.015;
  light.shadow.bias = -0.00035;
  const seen = new Set<T.Material>();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    for (const m of [o.material].flat()) {
      if (!(m instanceof T.MeshStandardMaterial)) continue;
      if (!m.transparent) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
      if (seen.has(m)) continue;
      seen.add(m);
      if (m.transparent && m.opacity <= 0.43) {
        m.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
 float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
 diffuseColor.a = min(0.68, diffuseColor.a * 0.65 + rim * 0.43);
 outgoingLight += vec3(0.24,0.29,0.32)*rim;
 #include <opaque_fragment>`,
          );
        };
      }
    }
  });
  return () => {
    env.dispose();
    light.shadow.dispose();
  };
}
