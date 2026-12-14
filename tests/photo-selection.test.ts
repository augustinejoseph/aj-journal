import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PhotoSelection } from "../components/photo-selection";
import { EntryTypePicker } from "../components/entry-type-picker";
import { Dropdown } from "../components/ui/dropdown";

it("identifies each selected photo and its remove action", () => {
  const files = [
    new File(["photo"], "walk.jpg"),
    new File(["photo"], "garden.jpg"),
  ];
  const html = renderToStaticMarkup(
    createElement(PhotoSelection, {
      files,
      onRemove: () => {},
      disabled: true,
    }),
  );
  expect(html).toContain('aria-label="Remove walk.jpg" disabled');
  expect(html).toContain('aria-label="Remove garden.jpg" disabled');
  expect(html.match(/class="selected-photo"/g)).toHaveLength(2);
});
it("renders dropdown choices with selected state and a named trigger", () => {
  const html = renderToStaticMarkup(
    createElement(Dropdown, {
      label: "Filter by tag",
      value: "walks",
      options: [
        { value: "", label: "All tags" },
        { value: "walks", label: "Walks" },
      ],
      onChange: () => {},
    }),
  );
  expect(html).toContain('aria-label="Filter by tag"');
  expect(html).toContain('aria-pressed="true"');
  expect(html).toContain("Walks");
  expect(html).not.toContain("<select");
});

it("shows all entry types and marks the selected photo mode", () => {
  const html = renderToStaticMarkup(
    createElement(EntryTypePicker, { value: "photo", onChange: () => {} }),
  );
  expect(html).toContain('aria-label="Entry type"');
  expect(html).toMatch(/aria-pressed="true"[^>]*>.*?Photos/);
  expect(html.match(/aria-pressed="false"/g)).toHaveLength(2);
});
