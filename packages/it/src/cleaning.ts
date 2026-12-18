export interface RawCleanRecord {
  id: string;
  code: string;
  name: string;
  phone: string;
  score: number | null;
}

export interface CleanOptions {
  fillMissing: boolean;
  dedupe: boolean;
  codeType: "text" | "number";
  mask: boolean;
}

export interface CleanedRow {
  id: string;
  sourceIds: string[];
  code: string;
  name: string;
  phone: string;
  score: number | null;
}

export interface CleanResult {
  rows: CleanedRow[];
  fillValue: number;
  exportedText: string;
  rawCount: number;
}

export const DEFAULT_CLEAN_RECORDS: RawCleanRecord[] = [
  { id: "S01", code: "0042", name: "张敏", phone: "13800138001", score: 88 },
  { id: "S02", code: "0007", name: "李明", phone: "13900139002", score: null },
  { id: "S03", code: "0105", name: "王芳", phone: "13700137003", score: 92 },
  { id: "S04", code: "0019", name: "赵磊", phone: "13600136004", score: 76 },
  { id: "S05", code: "0007", name: "李明", phone: "13900139002", score: 84 },
  { id: "S06", code: "0088", name: "陈晨", phone: "13500135005", score: null },
];

function maskName(name: string): string {
  const chars = [...name.trim()];
  if (chars.length <= 1) return "*";
  return chars[0] + "*".repeat(chars.length - 1);
}

function maskPhone(phone: string): string {
  const s = phone.trim();
  if (s.length <= 7) return "*".repeat(s.length);
  return s.slice(0, 3) + "****" + s.slice(-4);
}

export function cleanRecords(
  records: RawCleanRecord[],
  options: CleanOptions,
): CleanResult {
  if (!records.length) throw RangeError("原始记录不能为空");
  const seen = new Set<string>();
  const validScores: number[] = [];
  for (const r of records) {
    if (!r.id.trim() || seen.has(r.id)) {
      throw RangeError(`记录 ID 无效或重复: ${r.id}`);
    }
    seen.add(r.id);
    if (r.score !== null) {
      if (!Number.isFinite(r.score)) throw RangeError(`分值非法: ${r.id}`);
      validScores.push(r.score);
    }
  }

  const fillValue = validScores.length
    ? Number(
        (validScores.reduce((a, b) => a + b, 0) / validScores.length).toFixed(1),
      )
    : 0;

  const normalized = records.map((r) => {
    const code =
      options.codeType === "number" && /^\d+$/.test(r.code.trim())
        ? String(Number(r.code.trim()))
        : r.code.trim();
    return {
      id: r.id,
      sourceIds: [r.id],
      code,
      name: options.mask ? maskName(r.name) : r.name,
      phone: options.mask ? maskPhone(r.phone) : r.phone,
      score: r.score === null && options.fillMissing ? fillValue : r.score,
    };
  });

  let rows: CleanedRow[];
  if (!options.dedupe) {
    rows = normalized;
  } else {
    const byKey = new Map<string, CleanedRow>();
    for (const row of normalized) {
      const key = row.code;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, { ...row, sourceIds: [...row.sourceIds] });
      } else {
        existing.sourceIds.push(...row.sourceIds);
        if (existing.score === null && row.score !== null) {
          existing.score = row.score;
        }
      }
    }
    rows = [...byKey.values()];
  }

  const exportedText = JSON.stringify(
    rows.map((r) => ({
      id: r.id,
      sourceIds: r.sourceIds,
      code: r.code,
      name: r.name,
      phone: r.phone,
      score: r.score,
    })),
    null,
    2,
  );

  return {
    rows,
    fillValue,
    exportedText,
    rawCount: records.length,
  };
}
