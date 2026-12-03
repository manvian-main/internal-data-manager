import { describe, expect, it } from "vitest";
import { candidateListFilter, parseCandidateListQuery } from "@/modules/candidates/candidate-query";

describe("parseCandidateListQuery", () => {
  it("ignores sort fields and statuses that are not on the whitelist", () => {
    const query = parseCandidateListQuery({
      sortBy: "emails",
      sortOrder: "sideways",
      status: "hired",
      source: "random",
      skillMode: "all",
      page: "2",
    });

    expect(query.sortBy).toBe("createdAt");
    expect(query.sortOrder).toBe("desc");
    expect(query.status).toBeUndefined();
    expect(query.source).toBeUndefined();
    expect(query.skillMode).toBe("all");
    expect(query.page).toBe(2);
  });

  it("escapes search text so it cannot become a Mongo operator", () => {
    const { filter } = candidateListFilter(parseCandidateListQuery({ q: "a+b (test)" }));
    const clause = (filter as { $and: Array<{ $or: Array<{ fullName: { $regex: string } }> }> }).$and[0];
    expect(clause.$or[0].fullName.$regex).toBe("a\\+b \\(test\\)");
  });

  it("requires every skill when skill mode is all", () => {
    const { filter, sort } = candidateListFilter(
      parseCandidateListQuery({ skills: "React, Node.js", skillMode: "all", sortBy: "experience", sortOrder: "asc" }),
    );
    const clause = (filter as { $and: Array<{ $and?: unknown[]; $or?: unknown[] }> }).$and[0];
    expect(clause.$and).toHaveLength(2);
    expect(clause.$or).toBeUndefined();
    expect(sort).toEqual({ "professional.totalExperienceYears": 1 });
  });

  it("matches any skill when skill mode is any", () => {
    const { filter } = candidateListFilter(parseCandidateListQuery({ skills: "React,Node.js" }));
    const clause = (filter as { $and: Array<{ $or?: unknown[] }> }).$and[0];
    expect(clause.$or).toHaveLength(2);
  });
});
