"use client";
import { useEffect, useMemo, useState } from "react";
import { orderedPhotos } from "@/lib/photo-order";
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
  const ordered = useMemo(() => {
    const groups = new Map<string, Media[]>();
    for (const photo of samples ?? photos) {
      const group = groups.get(photo.entryId) ?? [];
      group.push(photo);
      groups.set(photo.entryId, group);
    }
    return entries
      .filter((entry) => !entry.deleted)
      .flatMap((entry) =>
        orderedPhotos(groups.get(entry.id) ?? [], entry.photoOrder),
      );
  }, [entries, photos, samples]);
  return {
    photos: ordered,
    loading,
    error,
    retry: () => setAttempt((value) => value + 1),
  };
}

export type PhotoLibrary = ReturnType<typeof useEntryPhotos>;
