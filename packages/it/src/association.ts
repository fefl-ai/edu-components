export interface BasketRecord {
  id: string;
  items: string[];
  label?: string;
}

export type AssociationScope = "all" | "antecedent" | "both";

export interface AssociationResult {
  items: string[];
  antecedent: string;
  consequent: string;
  scope: AssociationScope;
  totalCount: number;
  antecedentCount: number;
  consequentCount: number;
  bothCount: number;
  support: number;
  confidence: number | null;
  lift: number | null;
  matrix: {
    both: number;
    antOnly: number;
    consOnly: number;
    neither: number;
  };
  shownRecords: BasketRecord[];
  activeId: string | null;
}

export const DEFAULT_BASKET_RECORDS: BasketRecord[] = [
  { id: "T01", items: ["甲", "乙", "丙"] },
  { id: "T02", items: ["甲", "乙"] },
  { id: "T03", items: ["甲", "乙", "丁"] },
  { id: "T04", items: ["甲", "丙"] },
  { id: "T05", items: ["乙", "丙"] },
  { id: "T06", items: ["乙", "丁"] },
  { id: "T07", items: ["丙", "丁"] },
  { id: "T08", items: ["丙"] },
  { id: "T09", items: ["丁"] },
  { id: "T10", items: ["丙", "丁"] },
];

export function collectItems(records: BasketRecord[]): string[] {
  const seen = new Set<string>();
  for (const r of records) {
    for (const item of r.items) {
      if (item.trim()) seen.add(item);
    }
  }
  return [...seen];
}

export function analyzeAssociation(
  records: BasketRecord[],
  antecedent: string,
  consequent: string,
  scope: AssociationScope = "all",
  activeId: string | null = null,
): AssociationResult {
  if (!records.length) throw RangeError("交易记录不能为空");
  const seenIds = new Set<string>();
  for (const r of records) {
    if (!r.id.trim() || seenIds.has(r.id)) {
      throw RangeError(`记录 ID 无效或重复: ${r.id}`);
    }
    if (!r.items.length) {
      throw RangeError(`记录项集不能为空: ${r.id}`);
    }
    seenIds.add(r.id);
  }
  if (!antecedent.trim() || !consequent.trim() || antecedent === consequent) {
    throw RangeError("前件与后件必须为不同的非空项");
  }

  let both = 0;
  let antOnly = 0;
  let consOnly = 0;
  let neither = 0;
  const antecedentMatches: BasketRecord[] = [];
  const bothMatches: BasketRecord[] = [];

  for (const r of records) {
    const hasA = r.items.includes(antecedent);
    const hasB = r.items.includes(consequent);
    if (hasA && hasB) {
      both++;
      antecedentMatches.push(r);
      bothMatches.push(r);
    } else if (hasA) {
      antOnly++;
      antecedentMatches.push(r);
    } else if (hasB) {
      consOnly++;
    } else {
      neither++;
    }
  }

  const totalCount = records.length;
  const antecedentCount = both + antOnly;
  const consequentCount = both + consOnly;
  const support = both / totalCount;
  const confidence = antecedentCount > 0 ? both / antecedentCount : null;
  const consequentSupport = consequentCount / totalCount;
  const lift =
    confidence !== null && consequentSupport > 0
      ? confidence / consequentSupport
      : null;

  const shownRecords =
    scope === "both"
      ? bothMatches
      : scope === "antecedent"
        ? antecedentMatches
        : records.slice();

  const shownIds = new Set(shownRecords.map((r) => r.id));
  const nextActiveId = activeId && shownIds.has(activeId) ? activeId : null;

  return {
    items: collectItems(records),
    antecedent,
    consequent,
    scope,
    totalCount,
    antecedentCount,
    consequentCount,
    bothCount: both,
    support,
    confidence,
    lift,
    matrix: { both, antOnly, consOnly, neither },
    shownRecords,
    activeId: nextActiveId,
  };
}
