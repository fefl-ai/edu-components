export interface SequenceFrame {
  line: number;
  label: string;
  consumedCount: number;
  remainingInputs: string[];
  vars: Record<string, string | number>;
  out: string[];
  error?: string;
}

export function sequenceTrace(
  inputs: [string, string],
  convertInt: boolean,
): SequenceFrame[] {
  const [rawA, rawB] = inputs.map((s) => s.trim());
  if (!rawA || !rawB) {
    throw RangeError("两项输入均不能为空");
  }
  const frames: SequenceFrame[] = [
    {
      line: 0,
      label: "准备顺序执行，输入队列共 2 项",
      consumedCount: 0,
      remainingInputs: [rawA, rawB],
      vars: {},
      out: [],
    },
    {
      line: 0,
      label: `读取第 1 个输入 "${rawA}" 存入变量 a`,
      consumedCount: 1,
      remainingInputs: [rawB],
      vars: { a: rawA },
      out: [],
    },
    {
      line: 1,
      label: `读取第 2 个输入 "${rawB}" 存入变量 b`,
      consumedCount: 2,
      remainingInputs: [],
      vars: { a: rawA, b: rawB },
      out: [],
    },
  ];

  if (!convertInt) {
    const joined = rawA + rawB;
    frames.push({
      line: 2,
      label: `字符串拼接 a + b → "${joined}"`,
      consumedCount: 2,
      remainingInputs: [],
      vars: { a: rawA, b: rawB, ans: joined },
      out: [],
    });
    frames.push({
      line: 3,
      label: `输出拼接结果 "${joined}"`,
      consumedCount: 2,
      remainingInputs: [],
      vars: { a: rawA, b: rawB, ans: joined },
      out: [joined],
    });
    return frames;
  }

  const numA = Number(rawA);
  const numB = Number(rawB);
  if (!Number.isInteger(numA) || !Number.isInteger(numB)) {
    frames.push({
      line: 2,
      label: `int() 转换失败："${!Number.isInteger(numA) ? rawA : rawB}" 不是整数`,
      consumedCount: 2,
      remainingInputs: [],
      vars: { a: rawA, b: rawB },
      out: [],
      error: "ValueError: invalid literal for int()",
    });
    return frames;
  }

  const sum = numA + numB;
  frames.push({
    line: 2,
    label: `数值相加 int(a) + int(b) → ${sum}`,
    consumedCount: 2,
    remainingInputs: [],
    vars: { a: rawA, b: rawB, ans: sum },
    out: [],
  });
  frames.push({
    line: 3,
    label: `输出数值结果 ${sum}`,
    consumedCount: 2,
    remainingInputs: [],
    vars: { a: rawA, b: rawB, ans: sum },
    out: [String(sum)],
  });
  return frames;
}
