export interface BinaryStateResult {
  bits: number[];
  decimal: number;
  binary: string;
  hex: string;
  expectedParity: number;
  receivedBits: number[];
  flippedCount: number;
  parityOk: boolean;
  message: string;
}

export function inspectBinary8421(
  bits: number[],
  flippedIndices: number[] = [],
): BinaryStateResult {
  if (bits.length !== 8 || bits.some((b) => b !== 0 && b !== 1)) {
    throw RangeError("必须为 8 位二进制序列（0/1）");
  }
  let decimal = 0;
  for (let i = 0; i < 8; i++) {
    decimal = (decimal << 1) | bits[i];
  }
  const ones = bits.reduce((a, b) => a + b, 0);
  const expectedParity = ones % 2; // 偶校验位
  const receivedBits = bits.slice();
  const uniqueFlips = [...new Set(flippedIndices)].filter(
    (idx) => Number.isInteger(idx) && idx >= 0 && idx < 8,
  );
  for (const idx of uniqueFlips) {
    receivedBits[idx] = receivedBits[idx] ? 0 : 1;
  }
  const rxOnes = receivedBits.reduce((a, b) => a + b, 0);
  const parityOk = rxOnes % 2 === expectedParity;

  const message =
    uniqueFlips.length === 0
      ? `偶校验位 = ${expectedParity}，无比特翻转`
      : !parityOk
        ? `奇偶校验报错：检测到 ${uniqueFlips.length} 位翻转（第 ${uniqueFlips.join("、")} 位）`
        : `校验通过（漏检反例：同时翻转了 ${uniqueFlips.length} 位，奇偶性未变）`;

  return {
    bits: bits.slice(),
    decimal,
    binary: bits.join(""),
    hex: "0x" + decimal.toString(16).toUpperCase().padStart(2, "0"),
    expectedParity,
    receivedBits,
    flippedCount: uniqueFlips.length,
    parityOk,
    message,
  };
}
