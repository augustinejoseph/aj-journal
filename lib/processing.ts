import { joinAudioSegments } from "./audio-segments";
import { mediaBlob } from "./media-cache";
import { api } from "./api";
import { local, LocalSession, LocalChunk } from "./local";
import { Entry, Media } from "./schema";
import { transcribe } from "./transcription";
const uploads = new Map<string, Promise<void>>();
export function uploadChunk(
  c: LocalChunk,
  onProgress?: (bytes: number) => void,
): Promise<void> {
  const existing = uploads.get(c.id);
  if (existing) return existing.then(() => onProgress?.(c.blob.size));
  const request = performUpload(c, onProgress);
  uploads.set(c.id, request);
  void request
    .finally(() => {
      if (uploads.get(c.id) === request) uploads.delete(c.id);
    })
    .catch(() => {});
  return request;
}
async function performUpload(
  c: LocalChunk,
  onProgress?: (bytes: number) => void,
) {
  const result = await api<{ url: string | null; uploaded: boolean }>(
    `entries/${c.entryId}/media`,
    "POST",
    {
      id: c.id,
      kind: c.kind,
      sequence: c.sequence,
      mime: c.blob.type,
      size: c.blob.size,
    },
  );
  if (!result.uploaded) {
    let response: Response;
    try {
      response = onProgress
        ? await new Promise<Response>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open("PUT", result.url!);
            xhr.setRequestHeader("Content-Type", c.blob.type);
            xhr.upload.onprogress = (event) => {
              if (event.lengthComputable)
                onProgress(Math.min(c.blob.size, event.loaded));
            };
            xhr.onload = () =>
              resolve(new Response(null, { status: xhr.status }));
            xhr.onerror = () => reject(new Error("Upload failed"));
            xhr.onabort = () => reject(new Error("Upload aborted"));
            xhr.send(c.blob);
          })
        : await fetch(result.url!, {
            method: "PUT",
            body: c.blob,
            headers: { "Content-Type": c.blob.type },
          });
    } catch {
      throw new Error(
        `Cloud upload could not connect. Check your connection and R2 CORS: allow ${window.location.origin} with PUT and Content-Type. Media remains on this device.`,
      );
    }
    if (!response.ok)
      throw new Error("Upload interrupted. Media remains on this device.");
    await api(`entries/${c.entryId}/media/${c.id}`, "POST", {});
  }
  await local.chunk({ ...c, uploaded: true });
  onProgress?.(c.blob.size);
}
export async function syncSession(s: LocalSession) {
  try {
    await api("entries", "POST", {
      id: s.id,
      createdAt: s.createdAt,
      kind: s.kind ?? "audio",
      title: s.title,
      body: s.body,
      tags: s.tags,
    });
    if (s.kind === "text") return;
    const chunks = await local.chunks(s.id);
    for (const c of chunks.sort((a, b) => a.sequence - b.sequence)) {
      if (!c.uploaded) await uploadChunk(c);
    }
    if (s.stopped && s.kind === "photo")
      await api(`entries/${s.id}/photos-complete`, "POST", {
        count: chunks.filter((c) => c.kind === "photo").length,
      });
    else if (s.stopped)
      await api(`entries/${s.id}/seal`, "POST", { count: s.count });
  } catch (error) {
    await api(`entries/${s.id}/upload-failure`, "POST", {
      error:
        error instanceof Error
          ? error.message
          : "Upload failed. Retry from the recording device.",
    }).catch(() => {});
    throw error;
  }
}
export async function processEntry(
  entry: Entry,
  progress: (s: string) => void,
) {
  if (!entry.sealed || entry.kind === "photo" || entry.kind === "text") return;
  if (entry.transcription !== "complete") {
    const { token } = await api<{ token: string | null }>(
      `entries/${entry.id}/transcription`,
      "POST",
      {},
    );
    if (!token) {
      progress(
        "This recording is already being transcribed in another tab or device.",
      );
      return;
    }
    const heartbeat = setInterval(() => {
      api(`entries/${entry.id}/transcription`, "PUT", { token }).catch(
        () => {},
      );
    }, 30000);
    try {
      const detail = await api<Entry & { media: Media[] }>(
        `entries/${entry.id}`,
      );
      const chunks = detail.media
        .filter((m) => m.kind === "audio")
        .sort((a, b) => a.sequence - b.sequence);
      const blobs: Blob[] = [];
      for (const chunk of chunks) {
        blobs.push(await mediaBlob(entry.id, chunk.id));
      }
      progress("Preparing audio…");
      const transcript = await transcribe(
        await joinAudioSegments(blobs, chunks[0]?.mime),
        progress,
      );
      if (!transcript.trim())
        throw new Error("No speech detected. Audio is preserved for retry.");
      await api(`entries/${entry.id}/transcript`, "POST", {
        transcript,
        token,
      });
    } catch (error) {
      await api(`entries/${entry.id}/failure`, "POST", {
        token,
        error: error instanceof Error ? error.message : "Transcription failed",
      }).catch(() => {});
      throw error;
    } finally {
      clearInterval(heartbeat);
    }
  }
  if (entry.writing !== "complete") {
    progress("Writing your diary entry…");
    await api(`entries/${entry.id}/generate`, "POST", {});
  }
}
export async function exclusive<T>(fn: () => Promise<T>) {
  if (navigator.locks)
    return navigator.locks.request(
      "diary-processing",
      { ifAvailable: true },
      (lock) => (lock ? fn() : Promise.resolve(undefined)),
    );
  return fn();
}
