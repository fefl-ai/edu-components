import { rangeError, type EduError } from "@cleverfengliang/core/errors";

export type RecursionAlgorithm = "factorial" | "fibonacci";
export interface RecursionParams {
  algorithm: RecursionAlgorithm;
  n: number;
}
export interface RecursionNode {
  id: string;
  parentId: string | null;
  argument: number;
  depth: number;
  order: number;
  result: number | null;
}
export interface RecursionFrame {
  index: number;
  phase: "call" | "return";
  activeId: string;
  stackIds: string[];
  result: number | null;
  codeLine: number;
  title: string;
  detail: string;
}
export interface RecursionModel {
  params: RecursionParams;
  nodes: RecursionNode[];
  frames: RecursionFrame[];
  result: number;
  callCount: number;
  maxDepth: number;
}

export const RECURSION_DEFAULT_PARAMS: RecursionParams = {
  algorithm: "factorial",
  n: 4,
};

export class RecursionInputError extends RangeError {
  readonly eduError: EduError;
  constructor(error: EduError) {
    super(error.message);
    this.name = "RecursionInputError";
    this.eduError = error;
  }
}

function fail(path: string, message: string, received: unknown, hint: string): never {
  throw new RecursionInputError(rangeError(path, message, { received, hint }));
}

export function validateRecursionParams(params: RecursionParams): RecursionParams {
  if (!params || typeof params !== "object") fail("params", "须为递归参数对象", params, "传入 algorithm 与 n");
  const unknown = Object.keys(params).find((key) => !["algorithm", "n"].includes(key));
  if (unknown) fail(unknown, "是未声明字段", (params as unknown as Record<string, unknown>)[unknown], `删除 ${unknown}`);
  if (params.algorithm !== "factorial" && params.algorithm !== "fibonacci") {
    fail("algorithm", "只能是 factorial 或 fibonacci", params.algorithm, "选择受限递归算法");
  }
  if (!Number.isInteger(params.n) || params.n < 0 || params.n > 7) {
    fail("n", "须为 0–7 的整数", params.n, "把 n 调整到 0–7，避免过深递归");
  }
  return { algorithm: params.algorithm, n: params.n };
}

export function buildRecursionTrace(input: RecursionParams): RecursionModel {
  const params = validateRecursionParams(input);
  const nodes: RecursionNode[] = [];
  const frames: RecursionFrame[] = [];
  const stack: string[] = [];
  let maxDepth = 0;

  const pushFrame = (
    phase: RecursionFrame["phase"],
    activeId: string,
    result: number | null,
    codeLine: number,
    title: string,
    detail: string,
  ) => {
    frames.push({ index: frames.length, phase, activeId, stackIds: [...stack], result, codeLine, title, detail });
  };

  function visit(argument: number, parentId: string | null, depth: number): number {
    const id = `call-${nodes.length}`;
    const node: RecursionNode = { id, parentId, argument, depth, order: nodes.length, result: null };
    nodes.push(node);
    stack.push(id);
    maxDepth = Math.max(maxDepth, stack.length);
    const base = params.algorithm === "factorial" ? argument === 0 : argument <= 1;
    const name = params.algorithm === "factorial" ? "fact" : "fib";
    pushFrame("call", id, null, base ? 2 : 4, `调用 ${name}(${argument})`, base ? "到达基例，准备直接返回" : `先把 ${name}(${argument}) 压栈，继续求子调用`);

    let result: number;
    if (params.algorithm === "factorial") {
      result = argument === 0 ? 1 : argument * visit(argument - 1, id, depth + 1);
    } else if (argument <= 1) {
      result = argument;
    } else {
      result = visit(argument - 1, id, depth + 1) + visit(argument - 2, id, depth + 1);
    }
    node.result = result;
    stack.pop();
    pushFrame("return", id, result, base ? 2 : 4, `返回 ${name}(${argument}) = ${result}`, stack.length ? "把结果交还父调用，父调用继续计算" : "最外层调用返回，得到最终结果");
    return result;
  }

  const result = visit(params.n, null, 0);
  return { params, nodes, frames, result, callCount: nodes.length, maxDepth };
}
