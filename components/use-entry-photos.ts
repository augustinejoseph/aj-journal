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
      setError("");
      try {
        const loaded = await api<Media[]>("entries/photos");
        if (!cancelled) setPhotos(loaded);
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
  const liveEntries = new Set(
    entries.filter((entry) => !entry.deleted).map((entry) => entry.id),
  );
  return {
    photos: (samples ?? photos).filter((photo) =>
      liveEntries.has(photo.entryId),
    ),
    loading,
    error,
    retry: () => setAttempt((value) => value + 1),
  };
}

export type PhotoLibrary = ReturnType<typeof useEntryPhotos>;
