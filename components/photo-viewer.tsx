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
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    x: number;
    y: number;
    distance: number;
    scale: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [zoom, setZoom] = useState({ scale: 1, x: 0, y: 0 });
  const zoomRef = useRef(zoom);
  function updateZoom(next: typeof zoom) {
    zoomRef.current = next;
    setZoom(next);
  }
  function startGesture() {
    const points = [...pointers.current.values()];
    if (!points.length) {
      gesture.current = null;
      return;
    }
    const a = points[0],
      b = points[1] ?? a;
    gesture.current = {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      distance: Math.hypot(a.x - b.x, a.y - b.y),
      scale: zoomRef.current.scale,
      offsetX: zoomRef.current.x,
      offsetY: zoomRef.current.y,
    };
  }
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
    updateZoom({ scale: 1, x: 0, y: 0 });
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
          style={{ touchAction: "none", overflow: "hidden" }}
          onPointerDown={(event) => {
            if (!pointers.current.size) swiped.current = false;
            pointers.current.set(event.pointerId, {
              x: event.clientX,
              y: event.clientY,
            });
            if (pointers.current.size > 1 || zoomRef.current.scale > 1)
              event.currentTarget.setPointerCapture(event.pointerId);
            if (pointers.current.size > 1) swiped.current = true;
            startGesture();
          }}
          onPointerMove={(event) => {
            if (!pointers.current.has(event.pointerId) || !gesture.current)
              return;
            pointers.current.set(event.pointerId, {
              x: event.clientX,
              y: event.clientY,
            });
            const points = [...pointers.current.values()],
              a = points[0],
              b = points[1] ?? a;
            const start = gesture.current;
            const rect = event.currentTarget.getBoundingClientRect();
            const centerX = (a.x + b.x) / 2,
              centerY = (a.y + b.y) / 2;
            const scale = Math.max(
              1,
              Math.min(
                5,
                points.length > 1 && start.distance
                  ? (start.scale * Math.hypot(a.x - b.x, a.y - b.y)) /
                      start.distance
                  : start.scale,
              ),
            );
            if (points.length > 1 || scale > 1) {
              swiped.current = true;
              const x =
                centerX -
                rect.left -
                rect.width / 2 -
                ((start.x - rect.left - rect.width / 2 - start.offsetX) *
                  scale) /
                  start.scale;
              const y =
                centerY -
                rect.top -
                rect.height / 2 -
                ((start.y - rect.top - rect.height / 2 - start.offsetY) *
                  scale) /
                  start.scale;
              const limitX = (rect.width * (scale - 1)) / 2,
                limitY = (rect.height * (scale - 1)) / 2;
              updateZoom({
                scale,
                x: Math.max(-limitX, Math.min(limitX, x)),
                y: Math.max(-limitY, Math.min(limitY, y)),
              });
            }
          }}
          onPointerUp={(event) => {
            const start = gesture.current;
            if (
              start &&
              pointers.current.size === 1 &&
              zoomRef.current.scale === 1 &&
              !swiped.current
            ) {
              const dx = event.clientX - start.x,
                dy = event.clientY - start.y;
              if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
                swiped.current = true;
                move(dx < 0 ? 1 : -1);
              }
            }
            pointers.current.delete(event.pointerId);
            startGesture();
          }}
          onPointerCancel={() => {
            pointers.current.clear();
            gesture.current = null;
            swiped.current = true;
          }}
          onDoubleClick={() => {
            updateZoom(
              zoomRef.current.scale > 1
                ? { scale: 1, x: 0, y: 0 }
                : { scale: 2.5, x: 0, y: 0 },
            );
          }}
          onClick={() => {
            if (!swiped.current) setCaption(!caption);
            swiped.current = false;
          }}
        >
          <div
            className="viewer-zoom-content"
            style={{
              transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})`,
            }}
          >
            {sample ? (
              <button aria-label="Toggle photo caption">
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
                onClick={() => {}}
              />
            )}
          </div>
        </div>
      )}
      {zoom.scale > 1 && (
        <button
          type="button"
          className="viewer-reset-zoom"
          onClick={() => updateZoom({ scale: 1, x: 0, y: 0 })}
        >
          Reset zoom
        </button>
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
