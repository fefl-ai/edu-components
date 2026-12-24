// ⚠️ 由 scripts/sync-core.mjs 从 packages/core/src 生成，请勿手改；修改源文件后运行 node scripts/sync-core.mjs
/**
 * 结构化报错：让调用方（尤其是 AI）读到报错即可自行修正。
 * 纯函数、无 DOM 依赖，可在 Node 测试中直接引用。
 */

export interface EduError {
  /** KIND | SCHEMA | RANGE | INPUT | SERIES 等稳定错误码 */
  code: string;
  /** 出错字段路径，如 `data.focalLength` */
  path: string;
  /** 面向人的中文说明，已包含路径与期望 */
  message: string;
  /** 期望的取值约束（范围、枚举、类型等） */
  expected?: unknown;
  /** 实际收到的值（过长会被截断） */
  received?: unknown;
  /** 一句可执行的修复建议 */
  hint: string;
}

type Issue = {
  code: string;
  path: PropertyKey[];
  message: string;
};

const TYPE_NAMES: Record<string, string> = {
  number: "数字",
  int: "整数",
  string: "字符串",
  boolean: "布尔值",
  object: "对象",
  array: "数组",
  literal: "固定值",
};

export function pick(input: unknown, path: PropertyKey[]): unknown {
  let cur: unknown = input;
  for (const key of path) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<PropertyKey, unknown>)[key];
  }
  return cur;
}

function brief(value: unknown): unknown {
  if (value === undefined) return undefined;
  try {
    const text = JSON.stringify(value);
    if (text !== undefined && text.length > 120) return text.slice(0, 117) + "...";
  } catch {
    return String(value);
  }
  return value;
}

const show = (v: unknown) => (v === undefined ? "缺失" : JSON.stringify(brief(v)));

export function kindError(received: unknown, expected?: string | string[]): EduError {
  const list = expected === undefined ? undefined : ([] as string[]).concat(expected);
  return {
    code: "KIND",
    path: "kind",
    message: list
      ? `kind 应为 ${list.join(" / ")}，实际为 ${show(received)}`
      : `kind ${show(received)} 不是已注册的组件类型`,
    expected: list,
    received: brief(received),
    hint: list
      ? `把 kind 设为 "${list[0]}"，并与组件标签名保持一致`
      : "对照 manifest.json 中的 tag 列表填写 kind",
  };
}

/** 把一条 zod issue 转为结构化错误。`input` 为原始输入，用于回填 received。 */
export function describeIssue(issue: Issue, input: unknown, code = "SCHEMA"): EduError {
  const detail = issue as Issue & Record<string, unknown>;
  const extra = issue.code === "unrecognized_keys" ? [(detail.keys as string[])[0]] : [];
  const segs = [...issue.path, ...extra];
  const path = segs.map(String).join(".") || "input";
  const received = brief(pick(input, segs));
  let expected: unknown;
  let hint: string;
  let what: string;
  switch (issue.code) {
    case "too_big":
    case "too_small": {
      const big = issue.code === "too_big";
      const bound = big ? detail.maximum : detail.minimum;
      const inclusive = detail.inclusive !== false;
      const origin = String(detail.origin ?? "number");
      if (origin === "array" || origin === "string" || origin === "set") {
        expected = big ? { maxLength: bound } : { minLength: bound };
        what = `长度${big ? "不能超过" : "至少为"} ${String(bound)}`;
        hint = `把 ${path} 的长度调整为${big ? "≤" : "≥"} ${String(bound)}`;
      } else {
        expected = big
          ? { max: bound, inclusive }
          : { min: bound, inclusive };
        what = `应${big ? (inclusive ? "≤" : "<") : inclusive ? "≥" : ">"} ${String(bound)}`;
        hint = `把 ${path} 改为${big ? "不大于" : "不小于"} ${String(bound)} 的值`;
      }
      break;
    }
    case "not_multiple_of":
      expected = { step: detail.divisor };
      what = `必须是 ${String(detail.divisor)} 的整数倍`;
      hint = `把 ${path} 取整到步长 ${String(detail.divisor)}`;
      break;
    case "invalid_type": {
      const t = String(detail.expected);
      expected = { type: t };
      what = received === undefined ? `缺少必填字段（${TYPE_NAMES[t] ?? t}）` : `应为${TYPE_NAMES[t] ?? t}`;
      hint = received === undefined ? `补上 ${path}` : `把 ${path} 改为${TYPE_NAMES[t] ?? t}`;
      break;
    }
    case "invalid_value": {
      const values = detail.values as unknown[];
      expected = { oneOf: values };
      what = `只能取 ${values.map((v) => JSON.stringify(v)).join(" / ")}`;
      hint = `把 ${path} 改为 ${values.map((v) => JSON.stringify(v)).join("、")} 之一`;
      break;
    }
    case "unrecognized_keys":
      expected = { additionalProperties: false };
      what = "是未声明字段";
      hint = `删除 ${path}；可用字段见 manifest.json 中该组件的 schema`;
      break;
    case "invalid_format":
      expected = { format: detail.format, pattern: detail.pattern };
      what = "格式不正确";
      hint = `按 schema 要求的格式填写 ${path}`;
      break;
    default:
      expected = undefined;
      what = issue.message;
      hint = `对照 manifest.json 中的 schema 与 example 修正 ${path}`;
  }
  return {
    code,
    path,
    message: `${path} ${what}（收到 ${show(received)}）`,
    expected,
    received,
    hint,
  };
}

/** 运行期范围错误（内核判据、帧越界等）的统一构造器。 */
export function rangeError(
  path: string,
  message: string,
  extra: { expected?: unknown; received?: unknown; hint?: string } = {},
  code = "RANGE",
): EduError {
  return {
    code,
    path,
    message: `${path} ${message}`,
    expected: extra.expected,
    received: brief(extra.received),
    hint: extra.hint ?? `调整 ${path} 后重试；合法取值见 manifest.json`,
  };
}
