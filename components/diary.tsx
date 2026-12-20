"use client";
import { orderedPhotos, movePhoto } from "@/lib/photo-order";
import { prepareEntryFilters, filterEntries } from "@/lib/entry-filter";
import { uniqueTags } from "@/lib/tags";
import { usePhotoDrag } from "./use-photo-drag";
import { TagFilter } from "./tag-filter";
import { TagPicker } from "./tag-picker";
import { useTagCatalog } from "./use-tag-catalog";
import { joinAudioSegments } from "@/lib/audio-segments";
import { EcosystemMenu } from "./ecosystem-menu";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import {
  Mic,
  Camera,
  GripVertical,
  Images,
  PanelLeft,
  PanelLeftClose,
  Square,
  BookOpen,
  RefreshCw,
  Settings,
  ArrowUpRight,
  ImagePlus,
  X,
  LogOut,
  Check,
  Cloud,
  Loader2,
  Trash2,
  Volume2,
} from "lucide-react";
import { Button } from "./ui/button";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Waveform } from "./waveform";
import { PrivatePhoto } from "./private-photo";
import { optimizePhoto, nextPhotoSequence } from "@/lib/photos";
import {
  mediaBlob,
  clearMediaCache,
  finishMediaCacheWrites,
} from "@/lib/media-cache";
import { clearOfflineData } from "@/lib/offline";
import { api } from "@/lib/api";
import type { Entry, Media } from "@/lib/schema";
import { local, LocalSession } from "@/lib/local";
import {
  exclusive,
  processEntry,
  syncSession,
  uploadChunk,
} from "@/lib/processing";
import { dateKey, entryTimestamp } from "@/lib/dates";
import { JournalCalendar } from "./calendar";
import { EntryTypePicker } from "./entry-type-picker";
import { HeaderSearch } from "./header-search";
import { PhotoSelection } from "./photo-selection";
import { ComposerActions, EntryComposer } from "./entry-composer";
import { useEntryPhotos } from "./use-entry-photos";
import { PhotoGallery } from "./photo-gallery";
import { RouteSlider } from "./route-slider";
import { JournalFeed } from "./journal-feed";
export default function Diary({
  email,
  name,
  image,
  logout,
}: {
  email: string;
  name?: string | null;
  image?: string | null;
  logout: () => Promise<void>;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const view = pathname.startsWith("/photos")
    ? "photos"
    : pathname === "/queue"
      ? "queue"
      : pathname === "/settings"
        ? "settings"
        : "journal";
  const [entries, setEntries] = useState<Entry[]>([]),
    [sessions, setSessions] = useState<LocalSession[]>([]),
    [query, setQuery] = useState(""),
    [date, setDate] = useState(""),
    [month, setMonth] = useState(new Date()),
    [busy, setBusy] = useState(false),
    [message, updateMessage] = useState(""),
    [error, updateError] = useState(""),
    [recording, setRecording] = useState(false),
    [elapsed, setElapsed] = useState(0),
    [model, setModel] = useState(""),
    [active, setActive] = useState<(Entry & { media: Media[] }) | null>(null),
    [draft, setDraft] = useState({
      title: "",
      body: "",
      tags: [] as string[],
      photoOrder: [] as string[],
    }),
    [mediaUrls, setMediaUrls] = useState<{ audio: string; photos: string[] }>({
      audio: "",
      photos: [],
    });
  const photoLibrary = useEntryPhotos(entries);
  const [tagFilter, setTagFilter] = useState("");
  const [searchReset, setSearchReset] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 721px)");
    const frame = requestAnimationFrame(() => setSidebarOpen(desktop.matches));
    const update = () => setSidebarOpen(desktop.matches);
    desktop.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      desktop.removeEventListener("change", update);
    };
  }, []);
  const [composerOpen, setComposerOpen] = useState(false);
  const [entryDate, setEntryDate] = useState(() => dateKey(new Date()));
  const [composeMode, setComposeMode] = useState<"text" | "audio" | "photo">(
    "text",
  );
  const [textDraft, setTextDraft] = useState({ title: "", body: "" });
  const [composeTags, setComposeTags] = useState<string[]>([]);
  const textEntryId = useRef<string | null>(null);
  const [inputStream, setInputStream] = useState<MediaStream | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoProgress, setPhotoProgress] = useState<number | null>(null);
  const [photoDraft, setPhotoDraft] = useState<{
    files: File[];
    title: string;
    body: string;
  } | null>(null);
  const editorPhotoDrag = usePhotoDrag((index, delta) => {
    if (!active) return;
    const photos = orderedPhotos(
      active.media.filter((m) => m.kind === "photo" && m.uploaded),
      draft.photoOrder,
    );
    setDraft({
      ...draft,
      photoOrder: movePhoto(photos, index, delta).map((photo) => photo.id),
    });
  }, busy || photoBusy);
  const activeId = useRef<string | null>(null);
  activeId.current = active?.id ?? null;
  const audioUrl = useRef("");
  const mediaRequest = useRef(0);
  const photoTarget = useRef<string | null>(null);
  const photoQueue = useRef(Promise.resolve());
  const camera = useRef<HTMLInputElement>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const setMessage = useCallback((text: string) => {
    updateMessage(text);
    if (text) setLogs((previous) => [...previous.slice(-99), text]);
  }, []);
  const setError = useCallback((text: string) => {
    updateError(text);
    if (text) setLogs((previous) => [...previous.slice(-99), `Error: ${text}`]);
  }, []);
  const tagCatalog = useTagCatalog(email.trim().toLowerCase(), setError);
  const knownTags = uniqueTags([
    ...tagCatalog.tags,
    ...entries.flatMap((entry) => entry.tags),
    ...sessions.flatMap((session) => session.tags ?? []),
  ]);
  const recorder = useRef<MediaRecorder | null>(null),
    current = useRef<LocalSession | null>(null),
    writes = useRef(Promise.resolve()),
    uploading = useRef(Promise.resolve()),
    file = useRef<HTMLInputElement>(null);
  const refresh = useCallback(async () => {
    setEntries(await api<Entry[]>("entries"));
    setSessions(await local.sessions());
  }, []);
  useEffect(() => {
    let cancelled = false;
    Promise.all([api<Entry[]>("entries"), local.sessions()])
      .then(([loadedEntries, loadedSessions]) => {
        if (cancelled) return;
        setEntries(loadedEntries);
        setSessions(loadedSessions);
      })
      .catch((error: Error) => {
        if (!cancelled) setError(error.message);
      });
    api<{ model: string }>("settings")
      .then((settings) => {
        if (!cancelled) setModel(settings.model);
      })
      .catch(() => {});
    navigator.storage?.persist?.().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [setError]);
  useEffect(() => {
    if (!recording) return;
    const start = Date.now();
    const t = setInterval(
      () => setElapsed(Math.floor((Date.now() - start) / 1000)),
      1000,
    );
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      clearInterval(t);
      window.removeEventListener("beforeunload", warn);
    };
  }, [recording]);
  useEffect(
    () => () => {
      if (recorder.current?.state === "recording") recorder.current.stop();
      recorder.current?.stream.getTracks().forEach((track) => track.stop());
      if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
      mediaRequest.current++;
    },
    [],
  );
  useEffect(() => {
    if (!active) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLElement>("[role=dialog]");
    dialog?.querySelector<HTMLElement>("button")?.focus();
    return () => previous?.focus();
  }, [active]);
  useEffect(
    () => () => {
      mediaRequest.current++;
      if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
      audioUrl.current = "";
    },
    [active?.id],
  );
  async function retry() {
    if (busy || recording || photoBusy) return;
    setBusy(true);
    setError("");
    try {
      const failures: string[] = [];
      await exclusive(async () => {
        const tombstones = new Set(
          (await api<Entry[]>("entries"))
            .filter((e) => e.deleted)
            .map((e) => e.id),
        );
        for (const s of await local.sessions()) {
          if (tombstones.has(s.id)) {
            await local.remove(s.id);
            continue;
          }
          if (s.stopped) {
            setMessage("Saving media to your private cloud…");
            try {
              await syncSession(s);
              if (s.kind === "photo" || s.kind === "text")
                await local.remove(s.id);
            } catch (error) {
              failures.push((error as Error).message);
            }
          }
        }
        await refresh();
        for (const e of await api<Entry[]>("entries")) {
          try {
            if (e.deleted) {
              await api(`entries/${e.id}`, "DELETE");
              await clearMediaCache(e.id);
              await local.remove(e.id);
              continue;
            }
            for (const c of await local.chunks(e.id)) {
              if (c.kind === "photo" && !c.uploaded) await uploadChunk(c);
            }
            if (e.kind === "photo") {
              const detail = await api<Entry & { media: Media[] }>(
                `entries/${e.id}`,
              );
              if (detail.media.some((m) => m.kind === "photo"))
                await api(`entries/${e.id}/photos-complete`, "POST", {
                  count: detail.media.filter((m) => m.kind === "photo").length,
                });
            }
            if (
              e.kind === "audio" &&
              e.sealed &&
              (e.transcription !== "complete" || e.writing !== "complete")
            )
              await processEntry(e, setMessage);
          } catch (error) {
            failures.push((error as Error).message);
          }
        }
        await refresh();
      });
      if (failures.length) setError(failures.join(" · "));
      setMessage(
        failures.length
          ? "Some work needs a retry. Your saved content is safe."
          : "Retry finished. Check the queue for work on other devices.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const retryRef = useRef(retry);
  useEffect(() => {
    retryRef.current = retry;
  });
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      void navigator.serviceWorker
        .register("/sw.js")
        .then(async () => {
          const worker = (await navigator.serviceWorker.ready).active;
          worker?.postMessage({
            type: "CACHE_ROUTES",
            assets: performance
              .getEntriesByType("resource")
              .map((entry) => entry.name),
          });
        })
        .catch(() => {});
    }
    const offlineNavigate = (event: MouseEvent) => {
      if (
        navigator.onLine ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = (event.target as Element).closest<HTMLAnchorElement>(
        "a[href]",
      );
      if (
        link &&
        link.origin === location.origin &&
        [
          "/photos",
          "/photos/calendar",
          "/journal",
          "/queue",
          "/settings",
        ].includes(link.pathname)
      ) {
        event.preventDefault();
        event.stopPropagation();
        location.assign(link.href);
      }
    };
    document.addEventListener("click", offlineNavigate, true);
    const reconnect = () => {
      void retryRef.current();
    };
    window.addEventListener("online", reconnect);
    const timer = setInterval(() => {
      if (navigator.onLine) reconnect();
    }, 60000);
    if (navigator.onLine) reconnect();
    return () => {
      document.removeEventListener("click", offlineNavigate, true);
      window.removeEventListener("online", reconnect);
      clearInterval(timer);
    };
  }, []);
  async function saveText() {
    if (busy || recording || photoBusy || !textDraft.body.trim()) return;
    setBusy(true);
    setError("");
    textEntryId.current ??= crypto.randomUUID();
    try {
      const session: LocalSession = {
        id: textEntryId.current,
        createdAt: entryTimestamp(entryDate),
        kind: "text",
        stopped: true,
        count: 0,
        title: textDraft.title,
        body: textDraft.body,
        tags: composeTags,
      };
      await local.session(session);
      try {
        await syncSession(session);
        await local.remove(session.id);
      } catch (error) {
        if (!(error instanceof TypeError)) throw error;
      }
      /* Saved locally before any network request. */
      textEntryId.current = null;
      setTextDraft({ title: "", body: "" });
      setComposeTags([]);
      setMessage(
        "Entry saved on this device. Pending entries sync when connected.",
      );
      setComposerOpen(false);
      await refresh();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function start() {
    if (busy || recording) return;
    setBusy(true);
    setError("");
    let stream: MediaStream | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw new Error("Recording needs HTTPS and a supported browser.");
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ].find((m) => MediaRecorder.isTypeSupported(m));
      const r = new MediaRecorder(
        stream,
        mime ? { mimeType: mime } : undefined,
      );
      const s: LocalSession = {
        id: crypto.randomUUID(),
        createdAt: entryTimestamp(entryDate),
        stopped: false,
        count: 0,
      };
      await local.session(s);
      current.current = s;
      recorder.current = r;
      writes.current = Promise.resolve();
      uploading.current = Promise.resolve();
      r.ondataavailable = (event) => {
        if (!event.data.size) return;
        writes.current = writes.current
          .then(async () => {
            const seq = s.count;
            const c = {
              id: crypto.randomUUID(),
              entryId: s.id,
              sequence: seq,
              kind: "audio" as const,
              blob: event.data,
              uploaded: false,
            };
            await local.chunk(c);
            s.count++;
            await local.session({ ...s });
            setMessage(`${s.count} audio chunks saved on this device`);
            uploading.current = uploading.current
              .then(async () => {
                await api("entries", "POST", {
                  id: s.id,
                  createdAt: s.createdAt,
                });
                await uploadChunk(c);
                setMessage(
                  `${s.count} chunks saved locally · cloud upload active`,
                );
              })
              .catch((e) => setError(e.message));
          })
          .catch((e) => {
            setError(`Device storage failed: ${e.message}. Recording stopped.`);
            if (r.state === "recording") r.stop();
          });
      };
      r.onstop = () => {
        setBusy(true);
        stream?.getTracks().forEach((t) => t.stop());
        setRecording(false);
        setInputStream(null);
        writes.current
          .then(async () => {
            await photoQueue.current;
            s.stopped = true;
            await local.session({ ...s });
            await uploading.current;
            await refresh();
            setMessage(
              "Recording saved. Use Retry all to transcribe and write.",
            );
            try {
              await syncSession(s);
              setMessage("Cloud saved. Preparing your diary…");
              setBusy(true);
              await exclusive(async () => {
                const e = await api<Entry>(`entries/${s.id}`);
                await processEntry(e, setMessage);
              });
              await refresh();
              setMessage("Your moment is saved.");
            } catch (e) {
              setError((e as Error).message);
              await refresh();
            } finally {
              setBusy(false);
            }
          })
          .catch((e) => {
            setError(e.message);
            setBusy(false);
          });
      };
      r.onerror = () => {
        setError("Recording interrupted. Recover your saved chunks below.");
        if (r.state !== "inactive") r.stop();
      };
      r.start(10000);
      setInputStream(stream);
      setRecording(true);
      setElapsed(0);
      setMessage("Recording · saving to this device every 10 seconds");
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function recover(s: LocalSession) {
    const chunks = (await local.chunks(s.id)).filter((c) => c.kind === "audio");
    const recovered = { ...s, stopped: true, count: chunks.length };
    await local.session(recovered);
    await refresh();
    setMessage("Recovered saved chunks. Retry all to upload and process.");
  }
  async function open(e: Entry) {
    try {
      const detail = await api<Entry & { media: Media[] }>(`entries/${e.id}`);
      activeId.current = detail.id;
      mediaRequest.current++;
      if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
      audioUrl.current = "";
      setActive(detail);
      setDraft({
        title: detail.title,
        body: detail.body,
        tags: detail.tags,
        photoOrder: orderedPhotos(
          detail.media.filter((m) => m.kind === "photo"),
          detail.photoOrder,
        ).map((m) => m.id),
      });
      setMediaUrls({ audio: "", photos: [] });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function loadMedia() {
    if (!active) return;
    const entryId = active.id,
      request = ++mediaRequest.current;
    try {
      const blobs: Blob[] = [];
      for (const m of active.media
        .filter((m) => m.uploaded && m.kind === "audio")
        .sort((a, b) => a.sequence - b.sequence)) {
        blobs.push(await mediaBlob(entryId, m.id));
      }
      if (activeId.current !== entryId || request !== mediaRequest.current)
        return;
      if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
      audioUrl.current = blobs.length
        ? URL.createObjectURL(
            await joinAudioSegments(
              blobs,
              active.media.find((m) => m.kind === "audio")?.mime,
            ),
          )
        : "";
      setMediaUrls({ audio: audioUrl.current, photos: [] });
    } catch (error) {
      if (activeId.current === entryId) setError((error as Error).message);
    }
  }
  function choosePhotos(capture: boolean, entryId: string | null) {
    photoTarget.current = entryId;
    (capture ? camera : file).current?.click();
  }
  async function receivePhotos(files: FileList | null) {
    if (!files?.length) return;
    const selected = Array.from(files),
      target = photoTarget.current;
    if (!target) {
      setPhotoDraft((previous) => ({
        files: [...(previous?.files ?? []), ...selected],
        title: previous?.title ?? "",
        body: previous?.body ?? "",
      }));
      return;
    }
    await attachPhotos(selected, target);
  }
  function attachPhotos(
    files: File[],
    entryId: string,
    session?: LocalSession,
  ) {
    setPhotoBusy(true);
    const job = photoQueue.current.then(async () => {
      setPhotoProgress(null);
      // Persist every selected image before attempting network operations.
      const existing = await local.chunks(entryId);
      let server: Media[] =
        activeId.current === entryId ? (active?.media ?? []) : [];
      let sequence = nextPhotoSequence(server, existing);
      const chunks = [];
      for (const file of files) {
        const chunk = {
          id: crypto.randomUUID(),
          entryId,
          sequence: sequence++,
          kind: "photo" as const,
          blob: await optimizePhoto(file),
          uploaded: false,
        };
        await local.chunk(chunk);
        chunks.push(chunk);
        if (session) {
          session.count++;
          await local.session({ ...session });
        }
      }
      const recordingSession =
        current.current?.id === entryId ? current.current : undefined;
      if (session || recordingSession) {
        const source = session ?? recordingSession!;
        await api("entries", "POST", {
          id: source.id,
          createdAt: source.createdAt,
          kind: source.kind ?? "audio",
          title: source.title,
          body: source.body,
          tags: source.tags,
        });
      }
      server = (await api<Entry & { media: Media[] }>(`entries/${entryId}`))
        .media;
      const queued = await local.chunks(entryId);
      const newIds = new Set(chunks.map((chunk) => chunk.id));
      let reconciled = nextPhotoSequence(
        server,
        queued.filter((chunk) => !newIds.has(chunk.id)),
      );
      for (const chunk of chunks) {
        chunk.sequence = reconciled++;
        await local.chunk(chunk);
      }
      const totalBytes = chunks.reduce(
        (total, chunk) => total + chunk.blob.size,
        0,
      );
      let uploadedBytes = 0;
      setPhotoProgress(0);
      for (const chunk of chunks) {
        await uploadChunk(chunk, (bytes) => {
          setPhotoProgress(
            totalBytes
              ? Math.floor(((uploadedBytes + bytes) / totalBytes) * 100)
              : 100,
          );
        });
        uploadedBytes += chunk.blob.size;
      }
      const detail = await api<Entry & { media: Media[] }>(
        `entries/${entryId}`,
      );
      if (detail.kind === "photo")
        await api(`entries/${entryId}/photos-complete`, "POST", {
          count: detail.media.filter((m) => m.kind === "photo").length,
        });
      if (activeId.current === entryId) setActive(detail);
      if (session) await local.remove(entryId);
      await refresh();
      setMessage("Photos saved privately.");
    });
    photoQueue.current = job.catch(() => {});
    return job
      .catch(async (error: Error) => {
        setError(
          error.message +
            " Any photos already saved remain on this device for Retry all. Reselect rejected photos.",
        );
        await api(`entries/${entryId}/upload-failure`, "POST", {
          error: error.message.slice(0, 500),
        }).catch(() => {});
      })
      .finally(() => setPhotoBusy(false));
  }
  async function createPhotoEntry() {
    if (!photoDraft?.files.length || photoBusy) return;
    const session: LocalSession = {
      id: crypto.randomUUID(),
      createdAt: entryTimestamp(entryDate),
      kind: "photo",
      stopped: true,
      count: 0,
      title: photoDraft.title,
      body: photoDraft.body,
      tags: composeTags,
    };
    await local.session(session);
    const originalDraft = photoDraft;
    setPhotoDraft(null);
    setComposeTags([]);
    await attachPhotos(originalDraft.files, session.id, session);
    if (
      !(await local.chunks(session.id)).length &&
      (await local.sessions()).some((item) => item.id === session.id)
    ) {
      await local.remove(session.id);
      setPhotoDraft(originalDraft);
      setComposeTags(session.tags ?? []);
    }
    await refresh();
  }
  const filterRows = useMemo(() => prepareEntryFilters(entries), [entries]);
  const visible = useMemo(
    () => filterEntries(filterRows, query, date, tagFilter),
    [filterRows, query, date, tagFilter],
  );
  const pending = entries.filter(
    (e) =>
      e.deleted ||
      e.upload !== "complete" ||
      (e.kind === "audio" &&
        (e.transcription !== "complete" || e.writing !== "complete")),
  );

  return (
    <div className={`app-shell${sidebarOpen ? "" : " sidebar-collapsed"}`}>
      <input
        ref={file}
        hidden
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        multiple
        onChange={(e) => {
          void receivePhotos(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={camera}
        hidden
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          void receivePhotos(e.target.files);
          e.target.value = "";
        }}
      />
      {sidebarOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside
        className="sidebar"
        id="journal-sidebar"
        inert={!sidebarOpen}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setSidebarOpen(false);
            document.getElementById("sidebar-toggle")?.focus();
          }
        }}
        onClick={(event) => {
          if (
            window.matchMedia("(max-width: 720px)").matches &&
            (event.target as Element).closest("button, a")
          )
            setSidebarOpen(false);
        }}
      >
        <button
          className="sidebar-close"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
        >
          <PanelLeftClose size={20} />
        </button>
        <Link className="wordmark" href="/">
          <BookOpen size={24} /> AJ Journal
        </Link>
        <nav aria-label="Main navigation">
          <Link
            className={view === "journal" ? "nav-item selected" : "nav-item"}
            href="/journal"
            aria-current={view === "journal" ? "page" : undefined}
          >
            <BookOpen size={18} />
            Journal<span>{entries.length}</span>
          </Link>
          <Link
            className={view === "photos" ? "nav-item selected" : "nav-item"}
            href="/photos"
            aria-current={view === "photos" ? "page" : undefined}
          >
            <Images size={18} /> Photos
          </Link>
          <Link
            className={view === "queue" ? "nav-item selected" : "nav-item"}
            href="/queue"
            aria-current={view === "queue" ? "page" : undefined}
          >
            <RefreshCw size={18} />
            Processing queue
            {pending.length > 0 && <span>{pending.length}</span>}
          </Link>
          <Link
            className="mobile-settings"
            aria-label="Settings"
            href="/settings"
          >
            <Settings size={17} />
          </Link>
        </nav>
        <JournalCalendar
          month={month}
          setMonth={setMonth}
          date={date}
          setDate={setDate}
          entryDates={entries
            .filter((e) => !e.deleted)
            .map((e) => dateKey(new Date(e.createdAt)))}
          onNavigate={() => router.push("/journal")}
        />
        <div className="sidebar-bottom">
          <Link
            className="nav-item"
            href="/settings"
            aria-current={view === "settings" ? "page" : undefined}
          >
            <Settings size={17} />
            Settings
          </Link>
          <div className="sidebar-account">
            <span className="avatar" aria-hidden="true">
              {image ? (
                <Image
                  src={image}
                  alt=""
                  width={36}
                  height={36}
                  unoptimized
                  referrerPolicy="no-referrer"
                />
              ) : (
                (name || email).slice(0, 1).toUpperCase()
              )}
            </span>
            <div className="account-details">
              <strong>{name || email.split("@")[0]}</strong>
              <span title={email}>{email}</span>
            </div>
            <form
              action={async () => {
                await clearMediaCache();
                await clearOfflineData();
                await logout();
              }}
            >
              <button
                className="account-logout"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={18} />
              </button>
            </form>
          </div>
        </div>
      </aside>
      <main className="main">
        <header>
          <button
            id="sidebar-toggle"
            className="sidebar-toggle"
            aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            aria-expanded={sidebarOpen}
            aria-controls="journal-sidebar"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <PanelLeft size={21} />
          </button>

          <span className="header-title">Journal</span>
          <div className="header-actions">
            <HeaderSearch
              key={searchReset}
              query={query}
              onChange={setQuery}
              onOpen={() => router.push("/journal")}
            />
            <EcosystemMenu />
          </div>
        </header>
        <div className="content">
          {(view === "journal" || view === "photos") && (
            <TagFilter
              tags={knownTags}
              value={tagFilter}
              active={!!(tagFilter || query || date)}
              onChange={setTagFilter}
              onReset={() => {
                setTagFilter("");
                setQuery("");
                setDate("");
                setSearchReset((value) => value + 1);
              }}
            />
          )}
          {error && (
            <div className="notice error" role="alert">
              {error}
              <button onClick={() => setError("")} aria-label="Dismiss error">
                <X size={16} />
              </button>
            </div>
          )}
          {view === "photos" && (
            <PhotoGallery
              entries={visible}
              library={photoLibrary}
              onOpen={open}
            />
          )}
          {view === "journal" && (
            <>
              {visible.length ? (
                <JournalFeed
                  entries={visible}
                  library={photoLibrary}
                  onEdit={open}
                />
              ) : (
                <div className="empty">
                  <BookOpen size={25} />
                  <h3>
                    {entries.length
                      ? "No matching entries."
                      : "No entries yet."}
                  </h3>
                  <p>
                    {entries.length
                      ? "Try another search or tag, or reset the sidebar date."
                      : "Tap + to write, record, or add photos."}
                  </p>
                </div>
              )}
            </>
          )}
          {view === "queue" && (
            <>
              <div className="queue-heading">
                <h2>Processing queue</h2>
                <Button
                  disabled={busy || recording || photoBusy}
                  onClick={retry}
                >
                  <RefreshCw size={16} className={busy ? "spin" : ""} />
                  Retry all
                </Button>
              </div>
              {logs.length > 0 && (
                <details className="queue-card">
                  <summary>Processing log ({logs.length})</summary>
                  <ol aria-live="polite">
                    {logs.map((line, index) => (
                      <li key={index}>{line}</li>
                    ))}
                  </ol>
                </details>
              )}
              {sessions.map((s) => (
                <div className="queue-card" key={s.id}>
                  <div>
                    <strong>
                      {s.kind === "photo"
                        ? "Photo entry on this device"
                        : s.kind === "text"
                          ? "Text entry on this device"
                          : "Recording on this device"}
                    </strong>
                    <p>
                      {new Date(s.createdAt).toLocaleString()}
                      {s.kind === "text"
                        ? ` · ${s.title || s.body?.slice(0, 80) || "Pending entry"}`
                        : ` · ${s.count} saved chunks`}
                    </p>
                  </div>
                  {!s.stopped ? (
                    <Button
                      variant="outline"
                      onClick={() => recover(s)}
                      disabled={recording}
                    >
                      Recover
                    </Button>
                  ) : (
                    <span className="pill">
                      <Check size={13} />
                      Locally saved
                    </span>
                  )}
                </div>
              ))}
              {pending.map((e) => (
                <div className="queue-card" key={e.id}>
                  <div>
                    <strong>
                      {e.deleted ? "Finishing media deletion" : e.title}
                    </strong>
                    {e.deleted ? (
                      <p>
                        Retry after three minutes to clear expired upload links
                        and finish cleanup.
                      </p>
                    ) : (
                      <div className="stages">
                        <span>Cloud: {e.upload}</span>
                        {e.kind === "audio" && (
                          <>
                            <span>Transcription: {e.transcription}</span>
                            <span>Writing: {e.writing}</span>
                          </>
                        )}
                      </div>
                    )}
                    {e.error && <p className="error-text">{e.error}</p>}
                  </div>
                  <div>
                    {!e.sealed && !e.deleted && (
                      <Button
                        variant="outline"
                        disabled={busy || recording}
                        onClick={async () => {
                          try {
                            setBusy(true);
                            setError("");
                            const session = (await local.sessions()).find(
                              (s) => s.id === e.id,
                            );
                            if (session) {
                              const chunks = (await local.chunks(e.id)).filter(
                                (c) => c.kind === "audio",
                              );
                              if (chunks.length) {
                                const recovered = {
                                  ...session,
                                  stopped: true,
                                  count: chunks.length,
                                };
                                await local.session(recovered);
                                setMessage(
                                  "Recovering audio saved on this device…",
                                );
                                await syncSession(recovered);
                                await refresh();
                                setMessage(
                                  "Recovered audio uploaded. Use Retry all to transcribe and write.",
                                );
                                return;
                              }
                            }
                            const detail = await api<
                              Entry & { media: Media[] }
                            >(`entries/${e.id}`);
                            const audio = detail.media.filter(
                              (m) => m.kind === "audio" && m.uploaded,
                            );
                            if (!audio.length)
                              throw new Error(
                                "No cloud audio available. Recover from the recording device.",
                              );
                            if (
                              !confirm(
                                "Finish this interrupted recording using its cloud-saved chunks? Any audio still only on another device must be recovered there first.",
                              )
                            )
                              return;
                            await api(`entries/${e.id}/seal`, "POST", {
                              count: audio.length,
                            });
                            await refresh();
                          } catch (err) {
                            setError((err as Error).message);
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Finish saved audio
                      </Button>
                    )}
                    <button
                      aria-label="Open entry"
                      disabled={e.deleted}
                      onClick={() => open(e)}
                    >
                      <ArrowUpRight size={20} />
                    </button>
                  </div>
                </div>
              ))}
              {!pending.length && !sessions.length && (
                <div className="empty">
                  <Check />
                  <h3>No pending work.</h3>
                </div>
              )}
              <p className="practical">
                If transcription runs out of memory, retry on a desktop.
              </p>
            </>
          )}
          {view === "settings" && (
            <section className="settings-card">
              <h2>Offline photos</h2>
              <p>
                Viewed photos are saved automatically for up to 90 days, within
                a 256 MB device cache. Download your library before going
                offline; older photos may be replaced when the cache fills.
              </p>
              <Button
                disabled={busy || recording || photoBusy}
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  try {
                    const photos = await api<Media[]>("entries/photos");
                    for (const [index, photo] of photos.entries()) {
                      setMessage(
                        `Saving photo ${index + 1} of ${photos.length} for offline viewing…`,
                      );
                      await mediaBlob(photo.entryId, photo.id);
                    }
                    await finishMediaCacheWrites();
                    setMessage(
                      "Photo download finished. Photos within the device cache limit are available offline.",
                    );
                  } catch (error) {
                    setError((error as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Save photos offline
              </Button>
              <hr />
              <h2>Writing model</h2>
              <p>
                Transcripts are sent to OpenRouter. Photos are not analyzed.
              </p>
              <label htmlFor="model">OpenRouter model ID</label>
              <input
                id="model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
              <Button
                onClick={async () => {
                  try {
                    await api("settings", "PUT", { model });
                    setMessage("Model setting saved.");
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                Save model
              </Button>
              <hr />
              <h2>Account</h2>
              <p>{email}</p>
            </section>
          )}
          <p role="status">
            Offline access: previously opened entries and photos are saved on
            this device. Pending entries sync while this app is open. Editing
            and deleting require a connection.
          </p>
          {(message || busy) && (
            <div className="status" role="status">
              {busy ? (
                <Loader2 size={16} className="spin" />
              ) : (
                <Cloud size={16} />
              )}{" "}
              {message || "Working…"}
            </div>
          )}
        </div>
      </main>
      <RouteSlider view={view} />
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
              disabled={busy || recording || photoBusy}
              onChange={(event) => setEntryDate(event.target.value)}
            />
          </label>
        }
        onClose={() => setComposerOpen(false)}
        locked={recording || busy || photoBusy}
      >
        {error && (
          <div className="notice error" role="alert">
            {error}
          </div>
        )}
        <section className={"recorder " + (recording ? "is-recording" : "")}>
          <div className="composer-toolbar">
            <EntryTypePicker
              value={composeMode}
              onChange={setComposeMode}
              disabled={busy || recording || photoBusy}
            />
          </div>
          {composeMode === "text" && (
            <form
              className="text-composer"
              onSubmit={(event) => {
                event.preventDefault();
                void saveText();
              }}
            >
              <label className="composer-title-field">
                <span className="composer-field-label">Title (optional)</span>
                <input
                  placeholder="Give today a title…"
                  maxLength={200}
                  value={textDraft.title}
                  disabled={busy}
                  onChange={(event) =>
                    setTextDraft({
                      ...textDraft,
                      title: event.target.value,
                    })
                  }
                />
              </label>
              <label className="composer-content-field">
                <span className="composer-field-label">Entry</span>
                <textarea
                  placeholder="Start anywhere. What would you like to remember?"
                  maxLength={200000}
                  rows={7}
                  value={textDraft.body}
                  disabled={busy}
                  onChange={(event) =>
                    setTextDraft({
                      ...textDraft,
                      body: event.target.value,
                    })
                  }
                />
              </label>
              <TagPicker
                value={composeTags}
                known={knownTags}
                content={`${textDraft.title} ${textDraft.body}`}
                onChange={setComposeTags}
                onCreate={tagCatalog.create}
                disabled={busy}
              />
              <ComposerActions>
                <Button
                  type="submit"
                  disabled={busy || photoBusy || !textDraft.body.trim()}
                >
                  {busy ? "Saving…" : "Save entry"} <ArrowUpRight size={16} />
                </Button>
              </ComposerActions>
            </form>
          )}
          {composeMode === "audio" && (
            <>
              <div className="record-center">
                <button
                  className="record-button"
                  aria-label={recording ? "Stop recording" : "Start recording"}
                  disabled={busy && !recording}
                  onClick={() =>
                    recording ? recorder.current?.stop() : start()
                  }
                >
                  {recording ? (
                    <Square fill="currentColor" size={25} />
                  ) : (
                    <Mic size={28} />
                  )}
                </button>
                <h2>
                  {recording
                    ? `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`
                    : "Record audio"}
                </h2>
              </div>
              {recording && inputStream && <Waveform stream={inputStream} />}
            </>
          )}
          {(composeMode === "photo" || recording) && (
            <div className="media-actions">
              <Button
                variant="ghost"
                disabled={photoBusy || (busy && !recording)}
                onClick={() =>
                  choosePhotos(
                    true,
                    recording ? (current.current?.id ?? null) : null,
                  )
                }
              >
                <span className="composer-media-icon" aria-hidden="true">
                  <Camera size={20} />
                </span>{" "}
                Take photo
              </Button>
              <Button
                variant="ghost"
                disabled={photoBusy || (busy && !recording)}
                onClick={() =>
                  choosePhotos(
                    false,
                    recording ? (current.current?.id ?? null) : null,
                  )
                }
              >
                <span className="composer-media-icon" aria-hidden="true">
                  <ImagePlus size={20} />
                </span>
                Add photos
              </Button>
              {photoBusy && (
                <div className="photo-upload-progress" role="status">
                  <span>
                    {photoProgress === null
                      ? "Preparing photos…"
                      : photoProgress === 100
                        ? "Upload complete · finalizing…"
                        : `Uploading photos · ${photoProgress}%`}
                  </span>
                  <progress
                    aria-label="Photo upload"
                    max={100}
                    value={photoProgress ?? undefined}
                  />
                </div>
              )}
            </div>
          )}
          {composeMode === "photo" && photoDraft && (
            <div className="photo-composer">
              <PhotoSelection
                files={photoDraft.files}
                disabled={photoBusy}
                onMove={(index, delta) =>
                  setPhotoDraft({
                    ...photoDraft,
                    files: movePhoto(photoDraft.files, index, delta),
                  })
                }
                onRemove={(index) =>
                  setPhotoDraft((previous) =>
                    previous
                      ? {
                          ...previous,
                          files: previous.files.filter(
                            (_, position) => position !== index,
                          ),
                        }
                      : previous,
                  )
                }
              />
              <label className="composer-title-field">
                <span className="composer-field-label">Title (optional)</span>
                <input
                  placeholder="Give today a title…"
                  maxLength={200}
                  value={photoDraft.title}
                  onChange={(e) =>
                    setPhotoDraft({
                      ...photoDraft,
                      title: e.target.value,
                    })
                  }
                />
              </label>
              <label className="composer-content-field">
                <span className="composer-field-label">Text (optional)</span>
                <textarea
                  placeholder="The story behind these photos…"
                  maxLength={200000}
                  value={photoDraft.body}
                  onChange={(e) =>
                    setPhotoDraft({ ...photoDraft, body: e.target.value })
                  }
                />
              </label>
              <TagPicker
                value={composeTags}
                known={knownTags}
                content={`${photoDraft.title} ${photoDraft.body}`}
                onChange={setComposeTags}
                onCreate={tagCatalog.create}
                disabled={photoBusy}
              />
              <ComposerActions>
                <Button
                  disabled={photoBusy || !photoDraft.files.length}
                  onClick={() =>
                    void createPhotoEntry().catch((error: Error) =>
                      setError(error.message),
                    )
                  }
                >
                  Save photo entry
                </Button>
                <Button
                  variant="ghost"
                  disabled={photoBusy}
                  onClick={() => setPhotoDraft(null)}
                >
                  Clear
                </Button>
              </ComposerActions>
            </div>
          )}
        </section>
        {composeMode === "audio" && (
          <p className="practical">
            Keep this tab open while recording or transcribing.
          </p>
        )}
      </EntryComposer>
      {active && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Edit diary entry"
            onKeyDown={(e) => {
              if (e.key === "Escape") setActive(null);
              if (e.key === "Tab") {
                const items = Array.from(
                  e.currentTarget.querySelectorAll<HTMLElement>(
                    "button:not(:disabled),input:not([hidden]),textarea,a[href],summary,audio[controls]",
                  ),
                ).filter((el) => el.getClientRects().length);
                const first = items[0],
                  last = items[items.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                  e.preventDefault();
                  last?.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                  e.preventDefault();
                  first?.focus();
                }
              }
            }}
          >
            <div className="modal-top">
              <span className="eyebrow">
                {new Date(active.createdAt).toLocaleDateString("en", {
                  dateStyle: "long",
                })}
              </span>
              <button
                aria-label="Close entry"
                autoFocus
                onClick={() => {
                  setActive(null);
                  if (mediaUrls.audio) URL.revokeObjectURL(mediaUrls.audio);
                }}
              >
                <X />
              </button>
            </div>
            <label>
              Title
              <input
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <label>
              Entry
              <textarea
                rows={10}
                value={draft.body}
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                placeholder="Entry text"
              />
            </label>
            <TagPicker
              value={draft.tags}
              known={knownTags}
              content={`${draft.title} ${draft.body}`}
              onChange={(tags) => setDraft({ ...draft, tags })}
              onCreate={tagCatalog.create}
              disabled={busy}
            />
            <div className="modal-actions">
              <Button
                disabled={busy}
                onClick={async () => {
                  try {
                    await api(`entries/${active.id}`, "PATCH", {
                      title: draft.title,
                      body: draft.body,
                      tags: draft.tags,
                      photoOrder: draft.photoOrder,
                    });
                    await refresh();
                    setMessage("Changes saved.");
                    setActive(null);
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                Save changes
              </Button>
              {active.kind === "audio" && (
                <Button
                  variant="outline"
                  disabled={busy || !active.transcript}
                  onClick={async () => {
                    if (
                      !confirm(
                        "Replace your current title, text and tags with a fresh version? The original transcript stays safe.",
                      )
                    )
                      return;
                    setBusy(true);
                    try {
                      await api(`entries/${active.id}/generate`, "POST", {
                        force: true,
                      });
                      await refresh();
                      const updated = await api<Entry>(`entries/${active.id}`);
                      await open(updated);
                    } catch (e) {
                      setError((e as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <RefreshCw size={15} />
                  Regenerate
                </Button>
              )}
            </div>
            {active.kind === "audio" && (
              <details>
                <summary>Original transcript</summary>
                <p className="transcript">
                  {active.transcript || "Not transcribed yet."}
                </p>
              </details>
            )}
            <div className="media-actions">
              {active.kind === "audio" && (
                <Button variant="outline" onClick={loadMedia}>
                  <Volume2 size={15} />
                  Load audio
                </Button>
              )}
              <Button
                variant="outline"
                disabled={photoBusy}
                onClick={() => choosePhotos(true, active.id)}
              >
                Take photo
              </Button>
              <Button
                variant="outline"
                disabled={photoBusy}
                onClick={() => choosePhotos(false, active.id)}
              >
                <ImagePlus size={15} />
                Choose photos
              </Button>
              {photoBusy && (
                <div className="photo-upload-progress" role="status">
                  <span>
                    {photoProgress === null
                      ? "Preparing photos…"
                      : photoProgress === 100
                        ? "Upload complete · finalizing…"
                        : `Uploading photos · ${photoProgress}%`}
                  </span>
                  <progress
                    aria-label="Photo upload"
                    max={100}
                    value={photoProgress ?? undefined}
                  />
                </div>
              )}
            </div>
            {mediaUrls.audio && <audio controls src={mediaUrls.audio} />}
            <div className="photos" {...editorPhotoDrag.container}>
              {orderedPhotos(
                active.media.filter((m) => m.kind === "photo" && m.uploaded),
                draft.photoOrder,
              ).map((m, index, photos) => (
                <div
                  key={m.id}
                  className="reorder-photo"
                  data-photo-index={index}
                  data-dragging={editorPhotoDrag.dragging === index}
                >
                  <button {...editorPhotoDrag.handle(index)}>
                    <GripVertical size={18} />
                  </button>
                  <PrivatePhoto entryId={active.id} mediaId={m.id} />
                  <div className="photo-order-actions">
                    <button
                      type="button"
                      disabled={busy || photoBusy || index === 0}
                      aria-label={`Move photo ${index + 1} earlier`}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          photoOrder: movePhoto(photos, index, -1).map(
                            (photo) => photo.id,
                          ),
                        })
                      }
                    >
                      ←
                    </button>
                    <span>
                      {index === 0 ? "Card cover" : `Photo ${index + 1}`}
                    </span>
                    <button
                      type="button"
                      disabled={
                        busy || photoBusy || index === photos.length - 1
                      }
                      aria-label={`Move photo ${index + 1} later`}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          photoOrder: movePhoto(photos, index, 1).map(
                            (photo) => photo.id,
                          ),
                        })
                      }
                    >
                      →
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <Button
              variant="destructive"
              disabled={busy || photoBusy}
              onClick={async () => {
                if (
                  !confirm("Delete this entry and all of its audio and photos?")
                )
                  return;
                setBusy(true);
                try {
                  await api(`entries/${active.id}`, "DELETE");
                  await clearMediaCache(active.id);
                  await local.remove(active.id);
                  setActive(null);
                  await refresh();
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Trash2 size={15} />
              Delete entry & media
            </Button>
          </section>
        </div>
      )}
    </div>
  );
}
