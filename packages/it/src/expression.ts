export type Value = number | string;
export type ExprNode = { token: string; at: number; children: ExprNode[] };
export type Step = {
  node: ExprNode;
  values: Record<number, Value>;
  label: string;
};
type Issue = {
  code: "SYNTAX" | "NAME" | "TYPE" | "ZERO" | "LIMIT";
  at: number;
  message: string;
};
type Evaluation = {
  root?: ExprNode;
  steps: Step[];
  value?: Value;
  error?: Issue;
};
class Problem extends Error {
  issue: Issue;
  constructor(code: Issue["code"], at: number, message: string) {
    super(message);
    this.issue = { code, at, message };
  }
}
const power: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2 };
function parse(source: string) {
  if (source.length > 120)
    throw new Problem("LIMIT", 120, "最多输入 120 个字符");
  const pattern =
    /\s+|[A-Za-z_]\w*|\d+(?:\.\d*)?|\.\d+|"[^"\\\r\n]*"|'[^'\\\r\n]*'|[()+*/-]/y;
  let cursor = 0,
    nodes = 0;
  function next() {
    while (cursor < source.length) {
      const at = cursor;
      pattern.lastIndex = at;
      const token = pattern.exec(source)?.[0];
      if (!token)
        throw new Problem("SYNTAX", at, "不支持此字符或字符串缺少结束引号");
      cursor += token.length;
      if (token.trim()) return { token, at };
    }
    return { token: "", at: cursor };
  }
  let look = next();
  function take() {
    const current = look;
    look = next();
    return current;
  }
  function read(min: number): ExprNode {
    const head = take();
    let left: ExprNode;
    if (head.token === "(") {
      left = read(0);
      if (look.token !== ")")
        throw new Problem("SYNTAX", look.at, "需要右括号 )");
      take();
    } else {
      if (!head.token || [")", "*", "/"].includes(head.token))
        throw new Problem("SYNTAX", head.at, "需要数字、变量或括号内的表达式");
      nodes++;
      left = {
        ...head,
        children: ["-", "+"].includes(head.token) ? [read(3)] : [],
      };
    }
    while (Object.hasOwn(power, look.token) && power[look.token] >= min) {
      const op = take();
      nodes++;
      left = { ...op, children: [left, read(power[op.token] + 1)] };
    }
    return left;
  }
  const root = read(0);
  if (look.token)
    throw new Problem("SYNTAX", look.at, "多余的输入，检查运算符和括号");
  if (nodes > 31) throw new Problem("LIMIT", 0, "最多 31 个求值节点");
  return root;
}
export function evaluateExpression(
  source: string,
  bindings: Record<string, Value> = {},
): Evaluation {
  const steps: Step[] = [];
  const values: Record<number, Value> = {};
  let root: ExprNode | undefined;
  function visit(node: ExprNode): Value {
    const { token, at, children } = node;
    const args = children.map(visit);
    const [a, b] = args;
    let value: Value;
    if (!args.length) {
      if (/^["']/.test(token)) value = token.slice(1, -1);
      else if (/^[.\d]/.test(token)) value = Number(token);
      else if (Object.hasOwn(bindings, token)) value = bindings[token];
      else throw new Problem("NAME", at, "未定义变量 " + token);
    } else if (token === "+" && typeof a === "string" && typeof b === "string")
      value = a + b;
    else {
      if (typeof a !== "number" || (args.length === 2 && typeof b !== "number"))
        throw new Problem(
          "TYPE",
          at,
          "此运算需要数字，只有两个字符串可用 + 拼接",
        );
      if (args.length === 1) value = token === "-" ? -a : a;
      else if (typeof b !== "number") throw new Problem("TYPE", at, "需要数值");
      else if (token === "+") value = a + b;
      else if (token === "-") value = a - b;
      else if (token === "*") value = a * b;
      else {
        if (b === 0) throw new Problem("ZERO", at, "除数不能为 0");
        value = a / b;
      }
    }
    if (typeof value !== "string" && !Number.isFinite(value))
      throw new Problem("LIMIT", at, "结果超出有限数值范围");
    values[at] = value;
    const show = (v: Value) => JSON.stringify(v);
    const part =
      args.length === 2
        ? show(a) + " " + token + " " + show(b)
        : args.length
          ? token + show(a)
          : "读取 " + token;
    steps.push({
      node,
      values: { ...values },
      label: part + " → " + show(value),
    });
    return value;
  }
  try {
    root = parse(source);
    const value = visit(root);
    return { root, steps, value };
  } catch (error) {
    if (!(error instanceof Problem)) throw error;
    return { root, steps, error: error.issue };
  }
}
