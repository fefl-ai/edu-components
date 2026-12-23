import { experiments } from "./kernels.ts";
import { ChemPanel } from "./panel.ts";
export { experiments };
const scenes = [
  () => import("./c01-scene.ts"),
  () => import("./c02-scene.ts"),
  () => import("./c03-scene.ts"),
  () => import("./c04-scene.ts"),
  () => import("./c05-scene.ts"),
  () => import("./c06-scene.ts"),
  () => import("./c07-scene.ts"),
  () => import("./c08-scene.ts"),
];
export function registerChemistry() {
  Object.entries(experiments).forEach(([name, experiment], i) => {
    const tag = "edu-" + name;
    if (!customElements.get(tag))
      customElements.define(
        tag,
        class extends ChemPanel {
          constructor() {
            super(experiment, scenes[i]);
          }
        },
      );
  });
}
