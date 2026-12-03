type SrvRecord = {
  name: string;
  port: number;
  priority: number;
  weight: number;
};

export function buildDirectMongoUri(input: {
  srvUri: string;
  records: readonly SrvRecord[];
  txt?: string;
}): string {
  const parsed = new URL(input.srvUri);
  const hosts = [...input.records]
    .sort(
      (left, right) =>
        left.priority - right.priority ||
        right.weight - left.weight ||
        left.name.localeCompare(right.name),
    )
    .map((record) => `${record.name}:${record.port}`)
    .join(",");
  const userInfo = input.srvUri.match(/^mongodb\+srv:\/\/([^@/]+)@/i)?.[1];
  const auth = userInfo ? `${userInfo}@` : "";
  const params = new URLSearchParams(parsed.search);
  const txtParams = new URLSearchParams(input.txt ?? "");

  for (const [key, value] of txtParams) {
    if (!params.has(key)) {
      params.set(key, value);
    }
  }

  if (!params.has("tls") && !params.has("ssl")) {
    params.set("tls", "true");
  }

  const query = params.toString();
  return `mongodb://${auth}${hosts}${parsed.pathname}${query ? `?${query}` : ""}`;
}
