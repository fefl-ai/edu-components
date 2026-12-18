export interface SecurityResult {
  plaintext: string;
  caesarShift: number;
  caesarCipher: string;
  digestHex: string;
  tampered: boolean;
  tamperedText: string;
  tamperedDigestHex: string;
  signatureValid: boolean;
  publicEncrypted: string;
  publicKeyCanDecrypt: boolean;
  privateKeyDecrypts: string;
  strengthBits: number;
  strengthLabel: string;
}

export function fnv1aHex(text: string): string {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).toUpperCase().padStart(8, "0");
}

export function caesarCipher(text: string, shift: number): string {
  const s = ((shift % 26) + 26) % 26;
  return [...text]
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) {
        return String.fromCharCode(((code - 65 + s) % 26) + 65);
      }
      if (code >= 97 && code <= 122) {
        return String.fromCharCode(((code - 97 + s) % 26) + 97);
      }
      return ch;
    })
    .join("");
}

export function evaluatePasswordStrength(pwd: string): {
  bits: number;
  label: string;
} {
  let charset = 0;
  if (/[a-z]/.test(pwd)) charset += 26;
  if (/[A-Z]/.test(pwd)) charset += 26;
  if (/[0-9]/.test(pwd)) charset += 10;
  if (/[^a-zA-Z0-9]/.test(pwd)) charset += 32;
  if (!charset || !pwd.length) return { bits: 0, label: "极弱" };
  const bits = Math.round(pwd.length * Math.log2(charset));
  const label = bits < 28 ? "弱" : bits < 50 ? "中" : "强";
  return { bits, label };
}

export function inspectSecurity(
  plaintext: string,
  caesarShift: number,
  tampered: boolean,
  password = "Abc@2026",
): SecurityResult {
  if (!plaintext.length || plaintext.length > 64) {
    throw RangeError("明文长度须为 1–64 个字符");
  }
  const digestHex = fnv1aHex(plaintext);
  const tamperedText = tampered ? plaintext + "!" : plaintext;
  const tamperedDigestHex = fnv1aHex(tamperedText);
  const signatureValid = digestHex === tamperedDigestHex;
  const publicEncrypted = `PUB_ENC(${caesarCipher(plaintext, 7)})`;
  const strength = evaluatePasswordStrength(password);

  return {
    plaintext,
    caesarShift,
    caesarCipher: caesarCipher(plaintext, caesarShift),
    digestHex,
    tampered,
    tamperedText,
    tamperedDigestHex,
    signatureValid,
    publicEncrypted,
    publicKeyCanDecrypt: false,
    privateKeyDecrypts: plaintext,
    strengthBits: strength.bits,
    strengthLabel: strength.label,
  };
}
