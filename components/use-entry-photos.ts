"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Entry, Media } from "@/lib/schema";

export function useEntryPhotos(
  entries: Entry[],
  samples?: (Media & { src: string })[],
) {
  const [photos, setPhotos] = useState<Media[]>(samples ?? []);
  const [loading, setLoading] = useState(!samples);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (samples) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      const loaded: Media[] = [];
      const saved = entries.filter((entry) => !entry.deleted);
      try {
        // Limit concurrent metadata requests; image blobs load only near the viewport.
        for (let i = 0; i < saved.length; i += 6) {
          const details = await Promise.all(
            saved
              .slice(i, i + 6)
              .map((entry) =>
                api<Entry & { media: Media[] }>(`entries/${entry.id}`),
              ),
          );
          if (cancelled) return;
          loaded.push(
            ...details.flatMap((entry) =>
              entry.media.filter(
                (photo) => photo.kind === "photo" && photo.uploaded,
              ),
            ),
          );
        }
        setPhotos(loaded);
      } catch (cause) {
        if (!cancelled) setError((cause as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [entries, attempt, samples]);
  return {
    photos: samples ?? photos,
    loading,
    error,
    retry: () => setAttempt((value) => value + 1),
  };
}
