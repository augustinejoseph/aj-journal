"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Images,
  PanelLeft,
  X,
  ImagePlus,
  LogOut,
} from "lucide-react";
import type { Entry, Media } from "@/lib/schema";
import { EntryTypePicker, type EntryType } from "./entry-type-picker";
import { PhotoSelection } from "./photo-selection";
import { dateKey, entryTimestamp } from "@/lib/dates";
import { ComposerActions, EntryComposer } from "./entry-composer";
import { useEntryPhotos } from "./use-entry-photos";
import { PhotoGallery } from "./photo-gallery";
import { RouteSlider } from "./route-slider";
import { HeaderSearch } from "./header-search";
import { EcosystemMenu } from "./ecosystem-menu";
import { JournalFeed } from "./journal-feed";

const stories = [
  [
    "A slow morning",
    "The light came through the curtains before the alarm. I made coffee and sat by the window for a while. A quiet start was exactly what I needed.",
    "sunrise",
    1,
  ],
  [
    "Along the forest trail",
    "We took the longer path today. The trees were still wet from last night's rain, and we stopped whenever the sunlight broke through. Came home tired and happy.",
    "forest",
    3,
  ],
  [
    "Green as far as I could see",
    "An afternoon out in the hills, with no particular plan. We packed lunch, found a spot in the grass and watched the clouds move. I want more days like this.",
    "hills",
    3,
  ],
  [
    "The little things",
    "A good conversation, a warm cup of tea, and a few pages of my book. Nothing extraordinary happened today, but it felt full in its own way.",
    "sunrise",
    6,
  ],
  [
    "Back outside",
    "Went out for a short walk and stayed until sunset. I left my phone in my pocket for most of it. Took one picture to remember the colors.",
    "hills",
    9,
  ],
  [
    "Room to breathe",
    "The morning was cool and the paths were empty. I found a place to sit under the trees and let the day arrive slowly.",
    "forest",
    11,
  ],
] as const;

