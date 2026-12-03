export const QUOTA_STOP_RATIO = 0.85;

export type StorageAccountStatus = "active" | "paused" | "reauth_required" | "disabled";

export type SelectableStorageAccount = {
  id: string;
  status: StorageAccountStatus;
  priority: number;
  capacityBytes?: number;
  usedBytes?: number;
  reservedHeadroomBytes?: number;
};

export function isAccountSelectable(account: SelectableStorageAccount): boolean {
  if (account.status !== "active") {
    return false;
  }

  const capacity = account.capacityBytes;
  const used = account.usedBytes;
  if (capacity == null || used == null || capacity <= 0) {
    return true;
  }

  if (used / capacity >= QUOTA_STOP_RATIO) {
    return false;
  }

  const headroom = account.reservedHeadroomBytes ?? 0;
  return capacity - used >= headroom;
}

export function selectStorageAccount<T extends SelectableStorageAccount>(accounts: readonly T[]): T | null {
  const eligible = accounts.filter(isAccountSelectable);
  if (eligible.length === 0) {
    return null;
  }

  return [...eligible].sort((left, right) => {
    const leftUsed = left.usedBytes ?? Number.MAX_SAFE_INTEGER;
    const rightUsed = right.usedBytes ?? Number.MAX_SAFE_INTEGER;
    if (leftUsed !== rightUsed) {
      return leftUsed - rightUsed;
    }

    return left.priority - right.priority;
  })[0];
}
