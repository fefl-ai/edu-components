import { sortSearchTrace } from "./packages/it/src/sort-search";
import type { SortSearchPanel } from "./packages/it/src/sort-search-panel";
import { simulateNetwork } from "./packages/it/src/network";
import type { NetworkPanel } from "./packages/it/src/network-panel";
import { classifyKnn } from "./packages/it/src/knn";
import type { KnnPanel } from "./packages/it/src/knn-panel";
import { cpuCycleTrace } from "./packages/it/src/logic-cpu";

export function pilotStep(
  name: string,
  el: HTMLElement,
  i: number,
  data: object,
) {
  switch (name) {
    case "sort-search": {
      const p = el as SortSearchPanel,
        t = sortSearchTrace(p.array, p.algo, p.target),
        f = t[i];
      const stop = t.findIndex((s) => s.compare.length === 2);
      const [a, b] = t[stop].compare.map((j) => t[stop].array[j]);
      return {
        stop,
        total: t.length,
        title: f.swap.length
          ? "交换位置"
          : f.compare.length
            ? "比较相邻项"
            : i
              ? "排序完成"
              : "初始序列",
        question: "升序排列时，这两个数需要交换吗？",
        answer: a + " 大于 " + b + "，交换后较大的数向右移动。",
        result: f.array.join(" · "),
        caption: "比较 " + f.comparisons + " 次　交换 " + f.swaps + " 次",
      };
    }
    case "network": {
      const net = simulateNetwork((el as NetworkPanel).snapshot().params),
        t = net.steps,
        f = t[i],
        stop = t.findIndex((s) => s.edgeId !== null);
      return {
        stop,
        total: t.length,
        title: ["域名解析", "判断子网", "网关转发", "核心转发", "到达服务器"][
          i
        ],
        question: "网关转发后，为什么分片数不变，TTL 却减少了？",
        answer:
          "分片独立转发。经过网关，TTL 从 " +
          net.ttl +
          " 减到 " +
          t[stop].ttlLeft +
          "，本例无需再次分片。",
        result:
          t
            .slice(1, i + 1)
            .map((s) => s.nodeId)
            .join(" → ") || "DNS",
        caption:
          f.status === "delivered"
            ? net.packetCount + " 个分片重组完成"
            : "剩余 TTL " + f.ttlLeft,
      };
    }
    case "logic-cpu": {
      const t = cpuCycleTrace(),
        f = t[i];
      return {
        stop: t.findIndex((s) => s.phase === "decode"),
        total: t.length,
        title: ["取指", "译码", "执行与写回"][i],
        question: "执行 ADD R1, R2 后，哪个寄存器会改变？",
        answer:
          t[1].r1 +
          " + " +
          t[1].r2 +
          " = " +
          t[2].r1 +
          "，写回 R1，R2 保持不变。",
        result: "R1 = " + f.r1 + "　R2 = " + f.r2,
        caption: "PC = " + f.pc + "　" + f.ir,
      };
    }
    case "knn": {
      const p = el as KnnPanel,
        v = classifyKnn(p.samples, p.query, p.k);
      const titles = ["多数表决", "平票裁决", "样本偏差", "移动待测点"];
      return {
        stop: 1,
        total: titles.length,
        title: titles[i],
        question: "两类各得一票，本模型怎样打破平局？",
        answer:
          "平票时按最近邻裁决。最近的是 " +
          v.neighbors[0].sample.id +
          "，属于" +
          v.neighbors[0].sample.label +
          "类。",
        result:
          "甲 " +
          (v.votes["甲"] ?? 0) +
          " 票 · 乙 " +
          (v.votes["乙"] ?? 0) +
          " 票",
        caption: "k = " + p.k + "　预测为" + v.predicted + "类",
      };
    }
    case "waveform": {
      const { samples, rate } = data as { samples: number[]; rate: number };
      const stop = samples.indexOf(Math.max(...samples));
      return {
        stop,
        total: samples.length,
        title: i === stop ? "首个波峰" : "追踪采样点",
        question: "从零时刻到首个波峰经过几个采样间隔？每个间隔多长？",
        answer:
          stop +
          " 个间隔，每个为 1000 ÷ " +
          rate +
          " = " +
          1000 / rate +
          " 毫秒。",
        result: (i * 1000) / rate + " ms",
        caption: "幅值 " + samples[i] + "　" + rate + " Hz 采样",
      };
    }
  }
}
