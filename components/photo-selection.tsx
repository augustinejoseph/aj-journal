"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ImageOff, X } from "lucide-react";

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
}: {
  files: File[];
  onRemove: (index: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="photo-selection" aria-label="Selected photos">
      {files.map((file, index) => (
        <div
          className="selected-photo"
          key={`${file.name}-${file.lastModified}-${index}`}
        >
          <Preview file={file} />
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
