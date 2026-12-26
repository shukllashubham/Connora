import { describe, expect, test } from "vitest";
import { rupees } from "@connora/shared";
import { contains } from "../src/core.ts";
import { parseCsv, readAccounts } from "../src/csv.ts";
import { profileInput, rupeeInput, scheduleInput } from "../src/inputs.ts";

describe("inputs", () => {
  test("rupees are read exactly and shown the Indian way", () => {
    expect(rupeeInput("Fee").parse("1,50,000.29")).toBe(15_000_029);
    expect(rupees(1_50_000_00)).toBe("₹1,50,000");
    for (const bad of ["", "-5", "1e9", "12.345", "abc", "0"]) expect(rupeeInput("Fee").safeParse(bad).success).toBe(false);
  });
  test("links that could run script are refused", () => {
    const ok = { role: "Founder", headline: "x", goals: ["hire"] };
    expect(profileInput.safeParse({ ...ok, website: "javascript:alert(1)//https://a.b" }).success).toBe(false);
    expect(profileInput.parse({ ...ok, website: "" }).website).toBeNull();
    expect(profileInput.parse({ ...ok, website: "https://a.in" }).website).toBe("https://a.in");
  });
  test("meeting times are India time, and the contact must have agreed", () => {
    const v = { meetingAt: "2026-03-01T10:00", meetingUrl: "https://meet.example.com/a", consent: "yes" };
    expect(scheduleInput.parse(v).meetingAt.toISOString()).toBe("2026-03-01T04:30:00.000Z");
    expect(scheduleInput.safeParse({ ...v, consent: undefined }).success).toBe(false);
    expect(scheduleInput.safeParse({ ...v, meetingAt: "2026-99-01T10:00" }).success).toBe(false);
  });
  test("CSV handles quotes, commas and line breaks, and says which row is wrong", () => {
    expect(parseCsv('a,b\r\n"x, ""y""","1\n2"\r\n')).toEqual([["a", "b"], ['x, "y"', "1\n2"]]);
    expect(readAccounts("Company,Industry,Extra\nAcme,Healthcare,z")[0]).toMatchObject({ company: "Acme", industry: "Healthcare", size: "" });
    expect(() => readAccounts("Company,Industry\nAcme,Healthcare\nB,Nope")).toThrow("Row 3");
    expect(() => readAccounts("Name\nAcme")).toThrow("company");
  });
  test("search treats symbols as ordinary characters", () => {
    expect(contains("c++ (50%").test("Needs C++ (50% of the work)")).toBe(true);
    expect(contains(".*").test("anything")).toBe(false);
  });
});
