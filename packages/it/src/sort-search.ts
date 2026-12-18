export type SortSearchAlgo =
  | "bubble"
  | "selection"
  | "insertion"
  | "linear"
  | "binary";

export interface SortSearchFrame {
  step: number;
  array: number[];
  compare: number[];
  swap: number[];
  range: [number, number] | null;
  foundIndex: number | null;
  comparisons: number;
  swaps: number;
  label: string;
}

export const DEFAULT_SORT_ARRAY = [5, 2, 8, 1, 9, 3, 7, 4];
export const SORTED_SEARCH_ARRAY = [1, 2, 3, 4, 5, 7, 8, 9];

export function sortSearchTrace(
  input: number[],
  algo: SortSearchAlgo,
  target = 7,
): SortSearchFrame[] {
  if (input.length < 2 || input.length > 12 || !input.every(Number.isFinite)) {
    throw RangeError("数组长度须为 2–12 的有限数值");
  }
  const a = input.slice();
  let comparisons = 0;
  let swaps = 0;
  const frames: SortSearchFrame[] = [
    {
      step: 0,
      array: a.slice(),
      compare: [],
      swap: [],
      range: algo === "binary" ? [0, a.length - 1] : null,
      foundIndex: null,
      comparisons: 0,
      swaps: 0,
      label: "初始序列",
    },
  ];

  const push = (
    label: string,
    compare: number[] = [],
    swap: number[] = [],
    range: [number, number] | null = null,
    foundIndex: number | null = null,
  ) => {
    frames.push({
      step: frames.length,
      array: a.slice(),
      compare,
      swap,
      range,
      foundIndex,
      comparisons,
      swaps,
      label,
    });
  };

  if (algo === "bubble") {
    for (let i = 0; i < a.length - 1; i++) {
      for (let j = 0; j < a.length - 1 - i; j++) {
        comparisons++;
        push(`比较 [${j}]=${a[j]} 与 [${j + 1}]=${a[j + 1]}`, [j, j + 1]);
        if (a[j] > a[j + 1]) {
          [a[j], a[j + 1]] = [a[j + 1], a[j]];
          swaps++;
          push(`交换 [${j}] ↔ [${j + 1}]`, [], [j, j + 1]);
        }
      }
    }
    push("冒泡排序完成");
  } else if (algo === "selection") {
    for (let i = 0; i < a.length - 1; i++) {
      let minIdx = i;
      for (let j = i + 1; j < a.length; j++) {
        comparisons++;
        push(`比较当前最小 [${minIdx}]=${a[minIdx]} 与 [${j}]=${a[j]}`, [minIdx, j]);
        if (a[j] < a[minIdx]) minIdx = j;
      }
      if (minIdx !== i) {
        [a[i], a[minIdx]] = [a[minIdx], a[i]];
        swaps++;
        push(`交换 [${i}] ↔ [${minIdx}]`, [], [i, minIdx]);
      }
    }
    push("选择排序完成");
  } else if (algo === "insertion") {
    for (let i = 1; i < a.length; i++) {
      let j = i;
      while (j > 0) {
        comparisons++;
        push(`比较 [${j - 1}]=${a[j - 1]} 与 [${j}]=${a[j]}`, [j - 1, j]);
        if (a[j - 1] > a[j]) {
          [a[j - 1], a[j]] = [a[j], a[j - 1]];
          swaps++;
          push(`左移交换 [${j - 1}] ↔ [${j}]`, [], [j - 1, j]);
          j--;
        } else {
          break;
        }
      }
    }
    push("插入排序完成");
  } else if (algo === "linear") {
    for (let i = 0; i < a.length; i++) {
      comparisons++;
      push(`检查 [${i}]=${a[i]} 是否等于 ${target}`, [i]);
      if (a[i] === target) {
        push(`找到目标 ${target}，位于下标 ${i}`, [], [], null, i);
        return frames;
      }
    }
    push(`顺序查找结束，未找到 ${target}`);
  } else {
    for (let i = 1; i < a.length; i++) {
      if (a[i] < a[i - 1]) throw RangeError("二分查找要求数组非降序排列");
    }
    let lo = 0;
    let hi = a.length - 1;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      comparisons++;
      push(`区间 [${lo}, ${hi}] 中点 [${mid}]=${a[mid]}`, [mid], [], [lo, hi]);
      if (a[mid] === target) {
        push(`二分命中 ${target}，位于下标 ${mid}`, [], [], [lo, hi], mid);
        return frames;
      }
      if (a[mid] < target) lo = mid + 1;
      else hi = mid - 1;
    }
    push(`二分查找结束，未找到 ${target}`);
  }

  return frames;
}
