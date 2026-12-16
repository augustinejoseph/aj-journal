"use client";

import { useEffect, useId, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Grid2X2,
  Images,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { api } from "@/lib/api";
import { dateKey } from "@/lib/dates";
import type { Entry, Media } from "@/lib/schema";
import { PrivatePhoto } from "./private-photo";

export function PhotoGallery({
  entries,
  onOpen,
  samples,
  mode = "all",
  basePath = "/photos",
}: {
  mode?: "calendar" | "all";
  basePath?: string;
  samples?: (Media & { src: string })[];
  entries: Entry[];
  onOpen: (entry: Entry) => void;
}) {
  const viewId = useId();
  const [view, setView] = useState<"photos" | "stories">("photos");
  const [month, setMonth] = useState(() => new Date());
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
  const livePhotos = photos.filter((photo) =>
    entries.some((entry) => entry.id === photo.entryId && !entry.deleted),
  );
  function tile(photo: Media) {
    const entry = entries.find((entry) => entry.id === photo.entryId)!;
    return (
      <div className="photo-tile" key={photo.id}>
        {samples ? (
          <div className="private-photo">
            <a
              href={samples.find((sample) => sample.id === photo.id)!.src}
              target="_blank"
              rel="noreferrer"
            >
              <Image
                src={samples.find((sample) => sample.id === photo.id)!.src}
                alt={entry.title}
                width={360}
                height={360}
                unoptimized
              />
            </a>
          </div>
        ) : (
          <PrivatePhoto entryId={photo.entryId} mediaId={photo.id} />
        )}
        {mode === "calendar" && (
          <button
            className="photo-caption"
            onClick={() => onOpen(entry)}
            title="Open journal entry"
          >
            {entry.title || "Untitled moment"}
            <span>
              {new Date(entry.createdAt).toLocaleDateString("en", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </span>
          </button>
        )}
      </div>
    );
  }
  const offset =
    (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return (
    <section aria-label="Photo library">
      <div className="gallery-toolbar">
        <h2>
          Photos{" "}
          <span className="photo-count">
            {loading ? "" : livePhotos.length}
          </span>
        </h2>
        <div className="view-switch" role="group" aria-label="Photo view">
          <Link
            href={`${basePath}/calendar`}
            aria-current={mode === "calendar" ? "page" : undefined}
          >
            <CalendarDays size={17} /> Calendar
          </Link>
          <Link
            href={basePath}
            aria-current={mode === "all" ? "page" : undefined}
          >
            <Grid2X2 size={17} /> All photos
          </Link>
        </div>
      </div>
      {mode === "all" && (
        <fieldset className="gallery-display">
          <legend className="composer-field-label">Gallery display</legend>
          {(
            [
              ["photos", "Photos only"],
              ["stories", "With stories"],
            ] as const
          ).map(([value, label]) => (
            <label key={value}>
              <input
                type="radio"
                name={viewId}
                value={value}
                checked={view === value}
                onChange={() => setView(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}
      {loading ? (
        <p className="gallery-message" role="status">
          Loading your photos…
        </p>
      ) : error ? (
        <div className="notice error" role="alert">
          {error}
          <button onClick={() => setAttempt(attempt + 1)}>Retry</button>
        </div>
      ) : mode === "all" ? (
        livePhotos.length ? (
          view === "photos" ? (
            <div className="photo-grid photo-thumbnails">
              {livePhotos.map(tile)}
            </div>
          ) : (
            <div className="photo-stories">
              {entries
                .filter((entry) =>
                  livePhotos.some((photo) => photo.entryId === entry.id),
                )
                .map((entry) => (
                  <article className="photo-story" key={entry.id}>
                    <div className="photo-story-heading">
                      <h3>
                        <button onClick={() => onOpen(entry)}>
                          {entry.title || "Untitled moment"}
                        </button>
                      </h3>
                      <time dateTime={new Date(entry.createdAt).toISOString()}>
                        {new Date(entry.createdAt).toLocaleDateString("en", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </time>
                    </div>
                    {entry.body && (
                      <p className="photo-story-body">{entry.body}</p>
                    )}
                    <div className="photo-grid photo-thumbnails">
                      {livePhotos
                        .filter((photo) => photo.entryId === entry.id)
                        .map(tile)}
                    </div>
                  </article>
                ))}
            </div>
          )
        ) : (
          <div className="empty">
            <Images size={28} />
            <h3>No photos yet.</h3>
            <p>Use + to add photos.</p>
          </div>
        )
      ) : (
        <>
          <div className="gallery-month">
            <button
              aria-label="Previous photo month"
              onClick={() =>
                setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
              }
            >
              <ChevronLeft size={20} />
            </button>
            <h3>
              {month.toLocaleDateString("en", {
                month: "long",
                year: "numeric",
              })}
            </h3>
            <button
              aria-label="Next photo month"
              onClick={() =>
                setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
              }
            >
              <ChevronRight size={20} />
            </button>
          </div>
          <div className="photo-calendar-scroll">
            <div className="photo-calendar">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                <div className="photo-weekday" key={day}>
                  {day}
                </div>
              ))}
              {Array.from({ length: offset }, (_, i) => (
                <div className="photo-day blank" key={`blank-${i}`} />
              ))}
              {Array.from({ length: days }, (_, i) => {
                const day = dateKey(
                  new Date(month.getFullYear(), month.getMonth(), i + 1),
                );
                const dayPhotos = livePhotos.filter(
                  (photo) =>
                    dateKey(
                      new Date(
                        entries.find((entry) => entry.id === photo.entryId)!
                          .createdAt,
                      ),
                    ) === day,
                );
                return (
                  <section
                    className={`photo-day${day === dateKey(new Date()) ? " today" : ""}`}
                    aria-label={day}
                    key={day}
                  >
                    <time dateTime={day}>{i + 1}</time>
                    <div className="day-photos">{dayPhotos.map(tile)}</div>
                  </section>
                );
              })}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
