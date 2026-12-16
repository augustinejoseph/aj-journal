import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { PrivatePhoto } from "./private-photo";
import type { Entry, Media } from "@/lib/schema";
export function EntryCard({
  e,
  onOpen,
  photos = [],
  samples,
  disabled = false,
}: {
  e: Entry;
  onOpen: (entry: Entry) => void;
  photos?: Media[];
  disabled?: boolean;
  samples?: (Media & { src: string })[];
}) {
  return (
    <button
      className="entry-card"
      disabled={disabled}
      onClick={() => onOpen(e)}
    >
      <div className="entry-copy">
        <div className="entry-meta">
          {e.writing === "complete"
            ? e.kind === "photo"
              ? "Photos"
              : e.kind === "text"
                ? "Text"
                : "Audio"
            : e.writing === "failed" || e.transcription === "failed"
              ? "Needs a retry"
              : "Processing"}
        </div>
        <h3>{e.title || "Untitled entry"}</h3>
        <p>
          {e.body ||
            e.transcript ||
            (e.kind === "photo" ? "Photos" : "Audio processing pending.")}
        </p>
      </div>
      {photos.length > 0 ? (
        <span
          className="entry-photo-stack"
          aria-label={`${photos.length} photos`}
        >
          {photos
            .slice(0, 3)
            .reverse()
            .map((photo) => {
              const sample = samples?.find((item) => item.id === photo.id);
              return (
                <span className="entry-stack-layer" key={photo.id}>
                  {sample ? (
                    <Image
                      src={sample.src}
                      alt=""
                      width={88}
                      height={88}
                      unoptimized
                    />
                  ) : (
                    <PrivatePhoto
                      entryId={photo.entryId}
                      mediaId={photo.id}
                      alt=""
                      passive
                    />
                  )}
                </span>
              );
            })}
          {photos.length > 1 && (
            <span className="entry-stack-count">{photos.length}</span>
          )}
        </span>
      ) : (
        <ArrowUpRight size={20} />
      )}
    </button>
  );
}
