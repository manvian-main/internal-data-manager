import { describe, expect, it } from "vitest";
import { parseResume } from "@/modules/parsing/parse-resume";

const sample = `
Resume
Ada Lovelace
ada@example.com
Ada.Lovelace@example.com
Phone: +91 98765 43210
Location: Bengaluru
Pincode: 560001
Software Engineer at Analytical Engines
Skills: JavaScript, ReactJS, Node.js, C and C++
Education
B.Tech Computer Science 2018
5 years of experience
`;

describe("parseResume", () => {
  it("extracts contact details, skills, and education without treating C as every letter", () => {
    const parsed = parseResume(sample);

    expect(parsed.extractionStatus).toBe("success");
    expect(parsed.extractionResult.fullName.value).toBe("Ada Lovelace");
    expect(parsed.extractionResult.email.value).toBe("ada@example.com");
    expect(parsed.extractionResult.phones[0]).toMatchObject({
      countryCode: "+91",
      nationalNumber: "9876543210",
      e164: "+919876543210",
    });
    expect(parsed.extractionResult.currentLocation.value).toBe("Bengaluru");
    expect(parsed.extractionResult.pincode.value).toBe("560001");
    expect(parsed.extractionResult.currentDesignation.value).toBe("Software Engineer");
    expect(parsed.extractionResult.currentCompany.value).toBe("Analytical Engines");
    expect(parsed.extractionResult.skills).toEqual(["JavaScript", "React", "Node.js", "C", "C++"]);
    expect(parsed.extractionResult.education[0]).toMatchObject({
      qualification: "B.Tech",
      year: "2018",
    });
    expect(parsed.extractionResult.experienceYears.value).toBe(5);
  });

  it("prefers the person above the email over a heading or job title", () => {
    const parsed = parseResume(`
Professional Summary
Software Engineer
Priya Sharma | Bengaluru
priya.sharma@gmail.com
This resume includes enough surrounding text to be parsed.
`);

    expect(parsed.extractionResult.fullName.value).toBe("Priya Sharma");
  });

  it("uses a two-part email address when the resume text has no name line", () => {
    const parsed = parseResume(`
Location: Bengaluru
priya.sharma@gmail.com
This resume includes enough surrounding text to be parsed.
`);

    expect(parsed.extractionResult.fullName.value).toBe("Priya Sharma");
  });

  it("does not treat a bare 6-digit number as a pincode", () => {
    const parsed = parseResume("Candidate ID 560001 appears in the body of this resume text.");

    expect(parsed.extractionResult.pincode.value).toBeNull();
  });

  it("keeps a text-less file ready for manual entry", () => {
    const parsed = parseResume("   ");

    expect(parsed.extractionStatus).toBe("no_text");
    expect(parsed.extractionResult.email.reviewStatus).toBe("not_provided");
    expect(parsed.extractionResult.phones).toEqual([]);
  });
});
