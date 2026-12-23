import * as T from "three";
import type { BeltMaterial } from "./contracts.ts";
import { buildConveyor } from "./machine-conveyor.ts";
import { ModelKit } from "./machine-parts.ts";
import { buildRobot } from "./machine-robot.ts";
import type { sortingCycle } from "./sorting.ts";

type SortingState = ReturnType<typeof sortingCycle>;

export function machine(scene: T.Scene) {
  const kit = new ModelKit();
  const conveyor = buildConveyor(kit, scene);
  const robot = buildRobot(kit, scene);

  return {
    draw(
      state: SortingState,
      sensor: number,
      distance: number,
      material: Required<BeltMaterial>,
    ) {
      conveyor.draw(state, sensor, distance, material);
      robot.draw(state);
    },
    dispose() {
      kit.dispose();
    },
  };
}
