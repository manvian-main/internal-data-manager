import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

type OAuthStatePayload = {
  userId: string;
  nonce: string;
  exp: number;
};

export function createOAuthState(userId: string, secret: string, now = Date.now()): string {
  return signOAuthState(
    {
      userId,
      nonce: randomBytes(16).toString("base64url"),
      exp: now + 10 * 60 * 1000,
    },
    secret,
  );
}

export function signOAuthState(payload: OAuthStatePayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function readOAuthState(
  value: string | undefined,
  secret: string,
  now = Date.now(),
): { userId: string } | null {
  if (!value) {
    return null;
  }

  const [body, signature] = value.split(".");
  if (!body || !signature) {
    return null;
  }

  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    actualBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(actualBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<OAuthStatePayload>;
    if (!payload.userId || typeof payload.exp !== "number" || payload.exp <= now) {
      return null;
    }

    return { userId: payload.userId };
  } catch {
    return null;
  }
}
