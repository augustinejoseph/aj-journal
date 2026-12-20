"use client";
import { orderedPhotos } from "@/lib/photo-order";

import { useMemo, useState } from "react";
import type { Entry, Media } from "@/lib/schema";
import { EntryCard } from "./entry-card";
import { EntryReader } from "./entry-reader";
import { PhotoViewer } from "./photo-viewer";
import type { PhotoLibrary } from "./use-entry-photos";

export function JournalFeed({
  entries,
  samples,
  library,
  onEdit,
}: {
  entries: Entry[];
  library: PhotoLibrary;
  samples?: (Media & { src: string })[];
  onEdit: (entry: Entry) => void;
}) {
  const { photos, loading, error, retry } = library;
  const [reading, setReading] = useState<Entry | null>(null);
  const [selected, setSelected] = useState<Media | null>(null);
  const photoGroups = useMemo(() => {
    const groups = new Map<string, Media[]>();
    for (const photo of photos) {
      const group = groups.get(photo.entryId) ?? [];
      group.push(photo);
      groups.set(photo.entryId, group);
    }
    for (const entry of entries)
      if (groups.has(entry.id))
        groups.set(
          entry.id,
          orderedPhotos(groups.get(entry.id)!, entry.photoOrder),
        );
    return groups;
  }, [photos, entries]);
  const entryPhotos = (entry: Entry) => photoGroups.get(entry.id) ?? [];
  return (
    <>
      {error && (
        <div className="notice error" role="alert">
          Couldn’t load photo previews. {error}
          <button onClick={retry}>Retry</button>
        </div>
      )}
      {entries.map((entry) => (
        <EntryCard
          key={entry.id}
          e={entry}
          photos={entryPhotos(entry)}
          samples={samples}
          disabled={loading && entry.kind === "photo"}
          onOpen={(item) => {
            const first = entryPhotos(item)[0];
            if (first) setSelected(first);
            else if (item.kind === "text") setReading(item);
            else onEdit(item);
          }}
        />
      ))}
      {reading && (
        <EntryReader
          entry={reading}
          onClose={() => setReading(null)}
          onEdit={(entry) => {
            setReading(null);
            onEdit(entry);
          }}
        />
      )}
      {selected && (
        <PhotoViewer
          photos={orderedPhotos(
            photos.filter((photo) => photo.entryId === selected.entryId),
            entries.find((entry) => entry.id === selected.entryId)?.photoOrder,
          )}
          entries={entries}
          samples={samples}
          selectedId={selected.id}
          onClose={() => setSelected(null)}
          onEdit={(entry) => {
            setSelected(null);
            onEdit(entry);
          }}
        />
      )}
    </>
  );
}
