"use client";

import Link from "next/link";
import { BookOpen, Images } from "lucide-react";

export function RouteSlider({
  view,
  demo = false,
}: {
  view: string;
  demo?: boolean;
}) {
  return (
    <nav
      className="route-slider"
      aria-label="Journal and photos"
      data-view={view === "photos" ? "photos" : "journal"}
    >
      <span className="route-slider-thumb" aria-hidden="true" />
      <Link
        href={`${demo ? "/demo" : ""}/journal`}
        aria-current={view === "journal" ? "page" : undefined}
      >
        <BookOpen size={18} /> Journal
      </Link>
      <Link
        href={`${demo ? "/demo" : ""}/photos`}
        aria-current={view === "photos" ? "page" : undefined}
      >
        <Images size={18} /> Photos
      </Link>
    </nav>
  );
}
