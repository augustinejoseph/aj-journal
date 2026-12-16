"use client";

import { useEffect, useRef } from "react";
import type { Entry } from "@/lib/schema";
import { ViewerToolbar } from "./viewer-toolbar";

export function EntryReader({
  entry,
  onClose,
  onEdit,
}: {
  entry: Entry;
  onClose: () => void;
  onEdit: (entry: Entry) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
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
  return (
    <dialog
      ref={dialog}
      className="photo-viewer entry-reader"
      aria-label={entry.title || "Journal entry"}
      onCancel={onClose}
    >
      <ViewerToolbar
        label="Journal"
        onClose={onClose}
        onEdit={() => onEdit(entry)}
      />
      <article className="reader-content">
        <time dateTime={new Date(entry.createdAt).toISOString()}>
          {new Date(entry.createdAt).toLocaleDateString("en", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </time>
        <h1>{entry.title || "Untitled entry"}</h1>
        <p>
          {entry.body || entry.transcript || "This entry is still processing."}
        </p>
      </article>
    </dialog>
  );
}
