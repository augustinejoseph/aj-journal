import { it, expect, vi, beforeEach } from "vitest";
const m = vi.hoisted(() => ({
  api: vi.fn(),
  chunk: vi.fn(),
  chunks: vi.fn(),
  transcribe: vi.fn(),
}));
vi.mock("../lib/api", () => ({ api: m.api }));
vi.mock("../lib/local", () => ({
  local: { chunk: m.chunk, chunks: m.chunks },
}));
vi.mock("../lib/transcription", () => ({ transcribe: m.transcribe }));
import { uploadChunk, syncSession, processEntry } from "../lib/processing";
import type { Entry } from "../lib/schema";
beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
it("does not upload a completed chunk again", async () => {
  m.api.mockResolvedValue({ uploaded: true, url: null });
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  await uploadChunk({
    id: "chunk",
    entryId: "entry",
    sequence: 0,
    kind: "audio",
    blob: new Blob(["audio"], { type: "audio/webm" }),
    uploaded: false,
  });
  expect(fetch).not.toHaveBeenCalled();
  expect(m.chunk).toHaveBeenCalledWith(
    expect.objectContaining({ uploaded: true }),
  );
});
it("keeps local data pending after network failure", async () => {
  m.api.mockResolvedValue({ uploaded: false, url: "https://storage.example" });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("", { status: 503 })),
  );
  await expect(
    uploadChunk({
      id: "chunk",
      entryId: "entry",
      sequence: 0,
      kind: "audio",
      blob: new Blob(["audio"]),
      uploaded: false,
    }),
  ).rejects.toThrow("remains on this device");
  expect(m.chunk).not.toHaveBeenCalled();
});
it("retry only uploads unfinished chunks and seals after upload", async () => {
  m.chunks.mockResolvedValue([{ uploaded: true, sequence: 0 }]);
  m.api.mockResolvedValue({});
  await syncSession({
    id: "entry",
    createdAt: "today",
    stopped: true,
    count: 1,
  });
  expect(m.api.mock.calls.map((c) => c[0])).toEqual([
    "entries",
    "entries/entry/seal",
  ]);
});
it("completed work is skipped", async () => {
  await processEntry(
    { sealed: true, transcription: "complete", writing: "complete" } as Entry,
    vi.fn(),
  );
  expect(m.api).not.toHaveBeenCalled();
  expect(m.transcribe).not.toHaveBeenCalled();
});
it("does not transcribe an unsealed recording", async () => {
  await processEntry({ sealed: false } as Entry, vi.fn());
  expect(m.api).not.toHaveBeenCalled();
});

it("does not duplicate transcription when another device holds the lease", async () => {
  m.api.mockResolvedValue({ token: null });
  await processEntry(
    {
      id: "entry",
      sealed: true,
      transcription: "processing",
      writing: "pending",
    } as Entry,
    vi.fn(),
  );
  expect(m.api).toHaveBeenCalledTimes(1);
  expect(m.transcribe).not.toHaveBeenCalled();
});
it("keeps source intact when transcription fails and releases its lease", async () => {
  m.api.mockImplementation(async (path: string) => {
    if (path.endsWith("/transcription")) return { token: "lease" };
    if (path === "entries/entry") return { media: [] };
    return {};
  });
  m.transcribe.mockRejectedValue(new Error("out of memory"));
  await expect(
    processEntry(
      {
        id: "entry",
        sealed: true,
        transcription: "pending",
        writing: "pending",
      } as Entry,
      vi.fn(),
    ),
  ).rejects.toThrow("out of memory");
  expect(m.api).toHaveBeenCalledWith("entries/entry/failure", "POST", {
    token: "lease",
    error: "out of memory",
  });
  expect(m.api.mock.calls.some((c) => c[0] === "entries/entry/generate")).toBe(
    false,
  );
});

