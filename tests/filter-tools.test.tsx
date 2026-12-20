import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { TagFilter } from "@/components/tag-filter";
import { PhotoSelection } from "@/components/photo-selection";
import { movePhoto } from "@/lib/photo-order";
it("shows only filter/reset icons until the compact filter is opened", () => {
  const html = renderToStaticMarkup(
    createElement(TagFilter, {
      tags: ["Travel"],
      value: "",
      active: false,
      onChange() {},
      onReset() {},
    }),
  );
  expect(html).toContain('aria-label="Filter by tag"');
  expect(html).toContain('aria-expanded="false"');
  expect(html).not.toContain("<select");
  expect(html).not.toContain('aria-label="Find tag"');
  expect(html).toMatch(
    /<button[^>]*aria-label="Reset filters and search"[^>]*disabled=""/,
  );
});
it("enables reset when a tag, date or search is active", () => {
  const html = renderToStaticMarkup(
    createElement(TagFilter, {
      tags: ["Travel"],
      value: "Travel",
      active: true,
      onChange() {},
      onReset() {},
    }),
  );
  expect(html).not.toContain('disabled=""');
  expect(html).toContain('aria-pressed="true"');
});
it("adds touch drag handles without removing keyboard reorder buttons", () => {
  const html = renderToStaticMarkup(
    createElement(PhotoSelection, {
      files: [
        new File(["photo"], "one.jpg", { type: "image/jpeg" }),
        new File(["photo"], "two.jpg", { type: "image/jpeg" }),
      ],
      onRemove() {},
      onMove() {},
    }),
  );
  expect(html).toContain('aria-label="Drag photo 1 to reorder"');
  expect(html).toContain('aria-label="Move photo 2 earlier"');
  expect(movePhoto(["one", "two", "three"], 0, 2)).toEqual([
    "two",
    "three",
    "one",
  ]);
});
