import type { Group, Object3D } from "three";
export type Params = Record<string, number>;
export interface Control {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  unit?: string;
  options?: string[];
}
export interface Experiment {
  title: string;
  question: string;
  controls: Control[];
  evaluate: (
    p: Params,
    t: number,
  ) => { observation: string; explanation: string; values: Params };
}
export type Build = (
  root: Group,
  bind: (object: Object3D, key: string) => void,
) => (p: Params, t: number, values: Params) => void;
