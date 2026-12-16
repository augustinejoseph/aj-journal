"use client";

import { useState } from "react";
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
  const entryPhotos = (entry: Entry) =>
    photos
      .filter((photo) => photo.entryId === entry.id)
      .sort((a, b) => a.sequence - b.sequence);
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
          photos={photos
            .filter((photo) => photo.entryId === selected.entryId)
            .sort((a, b) => a.sequence - b.sequence)}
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
