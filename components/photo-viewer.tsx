"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Entry, Media } from "@/lib/schema";
import { ViewerToolbar } from "./viewer-toolbar";
import { PrivatePhoto } from "./private-photo";

export function PhotoViewer({
  photos,
  entries,
  samples,
  selectedId,
  onClose,
  onEdit,
}: {
  photos: Media[];
  entries: Entry[];
  samples?: (Media & { src: string })[];
  selectedId: string;
  onClose: () => void;
  onEdit?: (entry: Entry) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const [index, setIndex] = useState(() =>
    photos.findIndex((photo) => photo.id === selectedId),
  );
  const [caption, setCaption] = useState(true);
  const photo = photos[index];
  const entry = entries.find((item) => item.id === photo?.entryId);
  const sample = samples?.find((item) => item.id === photo?.id);
  function move(direction: number) {
    setIndex((current) =>
      Math.max(0, Math.min(photos.length - 1, current + direction)),
    );
    setCaption(true);
  }
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const current = dialog.current;
    current?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      current?.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  useEffect(() => {
    if (!photo) onClose();
  }, [photo, onClose]);
  return (
    <dialog
      ref={dialog}
      className="photo-viewer"
      aria-label="Full screen photos"
      onCancel={onClose}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <ViewerToolbar
        label={`${index + 1} / ${photos.length}`}
        onClose={onClose}
        onEdit={entry && onEdit ? () => onEdit(entry) : undefined}
      />
      {photo && (
        <div
          className="viewer-image"
          key={photo.id}
          onTouchStart={(event) => {
            const touch = event.touches[0];
            gesture.current = { x: touch.clientX, y: touch.clientY };
            swiped.current = false;
          }}
          onTouchEnd={(event) => {
            if (!gesture.current) return;
            const touch = event.changedTouches[0];
            const dx = touch.clientX - gesture.current.x;
            const dy = touch.clientY - gesture.current.y;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
              swiped.current = true;
              move(dx < 0 ? 1 : -1);
            }
            gesture.current = null;
          }}
        >
          {sample ? (
            <button
              aria-label="Toggle photo caption"
              onClick={() => {
                if (!swiped.current) setCaption(!caption);
                swiped.current = false;
              }}
            >
              <Image
                src={sample.src}
                alt={entry?.title || "Photo"}
                width={1920}
                height={1440}
                unoptimized
                draggable={false}
              />
            </button>
          ) : (
            <PrivatePhoto
              entryId={photo.entryId}
              mediaId={photo.id}
              alt={entry?.title || "Photo"}
              onClick={() => {
                if (!swiped.current) setCaption(!caption);
                swiped.current = false;
              }}
            />
          )}
        </div>
      )}
      <button
        className="viewer-previous"
        aria-label="Previous photo"
        disabled={index <= 0}
        onClick={() => move(-1)}
      >
        <ChevronLeft />
      </button>
      <button
        className="viewer-next"
        aria-label="Next photo"
        disabled={index >= photos.length - 1}
        onClick={() => move(1)}
      >
        <ChevronRight />
      </button>
      <div
        className={`viewer-caption${caption ? "" : " hidden"}`}
        aria-hidden={!caption}
      >
        <h2>{entry?.title || "Untitled moment"}</h2>
        {entry && (
          <time>
            {new Date(entry.createdAt).toLocaleDateString("en", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </time>
        )}
        {entry?.body && <p>{entry.body}</p>}
      </div>
    </dialog>
  );
}
