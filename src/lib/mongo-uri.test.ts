import { describe, expect, it } from "vitest";
import { buildDirectMongoUri } from "./mongo-uri";

describe("buildDirectMongoUri", () => {
  it("expands an SRV URI without keeping the password readable in the host list", () => {
    const uri = buildDirectMongoUri({
      srvUri: "mongodb+srv://app-user:p%40ss@cluster.example.net/resume_repository",
      records: [
        { name: "shard-1.example.net", port: 27017, priority: 0, weight: 0 },
        { name: "shard-0.example.net", port: 27017, priority: 0, weight: 1 },
      ],
      txt: "authSource=admin&replicaSet=atlas-shard-0",
    });

    expect(uri.startsWith("mongodb://")).toBe(true);
    expect(uri).not.toContain("mongodb+srv");
    expect(uri).toContain("shard-0.example.net:27017");
    expect(uri).toContain("shard-1.example.net:27017");
    expect(uri).toContain("replicaSet=atlas-shard-0");
    expect(uri).toContain("tls=true");
    expect(uri).toContain("app-user:p%40ss@");
    expect(uri.indexOf("shard-0.example.net")).toBeLessThan(uri.indexOf("shard-1.example.net"));
  });

  it("keeps equal-priority hosts in a stable order", () => {
    const records = [
      { name: "shard-b.example.net", port: 27017, priority: 0, weight: 0 },
      { name: "shard-a.example.net", port: 27017, priority: 0, weight: 0 },
    ];
    const first = buildDirectMongoUri({ srvUri: "mongodb+srv://user:secret@cluster.example.net/", records });
    const reversed = buildDirectMongoUri({
      srvUri: "mongodb+srv://user:secret@cluster.example.net/",
      records: [...records].reverse(),
    });

    expect(first).toBe(reversed);
    expect(first.indexOf("shard-a.example.net")).toBeLessThan(first.indexOf("shard-b.example.net"));
  });
});
