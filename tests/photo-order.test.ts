import { expect, it } from "vitest";
import { orderedPhotos, movePhoto, photoOrderSchema } from "@/lib/photo-order";
import { prepareEntryFilters, filterEntries } from "@/lib/entry-filter";
import type { Entry } from "@/lib/schema";
it("uses explicit photo order and appends new photos without changing upload sequences", () => {
  const photos = [
    { id: "one", sequence: 0 },
    { id: "two", sequence: 1 },
    { id: "new", sequence: 2 },
  ];
  expect(
    orderedPhotos(photos, ["two", "missing", "one"]).map((photo) => photo.id),
  ).toEqual(["two", "one", "new"]);
  expect(photos[0].sequence).toBe(0);
  expect(orderedPhotos(photos).map((photo) => photo.id)).toEqual([
    "one",
    "two",
    "new",
  ]);
  expect(movePhoto(photos, 1, -1).map((photo) => photo.id)).toEqual([
    "two",
    "one",
    "new",
  ]);
  expect(movePhoto(photos, 0, -1)).toBe(photos);
});
it("rejects duplicate IDs and non-photo references before saving order", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  expect(photoOrderSchema.safeParse([id, id]).success).toBe(false);
  expect(photoOrderSchema.safeParse(["content://photo"]).success).toBe(false);
  expect(photoOrderSchema.parse([id])).toEqual([id]);
});
it("filters prepared entries by exact normalized tag, text, and date together", () => {
  const base = {
    id: "one",
    title: "A day",
    body: "Quiet",
    transcript: "",
    tags: [" Travel "],
    createdAt: new Date("2026-12-20T12:00:00Z"),
    deleted: false,
  } as Entry;
  const rows = prepareEntryFilters([
    base,
    { ...base, id: "two", tags: ["Travel plans"] },
    { ...base, id: "deleted", deleted: true },
  ]);
  expect(
    filterEntries(rows, "quiet", "2026-12-20", "travel").map(
      (entry) => entry.id,
    ),
  ).toEqual(["one"]);
  expect(filterEntries(rows, "work", "", "Travel")).toEqual([]);
  expect(filterEntries(rows, "", "", "").map((entry) => entry.id)).toEqual([
    "one",
    "two",
  ]);
});
