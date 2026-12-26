export * from "./kernels.ts";

export { ScienceHeatPanel, registerScienceHeat } from "./heat-panel.ts";
export {
  ScienceFoodwebPanel,
  registerScienceFoodweb,
} from "./foodweb-panel.ts";
export {
  ScienceCircuitPanel,
  registerScienceCircuit,
} from "./sci-circuit-panel.ts";
export {
  ScienceShadowPanel,
  registerScienceShadow,
} from "./sci-shadow-panel.ts";

import { registerScienceHeat } from "./heat-panel.ts";
import { registerScienceFoodweb } from "./foodweb-panel.ts";
import { registerScienceCircuit } from "./sci-circuit-panel.ts";
import { registerScienceShadow } from "./sci-shadow-panel.ts";

export { ScienceMoonPanel, registerScienceMoon } from "./moon-panel.ts";
import { registerScienceMoon } from "./moon-panel.ts";

export function registerScience() {
  registerScienceMoon();
  registerScienceHeat();
  registerScienceFoodweb();
  registerScienceCircuit();
  registerScienceShadow();
}
