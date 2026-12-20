import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { prisma } from "./db";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function encryptionKey(): Buffer {
  const configured = process.env.MFA_ENCRYPTION_KEY?.trim() ?? "";
  if (!/^[a-fA-F0-9]{64}$/.test(configured)) {
    throw new Error("MFA_ENCRYPTION_KEY must be a 32-byte hexadecimal key.");
  }
  return Buffer.from(configured, "hex");
}

export function mfaEncryptionConfigured(): boolean {
  try {
    encryptionKey();
    return true;
  } catch {
    return false;
  }
}

export function generateTotpSecret(): string {
  const bytes = randomBytes(20);
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

function decodeBase32(secret: string): Buffer | null {
  const normalized = secret.toUpperCase().replace(/[\s=-]/g, "");
  if (!/^[A-Z2-7]+$/.test(normalized)) return null;
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const character of normalized) {
    const index = BASE32_ALPHABET.indexOf(character);
    if (index < 0) return null;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

export function encryptMfaSecret(secret: string): string {
  const key = encryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(".");
}

export function decryptMfaSecret(payload: string): string | null {
  try {
    const [version, ivValue, tagValue, encryptedValue] = payload.split(".");
    if (version !== "v1" || !ivValue || !tagValue || !encryptedValue) return null;
    const iv = Buffer.from(ivValue, "base64url");
    const tag = Buffer.from(tagValue, "base64url");
    const encrypted = Buffer.from(encryptedValue, "base64url");
    if (iv.length !== 12 || tag.length !== 16 || encrypted.length === 0) return null;
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function generateTotpCode(secret: string, timestamp = Date.now()): string {
  const key = decodeBase32(secret);
  if (!key) throw new Error("Invalid TOTP secret.");
  const counter = BigInt(Math.floor(timestamp / 30_000));
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(counter);
  const digest = createHmac("sha1", key).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

export function verifyTotpCode(secret: string, code: string, timestamp = Date.now()): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  try {
    const supplied = Buffer.from(code, "ascii");
    for (const offset of [-1, 0, 1]) {
      const expected = Buffer.from(generateTotpCode(secret, timestamp + offset * 30_000), "ascii");
      if (timingSafeEqual(supplied, expected)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function totpProvisioningUri(email: string, secret: string): string {
  const label = `SmartVote:${encodeURIComponent(email)}`;
  const query = new URLSearchParams({
    secret,
    issuer: "SmartVote",
    algorithm: "SHA1",
    digits: "6",
    period: "30",
  });
  return `otpauth://totp/${label}?${query.toString()}`;
}

export function generateRecoveryCodes(): string[] {
  return Array.from({ length: 10 }, () => {
    const value = randomBytes(10).toString("hex").toUpperCase();
    return value.match(/.{4}/g)!.join("-");
  });
}

export function hashRecoveryCode(code: string): string {
  const normalized = code.toUpperCase().replace(/[-\s]/g, "");
  return createHash("sha256").update(normalized).digest("hex");
}

export async function consumeTotpCodeForUser(
  userId: string,
  encryptedSecret: string | null,
  suppliedCode: string,
  requireEnabled = true,
): Promise<boolean> {
  const code = suppliedCode.trim();
  if (!/^\d{6}$/.test(code) || !encryptedSecret) return false;
  const secret = decryptMfaSecret(encryptedSecret);
  if (!secret) return false;

  const currentStep = Math.floor(Date.now() / 30_000);
  let matchedStep: number | null = null;
  for (const offset of [-1, 0, 1]) {
    const candidateStep = currentStep + offset;
    if (candidateStep < 0) continue;
    if (verifyTotpCode(secret, code, candidateStep * 30_000)) {
      matchedStep = candidateStep;
      break;
    }
  }
  if (matchedStep === null) return false;

  const consumed = await prisma.user.updateMany({
    where: {
      id: userId,
      mfaEnabled: requireEnabled,
      OR: [
        { mfaLastUsedStep: null },
        { mfaLastUsedStep: { lt: BigInt(matchedStep) } },
      ],
    },
    data: { mfaLastUsedStep: BigInt(matchedStep) },
  });
  return consumed.count === 1;
}

export async function verifyMfaCodeForUser(
  userId: string,
  encryptedSecret: string | null,
  suppliedCode: string,
): Promise<boolean> {
  const code = suppliedCode.trim();
  if (/^\d{6}$/.test(code) && encryptedSecret) {
    return consumeTotpCodeForUser(userId, encryptedSecret, code, true);
  }

  const normalized = code.toUpperCase().replace(/[-\s]/g, "");
  if (!/^[A-F0-9]{20}$/.test(normalized)) return false;
  const consumed = await prisma.mfaRecoveryCode.updateMany({
    where: {
      userId,
      codeHash: hashRecoveryCode(normalized),
      usedAt: null,
    },
    data: { usedAt: new Date() },
  });
  return consumed.count === 1;
}
