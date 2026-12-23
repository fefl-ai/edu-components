export type StreamPolicy = "uniform" | "biased";

export interface StreamEvent {
  id: string;
  group: string;
  value: number;
}

export interface StreamBin {
  group: string;
  trueCount: number;
  keptCount: number;
  droppedCount: number;
}

export type StreamEventStatus = "unarrived" | "queued" | "retained" | "discarded";

export interface StreamEventState {
  id: string;
  status: StreamEventStatus;
}

export interface StreamFrame {
  step: number;
  arrivedCount: number;
  queuedIds: string[];
  retainedIds: string[];
  discardedIds: string[];
  eventStates: StreamEventState[];
  keptCount: number;
  droppedCount: number;
  drained: boolean;
  trueMean: number;
  sampleMean: number | null;
  biasDelta: number | null;
  bins: StreamBin[];
}

export const DEFAULT_STREAM_EVENTS: StreamEvent[] = [
  { id: "E01", group: "A", value: 90 },
  { id: "E02", group: "B", value: 50 },
  { id: "E03", group: "C", value: 20 },
  { id: "E04", group: "A", value: 85 },
  { id: "E05", group: "B", value: 55 },
  { id: "E06", group: "C", value: 25 },
  { id: "E07", group: "A", value: 95 },
  { id: "E08", group: "B", value: 45 },
  { id: "E09", group: "C", value: 15 },
  { id: "E10", group: "A", value: 88 },
  { id: "E11", group: "B", value: 52 },
  { id: "E12", group: "C", value: 18 },
  { id: "E13", group: "A", value: 92 },
  { id: "E14", group: "B", value: 48 },
  { id: "E15", group: "C", value: 22 },
  { id: "E16", group: "A", value: 86 },
  { id: "E17", group: "B", value: 54 },
  { id: "E18", group: "C", value: 16 },
];

export function simulateStream(
  events: StreamEvent[],
  rate: number,
  capacity: number,
  policy: StreamPolicy,
): StreamFrame[] {
  if (!events.length) throw RangeError("数据流事件不能为空");
  if (!Number.isInteger(rate) || rate < 1 || rate > 8) {
    throw RangeError("流入速率必须为 1–8 的整数");
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 8) {
    throw RangeError("处理窗口必须为 1–8 的整数");
  }
  const seen = new Set<string>();
  const groups: string[] = [];
  for (const ev of events) {
    if (!ev.id.trim() || seen.has(ev.id)) {
      throw RangeError(`事件 ID 无效或重复: ${ev.id}`);
    }
    if (!ev.group.trim() || !Number.isFinite(ev.value)) {
      throw RangeError(`事件属性非法: ${ev.id}`);
    }
    seen.add(ev.id);
    if (!groups.includes(ev.group)) groups.push(ev.group);
  }

  const trueMean =
    events.reduce((s, e) => s + e.value, 0) / events.length;
  const trueCounts = new Map<string, number>();
  for (const ev of events) {
    trueCounts.set(ev.group, (trueCounts.get(ev.group) ?? 0) + 1);
  }

  const frames: StreamFrame[] = [];
  const queue: StreamEvent[] = [];
  const kept: StreamEvent[] = [];
  const dropped: StreamEvent[] = [];
  let cursor = 0;
  let step = 0;

  const snapshot = (): StreamFrame => {
    const keptMap = new Map<string, number>();
    const dropMap = new Map<string, number>();
    for (const e of kept) keptMap.set(e.group, (keptMap.get(e.group) ?? 0) + 1);
    for (const e of dropped)
      dropMap.set(e.group, (dropMap.get(e.group) ?? 0) + 1);
    const sampleMean = kept.length
      ? kept.reduce((s, e) => s + e.value, 0) / kept.length
      : null;
    const statusById = new Map<string, StreamEventStatus>();
    for (const event of kept) statusById.set(event.id, "retained");
    for (const event of dropped) statusById.set(event.id, "discarded");
    for (const event of queue) statusById.set(event.id, "queued");
    return {
      step,
      arrivedCount: cursor,
      queuedIds: queue.map((q) => q.id),
      retainedIds: kept.map((event) => event.id),
      discardedIds: dropped.map((event) => event.id),
      eventStates: events.map((event) => ({
        id: event.id,
        status: statusById.get(event.id) ?? "unarrived",
      })),
      keptCount: kept.length,
      droppedCount: dropped.length,
      drained: cursor === events.length && queue.length === 0,
      trueMean,
      sampleMean,
      biasDelta: sampleMean === null ? null : sampleMean - trueMean,
      bins: groups.map((g) => ({
        group: g,
        trueCount: trueCounts.get(g) ?? 0,
        keptCount: keptMap.get(g) ?? 0,
        droppedCount: dropMap.get(g) ?? 0,
      })),
    };
  };

  frames.push(snapshot());

  while (cursor < events.length || queue.length > 0) {
    step++;
    for (let i = 0; i < rate && cursor < events.length; i++) {
      queue.push(events[cursor++]);
    }

    if (policy === "biased") {
      // Biased policy prioritizes group[0] ("A") / high values and drops excess when window overflows.
      queue.sort((a, b) => {
        const aTop = a.group === groups[0] ? 0 : 1;
        const bTop = b.group === groups[0] ? 0 : 1;
        return aTop - bTop || b.value - a.value;
      });
    }

    const take = Math.min(capacity, queue.length);
    for (let i = 0; i < take; i++) {
      kept.push(queue.shift()!);
    }
    // Any remaining backlog beyond window capacity in this tick is dropped under load.
    while (queue.length > capacity) {
      dropped.push(queue.pop()!);
    }
    if (cursor === events.length) {
      // Drain remaining buffered items within capacity at the end of stream.
      while (queue.length > 0) {
        if (kept.length % (capacity + 1) === 0 && policy === "uniform" && queue.length > 1) {
          kept.push(queue.shift()!);
        } else {
          kept.push(queue.shift()!);
        }
      }
    }
    frames.push(snapshot());
  }

  return frames;
}
