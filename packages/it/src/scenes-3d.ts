import type { Edu3DStage, Edu3DTheme } from "@cleverfengliang/core/3d";
import { DEFAULT_LINKED_RECORDS, type LinkedRecord } from "./analysis.ts";

/**
 * @deprecated 自 0.3.0 起信息科技全部组件不再提供 3D 舞台。
 * 子路径导出仅为 0.2.0 调用方保留兼容，任意 IT 标签均返回 null。
 */

type StateObject = Record<string, unknown>;

export interface NormalizedIt3DSnapshot {
  mode: "interactive" | "demo";
  frame: number;
  params: StateObject;
  formula: string;
}

function isObject(value: unknown): value is StateObject {
  return typeof value === "object" && value !== null;
}

function parseState(input: unknown): NormalizedIt3DSnapshot {
  const raw = isObject(input) ? input : {};
  const params = isObject(raw.params) ? raw.params : raw;
  const frame =
    typeof raw.frame === "number" && Number.isFinite(raw.frame)
      ? Math.max(0, Math.round(raw.frame))
      : 0;
  return {
    mode: raw.mode === "demo" ? "demo" : "interactive",
    frame,
    params,
    formula: typeof raw.formula === "string" ? raw.formula : "a + b * 4",
  };
}

export function normalizeIt3DSnapshot(input: unknown): NormalizedIt3DSnapshot {
  return parseState(input);
}

function linkedRecordsFrom(params: StateObject): LinkedRecord[] {
  if (!Array.isArray(params.records)) return DEFAULT_LINKED_RECORDS;
  return params.records
    .filter(isObject)
    .filter(
      (item) =>
        typeof item.id === "string" && typeof item.category === "string",
    )
    .filter(
      (item) =>
        typeof item.x === "number" &&
        Number.isFinite(item.x) &&
        typeof item.y === "number" &&
        Number.isFinite(item.y),
    )
    .map((item) => ({
      id: item.id as string,
      category: item.category as string,
      x: item.x as number,
      y: item.y as number,
      ...(typeof item.label === "string" ? { label: item.label } : {}),
    }));
}

export function normalizeIt3DRecords(input: unknown): LinkedRecord[] {
  return linkedRecordsFrom(normalizeIt3DSnapshot(input).params);
}

/**
 * @deprecated 0.3.0 起信息科技无 3D 视图，保留空数组以兼容既有调用方。
 */
export const IT_3D_TAGS: string[] = [];

type SnapshotSource = EventTarget & {
  snapshot?: () => unknown;
  viewSnapshot?: () => unknown;
  addController?: (controller: { hostUpdated(): void }) => void;
  removeController?: (controller: { hostUpdated(): void }) => void;
};

/**
 * @deprecated 0.3.0 起信息科技 25 件组件全部改为纯 2D。
 * 保留 0.2.0 的调用签名并始终返回 null，不创建 WebGL 舞台。
 */
export function mountIt3DStage(
  container: HTMLElement,
  tag: string,
  theme: Edu3DTheme = "dark",
  source?: SnapshotSource | null,
): Edu3DStage | null {
  void container;
  void tag;
  void theme;
  void source;
  return null;
}