export function JournalDemo({
  view = "photos",
}: {
  view?: "journal" | "photos";
}) {
  const [query, setQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [entryType, setEntryType] = useState<EntryType>("text");
  const [entryDate, setEntryDate] = useState(() => dateKey(new Date()));
  const [files, setFiles] = useState<File[]>([]);
  const photoInput = useRef<HTMLInputElement>(null);
  const objectUrls = useRef<string[]>([]);
  useEffect(
    () => () => {
      objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );
  const [draft, setDraft] = useState({ title: "", body: "" });
  const [active, setActive] = useState<Entry | null>(null);
  const [samples, setSamples] = useState(() => {
    const now = new Date();
    const entries = stories.map(([title, body, , day], index): Entry => ({
      id: `demo-${index}`,
      userId: null,
      nativeVersion: 0,
      createdAt: new Date(now.getFullYear(), now.getMonth(), day, 9, 30),
      kind: "photo",
      title,
      body,
      transcript: "",
      photoOrder: [],
      tags: ["everyday", index % 2 ? "outdoors" : "quiet moments"],
      upload: "complete",
      transcription: "complete",
      writing: "complete",
      transcriptionLease: null,
      transcriptionLeaseUntil: null,
      error: null,
      sealed: true,
      deleted: false,
      purged: false,
      lease: null,
      leaseUntil: null,
    }));
    const photos = stories.map((story, index): Media & { src: string } => ({
      id: `sample-${index}`,
      entryId: entries[index].id,
      kind: "photo",
      sequence: 0,
      key: "",
      mime: "image/jpeg",
      size: 0,
      uploaded: true,
      uploadExpiresAt: null,
      src: `/demo/${story[2]}.jpg`,
    }));
    return { entries, photos };
  });
  const photoLibrary = useEntryPhotos(samples.entries, samples.photos);
  return (
    <div className={`app-shell${sidebarOpen ? "" : " sidebar-collapsed"}`}>
      {sidebarOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside className="sidebar" id="demo-sidebar" inert={!sidebarOpen}>
        <div className="wordmark">
          <BookOpen size={24} /> AJ Journal
        </div>
        <button
          className="sidebar-close"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
        >
          <X size={20} />
        </button>
        <nav aria-label="Demo navigation">
          <Link
            href="/demo/journal"
            aria-current={view === "journal" ? "page" : undefined}
            className={`nav-item${view === "journal" ? " selected" : ""}`}
            onClick={() => setSidebarOpen(false)}
          >
            <BookOpen size={18} /> My journal
            <span>{samples.entries.length}</span>
          </Link>
          <Link
            href="/demo/photos"
            aria-current={view === "photos" ? "page" : undefined}
            className={`nav-item${view === "photos" ? " selected" : ""}`}
            onClick={() => setSidebarOpen(false)}
          >
            <Images size={18} /> Photos<span>{samples.photos.length}</span>
          </Link>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-account">
            <span className="avatar" aria-hidden="true">
              D
            </span>
            <div className="account-details">
              <strong>Demo account</strong>
              <span>LOCAL DEMO</span>
            </div>
            <Link
              className="account-logout"
              href="/"
              aria-label="Exit preview"
              title="Exit preview"
            >
              <LogOut size={18} />
            </Link>
          </div>
        </div>
      </aside>
      <main className="main">
        <header>
          <button
            className="sidebar-toggle"
            aria-label="Toggle sidebar"
            aria-expanded={sidebarOpen}
            aria-controls="demo-sidebar"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <PanelLeft size={21} />
          </button>

          <span className="header-title">Journal</span>
          <div className="header-actions">
            <HeaderSearch query={query} onChange={setQuery} />
            <EcosystemMenu />
          </div>
        </header>
        <div className="content">
          {view === "photos" ? (
            <PhotoGallery
              library={photoLibrary}
              entries={samples.entries.filter((entry) =>
                `${entry.title} ${entry.body}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )}
              samples={samples.photos}
              onOpen={setActive}
            />
          ) : (
            <>
              <JournalFeed
                library={photoLibrary}
                entries={samples.entries.filter((entry) =>
                  `${entry.title} ${entry.body}`
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )}
                samples={samples.photos}
                onEdit={setActive}
              />
            </>
          )}
        </div>
      </main>
      <RouteSlider view={view} demo />
      <EntryComposer
        open={composerOpen}
        onOpen={() => setComposerOpen(true)}
        datePicker={
          <label className="entry-date-picker">
            Entry date
            <input
              type="date"
              required
              max={dateKey(new Date())}
              value={entryDate}
              onChange={(event) => setEntryDate(event.target.value)}
            />
          </label>
        }
        onClose={() => setComposerOpen(false)}
      >
        <div className="composer-toolbar">
          <EntryTypePicker value={entryType} onChange={setEntryType} preview />
        </div>
        <input
          ref={photoInput}
          type="file"
          hidden
          multiple
          accept="image/*"
          onChange={(event) => {
            const selected = Array.from(event.target.files ?? []);
            setFiles((previous) => [...previous, ...selected]);
            event.target.value = "";
          }}
        />
        <form
          className={`text-composer ${entryType === "photo" ? "photo-entry-composer" : ""}`}
          onSubmit={(event) => {
            event.preventDefault();
            if (
              !entryDate ||
              (entryType === "photo" ? !files.length : !draft.body.trim())
            )
              return;
            const entry: Entry = {
              ...samples.entries[0],
              id: crypto.randomUUID(),
              kind: entryType === "photo" ? "photo" : "text",
              title: draft.title.trim() || "Untitled entry",
              body: draft.body.trim(),
              createdAt: new Date(entryTimestamp(entryDate)),
              tags: [],
            };
            const photos =
              entryType === "photo"
                ? files.map((file, index) => {
                    const src = URL.createObjectURL(file);
                    objectUrls.current.push(src);
                    return {
                      ...samples.photos[0],
                      id: crypto.randomUUID(),
                      entryId: entry.id,
                      sequence: index,
                      mime: file.type,
                      src,
                    };
                  })
                : [];
            setSamples((previous) => ({
              ...previous,
              entries: [entry, ...previous.entries],
              photos: [...photos, ...previous.photos],
            }));
            setFiles([]);
            setDraft({ title: "", body: "" });
            setComposerOpen(false);
            setActive(entry);
          }}
        >
          {entryType === "photo" && (
            <>
              <div className="media-actions">
                <button
                  type="button"
                  className="button ghost"
                  onClick={() => photoInput.current?.click()}
                >
                  <span className="composer-media-icon" aria-hidden="true">
                    <ImagePlus size={20} />
                  </span>
                  Add photos
                </button>
              </div>
              <PhotoSelection
                files={files}
                onRemove={(index) =>
                  setFiles((previous) =>
                    previous.filter((_, position) => position !== index),
                  )
                }
              />
            </>
          )}
          <label className="composer-title-field">
            <span className="composer-field-label">Title (optional)</span>
            <input
              placeholder="Give today a title…"
              value={draft.title}
              maxLength={200}
              onChange={(event) =>
                setDraft({ ...draft, title: event.target.value })
              }
            />
          </label>
          <label className="composer-content-field">
            <span className="composer-field-label">Entry</span>
            <textarea
              required={entryType === "text"}
              placeholder="Start anywhere. What would you like to remember?"
              value={draft.body}
              onChange={(event) =>
                setDraft({ ...draft, body: event.target.value })
              }
            />
          </label>
          <ComposerActions>
            <button
              className="button primary"
              disabled={
                entryType === "photo" ? !files.length : !draft.body.trim()
              }
            >
              Save entry <ArrowUpRight size={16} />
            </button>
          </ComposerActions>
        </form>
      </EntryComposer>
      {active && (
        <div className="modal-backdrop" onClick={() => setActive(null)}>
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={active.title}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === "Escape") setActive(null);
            }}
          >
            <div className="modal-top">
              <h2>{active.title}</h2>
              <button
                autoFocus
                aria-label="Close entry"
                onClick={() => setActive(null)}
              >
                <X size={20} />
              </button>
            </div>
            <form
              className="demo-entry-editor"
              onSubmit={(event) => {
                event.preventDefault();
                setSamples((previous) => ({
                  ...previous,
                  entries: previous.entries.map((entry) =>
                    entry.id === active.id ? active : entry,
                  ),
                }));
                setActive(null);
              }}
            >
              <label>
                Title
                <input
                  value={active.title}
                  maxLength={200}
                  onChange={(event) =>
                    setActive({ ...active, title: event.target.value })
                  }
                />
              </label>
              <label>
                Caption
                <textarea
                  value={active.body}
                  onChange={(event) =>
                    setActive({ ...active, body: event.target.value })
                  }
                />
              </label>
              <button className="button primary" type="submit">
                Save changes
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
