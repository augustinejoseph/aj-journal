"use client";

import type { ReactNode } from "react";
import { Pencil, X } from "lucide-react";

export function ViewerToolbar({
  label,
  onClose,
  onEdit,
}: {
  label: ReactNode;
  onClose: () => void;
  onEdit?: () => void;
}) {
  return (
    <div className="viewer-top">
      <span aria-live="polite">{label}</span>
      {onEdit && (
        <button className="viewer-edit" onClick={onEdit}>
          <Pencil size={17} /> Edit
        </button>
      )}
      <button autoFocus aria-label="Close viewer" onClick={onClose}>
        <X size={24} />
      </button>
    </div>
  );
}
