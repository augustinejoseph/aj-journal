"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Plus, X } from "lucide-react";

export function EntryComposer({
  open,
  onOpen,
  onClose,
  locked = false,
  children,
}: {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  locked?: boolean;
  children: ReactNode;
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
        <div className="modal-top">
          <h2 id="new-entry-title">New entry</h2>
          <button
            className="sidebar-toggle"
            aria-label="Close new entry"
            disabled={locked}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </dialog>
    </>
  );
}
