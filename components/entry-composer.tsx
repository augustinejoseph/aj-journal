"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { LockKeyhole, Plus, X } from "lucide-react";

export function EntryComposer({
  open,
  onOpen,
  onClose,
  locked = false,
  children,
  datePicker,
}: {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  locked?: boolean;
  children: ReactNode;
  datePicker?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  return (
    <>
      <button
        className="add-entry-fab"
        aria-label="Add entry"
        title="Add entry"
        onClick={onOpen}
      >
        <Plus size={26} strokeWidth={1.8} />
      </button>
      <dialog
        ref={dialog}
        className="entry-composer-dialog"
        aria-labelledby="new-entry-title"
        onCancel={(event) => {
          if (locked) event.preventDefault();
          else onClose();
        }}
        onClose={onClose}
      >
        <div className="composer-header">
          <div className="composer-heading">
            <h2 id="new-entry-title">New entry</h2>
            {datePicker}
          </div>
          <button
            className="composer-close"
            aria-label="Close new entry"
            disabled={locked}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <div className="composer-body">{children}</div>
      </dialog>
    </>
  );
}

export function ComposerActions({ children }: { children: ReactNode }) {
  return (
    <div className="composer-actions">
      <span className="composer-privacy">
        <LockKeyhole size={13} /> Just for you
      </span>
      <div className="composer-action-buttons">{children}</div>
    </div>
  );
}
