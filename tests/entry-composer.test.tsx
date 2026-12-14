import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { EntryComposer } from "../components/entry-composer";

it("keeps the composer in a labeled native dialog and prevents closing during recording", () => {
  const html = renderToStaticMarkup(
    <EntryComposer open={false} onOpen={() => {}} onClose={() => {}} locked>
      Entry fields
    </EntryComposer>,
  );
  expect(html).toContain('aria-label="Add entry"');
  expect(html).toContain('aria-labelledby="new-entry-title"');
  expect(html).toContain('id="new-entry-title"');
  expect(html).toContain('aria-label="Close new entry" disabled=""');
  expect(html).not.toContain("<dialog open");
  expect(html).toContain("Entry fields");
});
