"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { usePhotoDrag } from "./use-photo-drag";
import { GripVertical, ImageOff, X } from "lucide-react";

function Preview({ file }: { file: File }) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const frame = requestAnimationFrame(() => setSrc(url));
    return () => {
      cancelAnimationFrame(frame);
      URL.revokeObjectURL(url);
    };
  }, [file]);
  return src && !failed ? (
    <Image
      src={src}
      alt={file.name}
      width={160}
      height={160}
      unoptimized
      onError={() => setFailed(true)}
    />
  ) : (
    <span className="preview-placeholder">
      <ImageOff size={22} />
      <span>{file.name}</span>
    </span>
  );
}

export function PhotoSelection({
  files,
  onRemove,
  disabled = false,
  onMove,
}: {
  files: File[];
  onRemove: (index: number) => void;
  disabled?: boolean;
  onMove?: (index: number, delta: number) => void;
}) {
  const drag = usePhotoDrag(onMove, disabled);
  return (
    <div
      className="photo-selection"
      aria-label="Selected photos"
      {...drag.container}
    >
      {files.map((file, index) => (
        <div
          className="selected-photo"
          data-photo-index={index}
          data-dragging={drag.dragging === index}
          key={`${file.name}-${file.lastModified}-${index}`}
        >
          <Preview file={file} />
          {onMove && (
            <button {...drag.handle(index)}>
              <GripVertical size={18} />
            </button>
          )}
          {onMove && (
            <div className="photo-order-actions">
              <button
                type="button"
                disabled={disabled || index === 0}
                aria-label={`Move photo ${index + 1} earlier`}
                onClick={() => onMove(index, -1)}
              >
                ←
              </button>
              <span>{index === 0 ? "Card cover" : index + 1}</span>
              <button
                type="button"
                disabled={disabled || index === files.length - 1}
                aria-label={`Move photo ${index + 1} later`}
                onClick={() => onMove(index, 1)}
              >
                →
              </button>
            </div>
          )}
          <button
            type="button"
            className="remove-photo"
            aria-label={`Remove ${file.name}`}
            disabled={disabled}
            onClick={() => onRemove(index)}
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
