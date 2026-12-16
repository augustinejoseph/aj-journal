import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { EntryReader } from "../components/entry-reader";
import { PhotoViewer } from "../components/photo-viewer";
import { HeaderSearch } from "../components/header-search";
import { PrivatePhoto } from "../components/private-photo";
import type { Entry, Media } from "../lib/schema";

const entry = {
  id: "entry",
  title: "A quiet day",
  body: "A first thought.\n\nAnother paragraph.",
  createdAt: new Date("2026-12-17T09:00:00Z"),
} as Entry;

it("reads the full entry with the same edit and close controls as photos", () => {
  const onClose = () => {};
  const onEdit = () => {};
  const reader = renderToStaticMarkup(
    createElement(EntryReader, { entry, onClose, onEdit }),
  );
  const photos = renderToStaticMarkup(
    createElement(PhotoViewer, {
      entries: [entry],
      photos: [{ id: "photo", entryId: entry.id } as Media],
      selectedId: "photo",
      onClose,
      onEdit,
    }),
  );
  expect(reader).toContain('class="photo-viewer entry-reader"');
  expect(reader).toContain("A quiet day");
  expect(reader).toContain("A first thought.\n\nAnother paragraph.");
  const controls = (html: string) =>
    html.match(/<button class="viewer-edit"[\s\S]*?<\/div>/)?.[0];
  expect(controls(reader)).toBeTruthy();
  expect(controls(reader)).toBe(controls(photos));
  expect(reader).not.toContain("<textarea");
});

it("falls back to the transcript when an entry has no written body", () => {
  const html = renderToStaticMarkup(
    createElement(EntryReader, {
      entry: {
        ...entry,
        title: "",
        body: "",
        transcript: "The original words.",
      },
      onClose: () => {},
      onEdit: () => {},
    }),
  );
  expect(html).toContain("Untitled entry");
  expect(html).toContain("The original words.");
});

it("keeps a collapsed search field mounted and inert for smooth expansion", () => {
  const html = renderToStaticMarkup(
    createElement(HeaderSearch, { query: "", onChange: () => {} }),
  );
  expect(html).toContain('data-open="false"');
  expect(html).toContain('aria-expanded="false"');
  expect(html).toContain('class="header-search-field" inert=""');
  expect(html).toContain('type="search"');
  expect(html).not.toContain("header-search-popover");
});

it("keeps photo loading accessible while the shimmer covers unloaded images", () => {
  const html = renderToStaticMarkup(
    createElement(PrivatePhoto, { entryId: "entry", mediaId: "photo" }),
  );
  expect(html).toContain('data-loading="true"');
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain('class="composer-field-label">Loading photo…');
});
