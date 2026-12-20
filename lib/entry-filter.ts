import type { Entry } from "./schema";
import { dateKey } from "./dates";
import { tagKey } from "./tags";
export function prepareEntryFilters(entries: Entry[]) {
  return entries.map((entry) => ({
    entry,
    day: dateKey(new Date(entry.createdAt)),
    tags: new Set(entry.tags.map(tagKey)),
    text: `${entry.title} ${entry.body} ${entry.transcript} ${entry.tags.join(" ")}`.toLowerCase(),
  }));
}
export function filterEntries(
  rows: ReturnType<typeof prepareEntryFilters>,
  query: string,
  date: string,
  tag: string,
) {
  const text = query.toLowerCase(),
    key = tagKey(tag);
  return rows
    .filter(
      (row) =>
        !row.entry.deleted &&
        (!date || row.day === date) &&
        (!key || row.tags.has(key)) &&
        row.text.includes(text),
    )
    .map((row) => row.entry);
}
