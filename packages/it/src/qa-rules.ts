export interface QaRule {
  id: string;
  keywords: string[];
  condition: string;
  answer: string;
  invalidWhen: string;
}

export interface QaRuleHit {
  rule: QaRule;
  ruleId: string;
  matchedKeywords: string[];
  matchedSlots: number[];
  evidence: string;
}

export interface QaRuleResult {
  query: string;
  counterexample: boolean;
  hits: QaRuleHit[];
  matchedRule: QaRule | null;
  matchedKeywords: string[];
  refused: boolean;
  answerText: string;
  disclaimer: string;
}

export const DEFAULT_QA_RULES: QaRule[] = [
  {
    id: "R1",
    keywords: ["不制冷", "闪烁"],
    condition: "同时包含「不制冷」且「闪烁」",
    answer: "建议先断电清洗滤网，再检查外机电源与工作模式。",
    invalidWhen: "电源未插或停电（外部前提不成立）",
  },
  {
    id: "R2",
    keywords: ["无法开机"],
    condition: "包含「无法开机」",
    answer: "请检查插座供电及遥控器电池电量。",
    invalidWhen: "主板硬件已损坏",
  },
  {
    id: "R3",
    keywords: ["漏水"],
    condition: "包含「漏水」",
    answer: "请检查室内机排水管是否弯折或堵塞。",
    invalidWhen: "室外冷凝水正常排放",
  },
];

export function evaluateQaRules(
  query: string,
  counterexample = false,
): QaRuleResult {
  const q = query.trim();
  const disclaimer = "符号规则模拟（非真实大模型，仅按显式关键词与条件匹配）";
  if (!q) {
    return {
      query: q,
      counterexample,
      hits: [],
      matchedRule: null,
      matchedKeywords: [],
      refused: true,
      answerText: "无法回答：问句为空，请补充问题描述。",
      disclaimer,
    };
  }

  const hits: QaRuleHit[] = [];
  for (const rule of DEFAULT_QA_RULES) {
    const matchedSlots = rule.keywords.flatMap((kw, slot) => (q.includes(kw) ? [slot] : []));
    if (!rule.keywords.length || matchedSlots.length !== rule.keywords.length) continue;
    const matchedKeywords = rule.keywords.slice();
    hits.push({
      rule,
      ruleId: rule.id,
      matchedKeywords,
      matchedSlots,
      evidence: `${rule.condition}；命中槽 ${matchedSlots.join(",")}；关键词「${matchedKeywords.join("」「")}」`,
    });
  }

  const first = hits[0];
  if (!first) {
    return {
      query: q,
      counterexample,
      hits,
      matchedRule: null,
      matchedKeywords: [],
      refused: true,
      answerText: "无法回答：未命中任何知识库规则，系统拒绝猜测。",
      disclaimer,
    };
  }
  if (counterexample) {
    return {
      query: q,
      counterexample,
      hits,
      matchedRule: first.rule,
      matchedKeywords: first.matchedKeywords.slice(),
      refused: true,
      answerText: `规则 ${first.rule.id} 已命中但因反例失效（${first.rule.invalidWhen}），已拒答。`,
      disclaimer,
    };
  }
  return {
    query: q,
    counterexample,
    hits,
    matchedRule: first.rule,
    matchedKeywords: first.matchedKeywords.slice(),
    refused: false,
    answerText: first.rule.answer,
    disclaimer,
  };
}
