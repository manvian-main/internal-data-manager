import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "@/lib/encryption";

describe("refresh token encryption", () => {
  it("round-trips a token and rejects a tampered payload", () => {
    const key = randomBytes(32);
    const payload = encryptSecret("drive-refresh-token", key);

    expect(decryptSecret(payload, key)).toBe("drive-refresh-token");

    const [iv, tag, ciphertext] = payload.split(".");
    const tampered = `${iv}.${tag}.${ciphertext.slice(0, -1)}A`;
    expect(() => decryptSecret(tampered, key)).toThrow(/malformed|unable to authenticate|Unsupported state/i);
  });
});
