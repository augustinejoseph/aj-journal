import { expect, it } from "vitest";
import { tagScore, tagSuggestions, uniqueTags } from "@/lib/tags";
import { entryTags, tagName } from "@/lib/tag-catalog";
it("matches prefixes, misspellings and initials while rejecting unrelated and short fuzzy queries", () => {
  for (const query of ["trav", "trvel", "trvl", "traveel"])
    expect(tagScore("Travel", query)).toBeGreaterThan(0);
  expect(tagScore("Travel", "work")).toBe(0);
  expect(tagScore("Travel", "tv")).toBe(0);
});
it("ranks only existing tags using title/body and excludes selected tags regardless of case", () => {
  expect(
    tagSuggestions(
      ["Work", "Travel", "Family", "Reading"],
      [" family "],
      "",
      "Travel to see family",
    ),
  ).toEqual(["Travel", "Reading", "Work"]);
  expect(
    tagSuggestions(["Work", "Travel", "Family"], [], "trvel", "Work"),
  ).toEqual(["Travel"]);
  expect(tagSuggestions([], [], "", "Invent a new tag from this text")).toEqual(
    [],
  );
});
it("deduplicates whitespace and case, keeps multiword and Malayalam tags", () => {
  expect(
    uniqueTags([" Quiet   moments ", "quiet moments", "", "യാത്ര", "യാത്ര"]),
  ).toEqual(["Quiet moments", "യാത്ര"]);
  expect(entryTags.parse(["Travel", " travel "])).toEqual(["Travel"]);
});
it("validates names and the entry tag limit", () => {
  expect(tagName.safeParse("   ").success).toBe(false);
  expect(tagName.safeParse("x".repeat(61)).success).toBe(false);
  expect(
    entryTags.safeParse(Array.from({ length: 31 }, (_, i) => `${i}`)).success,
  ).toBe(false);
});
