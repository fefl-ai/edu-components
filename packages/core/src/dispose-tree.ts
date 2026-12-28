import type * as T from "three";

// 仅回收整棵子树拥有的资源。外部纹理、环境图和渲染器仍归创建者。
export function disposeTree(root: T.Object3D) {
  const owned = new Set<{ dispose(): void }>();
  root.traverse((object) => {
    const drawable = object as T.Mesh & {
      getRenderTarget?: () => T.WebGLRenderTarget;
    };
    const target = drawable.getRenderTarget?.();
    if (target) owned.add(target);
    if ((object as T.InstancedMesh).isInstancedMesh)
      owned.add(object as T.InstancedMesh);
    if (
      !drawable.isMesh &&
      !(object as T.Line).isLine &&
      !(object as T.Points).isPoints
    )
      return;
    if (drawable.geometry) owned.add(drawable.geometry);
    const material = drawable.material;
    if (Array.isArray(material)) material.forEach((m) => owned.add(m));
    else if (material) owned.add(material);
  });
  for (const resource of owned) resource.dispose();
}
