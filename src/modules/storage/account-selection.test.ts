import { describe, expect, it } from "vitest";
import { selectStorageAccount, type SelectableStorageAccount } from "@/modules/storage/account-selection";

function account(overrides: Partial<SelectableStorageAccount>): SelectableStorageAccount {
  return {
    id: "account",
    status: "active",
    priority: 1,
    capacityBytes: 1_000,
    usedBytes: 100,
    reservedHeadroomBytes: 200,
    ...overrides,
  };
}

describe("selectStorageAccount", () => {
  it("skips paused accounts and accounts at or above 85 percent", () => {
    const selected = selectStorageAccount([
      account({ id: "paused", status: "paused", usedBytes: 10 }),
      account({ id: "full", usedBytes: 850 }),
      account({ id: "open", usedBytes: 400, priority: 2 }),
    ]);

    expect(selected?.id).toBe("open");
  });

  it("skips an account that cannot keep the reserved headroom", () => {
    const selected = selectStorageAccount([
      account({ id: "tight", capacityBytes: 1_000, usedBytes: 850 - 1, reservedHeadroomBytes: 200 }),
      account({ id: "room", usedBytes: 500 }),
    ]);

    expect(selected?.id).toBe("room");
  });

  it("prefers known usage over an unknown quota, then the lower priority number", () => {
    const unknown = selectStorageAccount([
      account({ id: "unknown", capacityBytes: undefined, usedBytes: undefined }),
      account({ id: "known", usedBytes: 700 }),
    ]);
    expect(unknown?.id).toBe("known");

    const tie = selectStorageAccount([
      account({ id: "later", usedBytes: 100, priority: 3 }),
      account({ id: "sooner", usedBytes: 100, priority: 1 }),
    ]);
    expect(tie?.id).toBe("sooner");
  });
});
