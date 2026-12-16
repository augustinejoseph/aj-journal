"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { mediaBlob } from "@/lib/media-cache";
export function PrivatePhoto({
  entryId,
  mediaId,
  onClick,
  passive = false,
  alt = "Diary attachment",
}: {
  entryId: string;
  mediaId: string;
  onClick?: () => void;
  passive?: boolean;
  alt?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false),
    [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [url, setUrl] = useState(""),
    [error, setError] = useState(false);
  const key = `${entryId}/media/${mediaId}`;
  useEffect(() => {
    if (!host.current) return;
    if (!window.IntersectionObserver) {
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px" },
    );
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let objectUrl = "";
    void mediaBlob(entryId, mediaId)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [key, entryId, mediaId, visible, attempt]);
  function retry() {
    setError(false);
    setReady(false);
    setUrl("");
    setAttempt((value) => value + 1);
  }
  const image = url ? (
    <Image
      src={url}
      alt={alt}
      width={130}
      height={130}
      unoptimized
      loading="eager"
      decoding="async"
      style={{ objectFit: "cover" }}
      onLoad={() => setReady(true)}
      onError={() => setError(true)}
    />
  ) : null;
  return (
    <div
      ref={host}
      className="private-photo"
      data-loading={!ready && !error}
      aria-busy={!ready && !error}
    >
      {passive ? (
        error ? (
          <span>Photo unavailable</span>
        ) : (
          image || <span className="composer-field-label">Loading photo…</span>
        )
      ) : error ? (
        <button
          onClick={() => {
            retry();
          }}
        >
          Retry photo
        </button>
      ) : url ? (
        <button
          type="button"
          onClick={
            onClick ?? (() => window.open(url, "_blank", "noopener,noreferrer"))
          }
          aria-label={`Open ${alt}`}
        >
          {image}
        </button>
      ) : (
        <span className="composer-field-label">Loading photo…</span>
      )}
    </div>
  );
}