it("explains blocked browser uploads and preserves the local chunk", async () => {
  m.api.mockResolvedValue({ uploaded: false, url: "https://storage.example" });
  vi.stubGlobal("window", {
    location: { origin: "https://journal.ajoseph.dev" },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
  );
  await expect(
    uploadChunk({
      id: "chunk",
      entryId: "entry",
      sequence: 0,
      kind: "audio",
      blob: new Blob(["audio"], { type: "audio/webm" }),
      uploaded: false,
    }),
  ).rejects.toThrow(
    "R2 CORS: allow https://journal.ajoseph.dev with PUT and Content-Type",
  );
  expect(m.chunk).not.toHaveBeenCalled();
});

it("recovers a photo-only entry without sealing or transcribing audio", async () => {
  m.chunks.mockResolvedValue([{ uploaded: true, sequence: 0, kind: "photo" }]);
  m.api.mockResolvedValue({});
  await syncSession({
    id: "photos",
    createdAt: "today",
    stopped: true,
    count: 1,
    kind: "photo",
    title: "My day",
    body: "A walk",
  });
  expect(m.api.mock.calls).toEqual([
    [
      "entries",
      "POST",
      {
        id: "photos",
        createdAt: "today",
        kind: "photo",
        title: "My day",
        body: "A walk",
      },
    ],
    ["entries/photos/photos-complete", "POST", { count: 1 }],
  ]);
  await processEntry(
    {
      kind: "photo",
      sealed: true,
      transcription: "pending",
      writing: "pending",
    } as Entry,
    vi.fn(),
  );
  expect(m.api).toHaveBeenCalledTimes(2);
  expect(m.transcribe).not.toHaveBeenCalled();
});
it("retains photo recovery data when entry creation fails", async () => {
  m.api.mockRejectedValue(new Error("offline"));
  await expect(
    syncSession({
      id: "photos",
      createdAt: "today",
      kind: "photo",
      stopped: true,
      count: 1,
    }),
  ).rejects.toThrow("offline");
  expect(m.chunk).not.toHaveBeenCalled();
  expect(m.api).toHaveBeenCalledWith("entries/photos/upload-failure", "POST", {
    error: "offline",
  });
});

it("coalesces concurrent upload attempts to avoid duplicate R2 PUTs", async () => {
  m.api.mockImplementation(async (path: string) =>
    path.endsWith("/media")
      ? { uploaded: false, url: "https://storage.example" }
      : {},
  );
  const fetch = vi.fn().mockResolvedValue(new Response(""));
  vi.stubGlobal("fetch", fetch);
  const chunk = {
    id: "same",
    entryId: "entry",
    sequence: 0,
    kind: "audio" as const,
    blob: new Blob(["audio"]),
    uploaded: false,
  };
  await Promise.all([uploadChunk(chunk), uploadChunk(chunk)]);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(m.chunk).toHaveBeenCalledTimes(1);
});

it("reports actual uploaded photo bytes", async () => {
  m.api.mockResolvedValue({ uploaded: false, url: "https://storage.example" });
  const progress = vi.fn();
  const xhr = {
    open: vi.fn(),
    setRequestHeader: vi.fn(),
    upload: { onprogress: null as unknown },
    status: 200,
    onload: null as unknown,
    send: vi.fn(() => {
      (xhr.upload.onprogress as (event: unknown) => void)({
        lengthComputable: true,
        loaded: 2,
      });
      expect(progress).toHaveBeenLastCalledWith(2);
      expect(m.chunk).not.toHaveBeenCalled();
      (xhr.onload as () => void)();
    }),
  };
  vi.stubGlobal(
    "XMLHttpRequest",
    class {
      constructor() {
        return xhr;
      }
    },
  );
  await uploadChunk(
    {
      id: "photo",
      entryId: "entry",
      sequence: 0,
      kind: "photo",
      blob: new Blob(["photo"]),
      uploaded: false,
    },
    progress,
  );
  expect(xhr.open).toHaveBeenCalledWith("PUT", "https://storage.example");
  expect(progress).toHaveBeenLastCalledWith(5);
  expect(m.api).toHaveBeenCalledWith("entries/entry/media/photo", "POST", {});
  expect(m.chunk).toHaveBeenCalledWith(
    expect.objectContaining({ uploaded: true }),
  );
});

it("syncs an offline text entry without sealing it as audio", async () => {
  m.api.mockResolvedValue({});
  await syncSession({
    id: "text-entry",
    createdAt: "2026-12-17T00:00:00Z",
    kind: "text",
    stopped: true,
    count: 0,
    title: "Offline day",
    body: "Saved on the train.",
  });
  expect(m.api).toHaveBeenCalledTimes(1);
  expect(m.api).toHaveBeenCalledWith(
    "entries",
    "POST",
    expect.objectContaining({
      id: "text-entry",
      kind: "text",
      body: "Saved on the train.",
    }),
  );
});

it("preserves selected tags when retrying an offline text entry", async () => {
  m.api.mockResolvedValue({});
  await syncSession({
    id: "entry",
    createdAt: "today",
    kind: "text",
    title: "Trip",
    body: "A day away",
    tags: ["Travel"],
    stopped: true,
    count: 0,
  });
  expect(m.api).toHaveBeenCalledWith(
    "entries",
    "POST",
    expect.objectContaining({ tags: ["Travel"] }),
  );
  expect(m.chunks).not.toHaveBeenCalled();
});
