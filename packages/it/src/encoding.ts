export interface Utf8Inspection {
  text: string;
  bytes: number[];
  hex: string[];
  bits: string[];
  byteCount: number;
  singleByteDecodeOk: boolean;
  singleByteError: string | null;
}

export interface BitmapInspection {
  width: number;
  height: number;
  bitDepth: 1 | 8 | 24;
  totalPixels: number;
  totalBits: number;
  totalBytes: number;
  sampleBytes: number[];
}

export function inspectUtf8(
  text: string,
  inspectByteIndex = 0,
): Utf8Inspection {
  if (!text.length || text.length > 32) {
    throw RangeError("文本长度须为 1–32 个字符");
  }
  const encoded = Array.from(new TextEncoder().encode(text));
  const idx = Math.max(0, Math.min(inspectByteIndex, encoded.length - 1));
  let singleByteDecodeOk = true;
  let singleByteError: string | null = null;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(
      new Uint8Array([encoded[idx]]),
    );
  } catch {
    singleByteDecodeOk = false;
    singleByteError = `字节 #${idx} (0x${encoded[idx].toString(16).toUpperCase().padStart(2, "0")}) 属于多字节序列，无法按单字节单独解码`;
  }
  return {
    text,
    bytes: encoded,
    hex: encoded.map((b) => b.toString(16).toUpperCase().padStart(2, "0")),
    bits: encoded.map((b) => b.toString(2).padStart(8, "0")),
    byteCount: encoded.length,
    singleByteDecodeOk,
    singleByteError,
  };
}

export function inspectBitmap(
  width: number,
  height: number,
  bitDepth: 1 | 8 | 24,
  pixels?: number[],
): BitmapInspection {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    width > 64 ||
    height < 1 ||
    height > 64
  ) {
    throw RangeError("位图宽高必须为 1–64 的整数");
  }
  if (bitDepth !== 1 && bitDepth !== 8 && bitDepth !== 24) {
    throw RangeError("位深仅支持 1、8 或 24 位");
  }
  const totalPixels = width * height;
  const totalBits = totalPixels * bitDepth;
  const totalBytes = Math.ceil(totalBits / 8);
  const sampleBytes: number[] = [];
  if (bitDepth === 1 && pixels?.length) {
    for (let i = 0; i < pixels.length; i += 8) {
      let byte = 0;
      for (let b = 0; b < 8 && i + b < pixels.length; b++) {
        byte = (byte << 1) | (pixels[i + b] ? 1 : 0);
      }
      if (pixels.length - i < 8) byte <<= 8 - (pixels.length - i);
      sampleBytes.push(byte);
    }
  } else {
    for (let i = 0; i < Math.min(totalBytes, 8); i++) {
      sampleBytes.push((i * 53 + bitDepth * 7) & 0xff);
    }
  }
  return {
    width,
    height,
    bitDepth,
    totalPixels,
    totalBits,
    totalBytes,
    sampleBytes,
  };
}
