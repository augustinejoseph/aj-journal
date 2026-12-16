"use client";

import { useState } from "react";
import { Images } from "lucide-react";
import Image from "next/image";
import type { Entry, Media } from "@/lib/schema";
import { PhotoViewer } from "./photo-viewer";
import type { PhotoLibrary } from "./use-entry-photos";
import { PrivatePhoto } from "./private-photo";

export function PhotoGallery({
  entries,
  onOpen,
  samples,
  library,
}: {
  samples?: (Media & { src: string })[];
  entries: Entry[];
  library: PhotoLibrary;
  onOpen: (entry: Entry) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const { photos, loading, error, retry } = library;
  const entryIds = new Set(
    entries.filter((entry) => !entry.deleted).map((entry) => entry.id),
  );
  const livePhotos = photos.filter((photo) => entryIds.has(photo.entryId));
  function tile(photo: Media) {
    const entry = entries.find((entry) => entry.id === photo.entryId)!;
    return (
      <div className="photo-tile" key={photo.id}>
        {samples ? (
          <div className="private-photo">
            <button
              type="button"
              onClick={() => setSelected(photo.id)}
              aria-label={`Open ${entry.title || "photo"}`}
            >
              <Image
                src={samples.find((sample) => sample.id === photo.id)!.src}
                alt={entry.title}
                width={360}
                height={360}
                unoptimized
              />
            </button>
          </div>
        ) : (
          <PrivatePhoto
            entryId={photo.entryId}
            mediaId={photo.id}
            alt={entry.title || "photo"}
            onClick={() => setSelected(photo.id)}
          />
        )}
      </div>
    );
  }
  return (
    <section aria-label="Photo library">
      {selected && (
        <PhotoViewer
          photos={livePhotos}
          entries={entries}
          samples={samples}
          selectedId={selected}
          onClose={() => setSelected(null)}
          onEdit={(entry) => {
            setSelected(null);
            onOpen(entry);
          }}
        />
      )}
      {loading ? (
        <div
          className="photo-grid photo-thumbnails gallery-skeleton"
          role="status"
          aria-label="Loading photos"
          aria-busy="true"
        >
          {Array.from({ length: 18 }, (_, index) => (
            <div
              className="photo-tile photo-shimmer"
              aria-hidden="true"
              key={index}
            />
          ))}
        </div>
      ) : error ? (
        <div className="notice error" role="alert">
          {error}
          <button onClick={retry}>Retry</button>
        </div>
      ) : livePhotos.length ? (
        <div className="photo-grid photo-thumbnails">
          {livePhotos.map(tile)}
        </div>
      ) : (
        <div className="empty">
          <Images size={28} />
          <h3>No photos yet.</h3>
          <p>Use + to add photos.</p>
        </div>
      )}
    </section>
  );
}
