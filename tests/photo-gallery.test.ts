import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { JournalDemo } from "../components/journal-demo";
import { PhotoGallery } from "../components/photo-gallery";

it("shows only the photo grid without a calendar view", () => {
  const html = renderToStaticMarkup(
    createElement(PhotoGallery, {
      entries: [],
      onOpen: () => {},
      library: { photos: [], loading: true, error: "", retry: () => {} },
    }),
  );
  expect(html).not.toContain("/photos/calendar");
  expect(html).not.toContain('aria-label="Photo view"');
  expect(html).toContain('role="status"');
  expect(html).not.toContain('class="gallery-toolbar"');
  expect(html).not.toContain('class="photo-count"');
  expect(html).not.toContain('class="gallery-toggle"');
  expect(html).toContain('aria-label="Loading photos"');
  expect(html.match(/class="photo-tile photo-shimmer"/g)).toHaveLength(18);
  expect(html).not.toContain('type="radio"');
  expect(html).not.toContain("<img");
});

it("renders local sample photos and entry titles without loading private media", () => {
  const html = renderToStaticMarkup(createElement(JournalDemo));
  expect(html).toContain("LOCAL DEMO");
  expect(html).not.toContain("MY SPACE");
  expect(html).not.toContain("Life in pictures.");
  expect(html).not.toContain("A FEW SAMPLE MEMORIES");
  expect(html).toContain('id="new-entry-title">New entry</h2>');
  expect(html).toContain('aria-label="Add entry"');
  expect(html).toContain('<dialog class="entry-composer-dialog"');
  expect(html).toContain("A slow morning");
  expect(html).toContain("Along the forest trail");
  expect(html.match(/<img /g)).toHaveLength(6);
  for (const image of ["forest", "hills", "sunrise"]) {
    expect(html).toContain(`src="/demo/${image}.jpg"`);
  }
  expect(html).not.toContain("/_next/image");
  expect(html).not.toContain("Loading your photos");
  expect(html).toContain('class="photo-grid photo-thumbnails"');
  expect(html).not.toContain('class="photo-caption"');
  expect(html).not.toContain('class="photo-story"');
});

it("keeps navigation outside the header, icon search in the header, and journal cards uncluttered", () => {
  const html = renderToStaticMarkup(
    createElement(JournalDemo, { view: "journal" }),
  );
  const header = html.match(/<header>([\s\S]*?)<\/header>/)?.[1] ?? "";
  expect(header).not.toContain('aria-label="Journal and photos"');
  expect(html).toContain('aria-label="Journal and photos"');
  expect(header).toContain('aria-label="Search entries"');
  expect(header).toContain('class="header-title">Journal</span>');
  expect(html.match(/class="route-slider"/g)).toHaveLength(1);
  expect(html).not.toContain("Your days");
  expect(html).not.toContain('class="entry-date"');
  expect(html).not.toContain('class="entry-tags"');
  expect(html).not.toContain('class="filters"');
  expect(html.match(/class="entry-card"/g)).toHaveLength(6);
});

it("shows fixed photo stacks on journal cards without nesting interactive controls", () => {
  const html = renderToStaticMarkup(
    createElement(JournalDemo, { view: "journal" }),
  );
  expect(html.match(/class="entry-photo-stack"/g)).toHaveLength(6);
  expect(html.match(/class="entry-stack-layer"/g)).toHaveLength(6);
  const card =
    html.match(/<button class="entry-card"[^>]*>([\s\S]*?)<\/button>/)?.[1] ??
    "";
  expect(card).toContain('class="entry-photo-stack"');
  expect(card).not.toContain("<button");
});
