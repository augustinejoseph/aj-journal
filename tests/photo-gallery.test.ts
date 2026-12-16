import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { JournalDemo } from "../components/journal-demo";
import { PhotoGallery } from "../components/photo-gallery";

it("offers two named photo views and starts in the ungrouped grid", () => {
  const html = renderToStaticMarkup(
    createElement(PhotoGallery, { entries: [], onOpen: () => {} }),
  );
  expect(html).toContain('href="/photos/calendar"');
  expect(html).toMatch(
    /<a(?=[^>]*href="\/photos")(?=[^>]*aria-current="page")[^>]*>.*?All photos/,
  );
  expect(html).toContain('role="status"');
  expect(html).toContain('type="radio"');
  expect(html).toMatch(
    /<input(?=[^>]*value="photos")(?=[^>]*checked="")[^>]*>/,
  );
  expect(html).toContain("With stories");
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

it("links the demo calendar and journal without leaving sample routes", () => {
  const html = renderToStaticMarkup(
    createElement(JournalDemo, { mode: "calendar" }),
  );
  expect(html).toContain('href="/demo/journal"');
  expect(html).toContain('href="/demo/photos"');
  expect(html).toMatch(
    /<a(?=[^>]*href="\/demo\/photos\/calendar")(?=[^>]*aria-current="page")[^>]*>/,
  );
  expect(html).toContain('class="photo-calendar"');
});
