import { describe, expect, it } from "vitest";
import { createOAuthState, readOAuthState, signOAuthState } from "@/modules/storage/oauth-state";

describe("oauth state", () => {
  it("verifies a signed state and rejects expiry, tampering, and the wrong secret", () => {
    const now = 1_700_000_000_000;
    const state = createOAuthState("user-1", "secret", now);

    expect(readOAuthState(state, "secret", now + 1_000)).toEqual({ userId: "user-1" });
    expect(readOAuthState(state, "secret", now + 11 * 60 * 1000)).toBeNull();
    expect(readOAuthState(`${state}x`, "secret", now + 1_000)).toBeNull();
    expect(readOAuthState(state, "other-secret", now + 1_000)).toBeNull();
  });

  it("rejects a payload whose signature does not match its body", () => {
    const state = signOAuthState({ userId: "user-1", nonce: "abc", exp: Date.now() + 60_000 }, "secret");
    const [body, signature] = state.split(".");
    const swapped = signOAuthState({ userId: "user-2", nonce: "abc", exp: Date.now() + 60_000 }, "secret");
    const [otherBody] = swapped.split(".");

    expect(readOAuthState(`${otherBody}.${signature}`, "secret")).toBeNull();
    expect(body).not.toBe(otherBody);
  });
});
