import { experiments } from "../packages/chemistry/src/kernels.ts";
import registry from "./registry.json" with { type: "json" };

export interface Definition {
  name: string;
  subject: string;
  title: string;
  desc: string;
  hint: string;
  bg: string;
  color: string;
  grades: string[];
  path: string;
  register: string;
  // 仅在已发布包还没有单件入口时，为工作区预览指定子路径。
  preview?: { path: string; register: string };
  general?: boolean;
  museum?: number;
  embedded?: boolean;
  candidate?: boolean;
  featured?: boolean;
}

// 化学包以实验表为唯一来源，展位排在固定展品之后。
const chemistry = Object.entries(experiments).map(([name, e]) => ({
  name,
  subject: "chemistry",
  title: e.title,
  desc: e.question,
  hint: "拖动器材调节参数，拖动背景旋转视角。" + e.question,
  bg: "#dff7f5",
  color: "#0c807c",
  grades: ["junior"],
  path: "",
  register: "registerChemistry",
}));
const definitions: Definition[] = [...registry, ...chemistry];
export const entries = definitions.map((item) => ({
  ...item,
  tag: "edu-" + item.name,
  group: item.general ? 2 : 1,
}));
export type Entry = (typeof entries)[number];
export const retained3DEntries = entries
  .filter((it) => it.museum !== undefined || it.subject === "chemistry")
  .sort((a, b) => (a.museum ?? Infinity) - (b.museum ?? Infinity));
export const RETAINED_3D = new Set(retained3DEntries.map((it) => it.name));
export const has3D = (it: Entry) => RETAINED_3D.has(it.name) || !!it.embedded;
export const catalog = [...entries].sort(
  (a, b) => Number(!!b.featured) - Number(!!a.featured),
);
