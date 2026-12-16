import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PhotoViewer } from "../components/photo-viewer";
import { RouteSlider } from "../components/route-slider";
import { JournalCalendar } from "../components/calendar";
import { EntryCard } from "../components/entry-card";
import type { Entry, Media } from "../lib/schema";

const photos = ["first", "last"].map((id) => ({ id, entryId: id }) as Media);

it.each([
  ["first", "Previous photo", "Next photo", "1 / 2"],
  ["last", "Next photo", "Previous photo", "2 / 2"],
])(
  "opens the selected photo and bounds navigation at %s",
  (selectedId, disabled, enabled, count) => {
    const html = renderToStaticMarkup(
      createElement(PhotoViewer, {
        photos,
        entries: [],
        selectedId,
        onClose: () => {},
        samples: photos.map((photo) => ({ ...photo, src: `/${photo.id}.jpg` })),
      }),
    );
    expect(html).toContain(`src="/${selectedId}.jpg"`);
    expect(html).toContain(count);
    expect(html).toMatch(
      new RegExp(`<button[^>]*aria-label="${disabled}"[^>]*disabled=""`),
    );
    expect(html).not.toMatch(
      new RegExp(`<button[^>]*aria-label="${enabled}"[^>]*disabled=""`),
    );
    expect(html).toContain('aria-label="Toggle photo caption"');
    expect(html).toContain('aria-label="Close viewer"');
  },
);

it("keeps the floating navigation on demo routes and marks its active side", () => {
  const html = renderToStaticMarkup(
    createElement(RouteSlider, { view: "photos", demo: true }),
  );
  expect(html).toContain('data-view="photos"');
  expect(html).toContain('href="/demo/journal"');
  expect(html).toMatch(
    /<a(?=[^>]*href="\/demo\/photos")(?=[^>]*aria-current="page")[^>]*>/,
  );
});

it("offers a sidebar date reset only when a date is selected", () => {
  const props = {
    month: new Date(2026, 11, 1),
    setMonth: () => {},
    setDate: () => {},
    entryDates: [],
    onNavigate: () => {},
  };
  const selected = renderToStaticMarkup(
    createElement(JournalCalendar, { ...props, date: "2026-12-17" }),
  );
  const cleared = renderToStaticMarkup(
    createElement(JournalCalendar, { ...props, date: "" }),
  );
  expect(selected).toContain("Reset date · 2026-12-17");
  expect(cleared).not.toContain("Reset date");
});

it("offers editing for the entry of the selected photo", () => {
  const html = renderToStaticMarkup(
    createElement(PhotoViewer, {
      photos,
      entries: [
        {
          id: "last",
          title: "A memory",
          body: "Its caption",
          createdAt: new Date(),
        } as Entry,
      ],
      selectedId: "last",
      onClose: () => {},
      onEdit: () => {},
      samples: photos.map((photo) => ({ ...photo, src: `/${photo.id}.jpg` })),
    }),
  );
  expect(html).toContain('class="viewer-edit"');
  expect(html).toContain("Edit</button>");
  expect(html).toContain("A memory");
  expect(html).toContain("Its caption");
});

it("limits a card to three stacked thumbnails while counting every photo", () => {
  const entry = {
    id: "entry",
    title: "A memory",
    body: "Caption",
    kind: "photo",
    writing: "complete",
  } as Entry;
  const samples = Array.from({ length: 5 }, (_, index) => ({
    ...photos[0],
    id: String(index),
    entryId: entry.id,
    src: `/photo-${index}.jpg`,
  }));
  const html = renderToStaticMarkup(
    createElement(EntryCard, {
      e: entry,
      photos: samples,
      samples,
      onOpen: () => {},
    }),
  );
  expect(html.match(/class="entry-stack-layer"/g)).toHaveLength(3);
  expect(html).toContain('aria-label="5 photos"');
  expect(html).toContain('class="entry-stack-count">5</span>');
  expect(html).toContain('src="/photo-0.jpg"');
  expect(html).not.toContain('src="/photo-3.jpg"');
});
