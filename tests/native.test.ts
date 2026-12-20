import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  db: vi.fn(),
  auth: vi.fn(),
  journal: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/journal-api", () => ({ handleJournal: mocks.journal }));
import {
  challengeFor,
  digest,
  exchangeCode,
  nativeIdentity,
} from "@/lib/native-auth";
import { GET, PATCH, POST } from "@/app/api/native/[...path]/route";
import { GET as connect, POST as authorize } from "@/app/native/connect/route";
const context = (path: string[]) => ({ params: Promise.resolve({ path }) });
const token = "a".repeat(43);
const device = {
  id: "device",
  email: "owner@example.com",
  tokenHash: digest(token),
  revoked: false,
};
const id = "00000000-0000-4000-8000-000000000001";
const setDatabase = (value: object) =>
  mocks.db.mockReturnValue({ execute: async () => [{ hits: 1 }], ...value });
beforeEach(() => {
  vi.resetAllMocks();
  process.env.ALLOWED_EMAIL = "owner@example.com";
});
it("implements the RFC 7636 S256 vector", () => {
  expect(challengeFor("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe(
    "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  );
});
it("does not use browser cookies as native authorization", async () => {
  const response = await GET(
    new Request("https://journal.example/api/native/snapshot", {
      headers: { cookie: "authjs.session-token=browser" },
    }),
    context(["snapshot"]),
  );
  expect(response.status).toBe(401);
  expect(mocks.db).not.toHaveBeenCalled();
  expect(mocks.auth).not.toHaveBeenCalled();
});
it("rejects a malformed bearer credential before a database query", async () => {
  expect(
    await nativeIdentity(
      new Request("https://journal.example", {
        headers: { authorization: "Bearer short" },
      }),
    ),
  ).toBeNull();
  expect(mocks.db).not.toHaveBeenCalled();
});
it("rejects revoked, expired or replayed authorization codes without issuing a device", async () => {
  const insert = vi.fn();
  setDatabase({
    delete: () => ({ where: () => ({ returning: async () => [] }) }),
    insert,
  });
  const response = await exchangeCode({
    code: token,
    verifier: "v".repeat(43),
    state: "s".repeat(43),
  });
  expect(response.status).toBe(401);
  expect(insert).not.toHaveBeenCalled();
});
it("stores only the device token hash after consuming a code", async () => {
  const values = vi.fn().mockResolvedValue(undefined);
  setDatabase({
    delete: () => ({
      where: () => ({ returning: async () => [{ email: device.email }] }),
    }),
    insert: () => ({ values }),
  });
  const response = await exchangeCode({
    code: token,
    verifier: "v".repeat(43),
    state: "s".repeat(43),
  });
  const result = await response.json();
  expect(result.audience).toBe("aj-journal");
  expect(result.token).toHaveLength(43);
  expect(values.mock.calls[0][0].tokenHash).toBe(digest(result.token));
  expect(values.mock.calls[0][0]).not.toHaveProperty("token");
});
it("requires same-origin browser authorization even with a valid owner session", async () => {
  const response = await authorize(
    new Request("https://journal.example/native/connect", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    }),
  );
  expect(response.status).toBe(403);
  expect(mocks.auth).not.toHaveBeenCalled();
});
it("never authorizes a non-owner device", async () => {
  setDatabase({
    select: () => ({
      from: () => ({
        where: async () => [{ ...device, email: "other@example.com" }],
      }),
    }),
  });
  expect(
    await nativeIdentity(
      new Request("https://journal.example", {
        headers: { authorization: `Bearer ${token}` },
      }),
    ),
  ).toBeNull();
});
it("excludes native transcription and AI endpoints", async () => {
  setDatabase({
    select: () => ({ from: () => ({ where: async () => [device] }) }),
  });
  const response = await POST(
    new Request(`https://journal.example/api/native/entries/${id}/generate`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
    }),
    context(["entries", id, "generate"]),
  );
  expect(response.status).toBe(404);
  expect(mocks.journal).not.toHaveBeenCalled();
});
it("retains concurrent web edits when optimistic native update fails", async () => {
  const current = {
    id,
    title: "Web edit",
    body: "Newer",
    tags: [],
    nativeVersion: 2,
    deleted: false,
  };
  const select = vi
    .fn()
    .mockReturnValueOnce({ from: () => ({ where: async () => [device] }) })
    .mockReturnValueOnce({ from: () => ({ where: async () => [current] }) });
  const returning = vi.fn().mockResolvedValue([]);
  setDatabase({
    select,
    update: () => ({ set: () => ({ where: () => ({ returning }) }) }),
  });
  const response = await PATCH(
    new Request(`https://journal.example/api/native/entries/${id}`, {
      method: "PATCH",
      headers: {
        authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        baseVersion: 0,
        title: "Offline edit",
        body: "Older",
        tags: [],
      }),
    }),
    context(["entries", id]),
  );
  expect(response.status).toBe(409);
  expect((await response.json()).current.body).toBe("Newer");
  expect(mocks.journal).not.toHaveBeenCalled();
});
it("acknowledges an identical PATCH retry after a lost response", async () => {
  const current = {
    id,
    title: "Saved",
    body: "Keep",
    tags: [],
    nativeVersion: 3,
    deleted: false,
  };
  const select = vi
    .fn()
    .mockReturnValueOnce({ from: () => ({ where: async () => [device] }) })
    .mockReturnValueOnce({ from: () => ({ where: async () => [current] }) });
  const update = vi.fn();
  setDatabase({ select, update });
  const response = await PATCH(
    new Request(`https://journal.example/api/native/entries/${id}`, {
      method: "PATCH",
      headers: {
        authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        baseVersion: 0,
        title: "Saved",
        body: "Keep",
        tags: [],
      }),
    }),
    context(["entries", id]),
  );
  expect(response.status).toBe(200);
  expect((await response.json()).nativeVersion).toBe(3);
  expect(update).not.toHaveBeenCalled();
});
it("enforces shared device rate limits before invoking domain handlers", async () => {
  setDatabase({
    select: () => ({ from: () => ({ where: async () => [device] }) }),
    execute: async () => [],
  });
  const response = await GET(
    new Request("https://journal.example/api/native/entries", {
      headers: { authorization: `Bearer ${token}` },
    }),
    context(["entries"]),
  );
  expect(response.status).toBe(429);
  expect(mocks.journal).not.toHaveBeenCalled();
});
it("bounds an exchange request even without a Content-Length header", async () => {
  setDatabase({});
  const response = await POST(
    new Request("https://journal.example/api/native/exchange", {
      method: "POST",
      body: "x".repeat(600001),
    }),
    context(["exchange"]),
  );
  expect(response.status).toBe(413);
});
it("pages tombstones and media manifests without per-entry requests", async () => {
  const rows = Array.from({ length: 21 }, (_, index) => ({
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    deleted: index === 1,
    purged: index === 1,
  }));
  const select = vi
    .fn()
    .mockReturnValueOnce({ from: () => ({ where: async () => [device] }) })
    .mockReturnValueOnce({
      from: () => ({
        where: () => ({ orderBy: () => ({ limit: async () => rows }) }),
      }),
    })
    .mockReturnValueOnce({
      from: () => ({
        where: () => ({
          orderBy: async () => [
            { id: "media", entryId: rows[0].id, sequence: 0 },
          ],
        }),
      }),
    });
  setDatabase({ select });
  const response = await GET(
    new Request("https://journal.example/api/native/snapshot", {
      headers: { authorization: `Bearer ${token}` },
    }),
    context(["snapshot"]),
  );
  const page = await response.json();
  expect(page.entries).toHaveLength(20);
  expect(page.next).toBe(rows[19].id);
  expect(page.entries[0].media[0].id).toBe("media");
  expect(page.entries[1].deleted).toBe(true);
  expect(select).toHaveBeenCalledTimes(3);
});

it("keeps a browser form origin while protecting authorization pages from caching and framing", async () => {
  mocks.auth.mockResolvedValue({ user: { email: device.email } });
  const response = await connect(
    new Request(
      `https://journal.example/native/connect?challenge=${token}&state=${token}`,
    ),
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("Referrer-Policy")).toBe("same-origin");
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(response.headers.get("Content-Security-Policy")).toContain(
    "frame-ancestors 'none'",
  );
  expect(response.headers.get("Content-Security-Policy")).toContain(
    "form-action 'self'",
  );
  const body = await response.text();
  const style = body.match(/<style>([\s\S]*?)<\/style>/)![1];
  const { createHash } = await import("node:crypto");
  expect(response.headers.get("Content-Security-Policy")).toContain(
    `style-src 'sha256-${createHash("sha256").update(style).digest("base64")}'`,
  );
  const script = body.match(/<script>([\s\S]*?)<\/script>/)![1];
  expect(response.headers.get("Content-Security-Policy")).toContain(
    `script-src 'sha256-${createHash("sha256").update(script).digest("base64")}'`,
  );
  expect(body).toContain("data-authorize");
  expect(body).toContain('role="status"');
  expect(body).toContain('action="/native/connect"');
  expect(body).toContain('name="challenge" value="' + token + '"');
  expect(body).toContain('name="state" value="' + token + '"');
});
it.each([null, "null", "https://evil.example"])(
  "rejects untrusted browser origin %s before issuing a grant",
  async (origin) => {
    const response = await authorize(
      new Request("https://journal.example/native/connect", {
        method: "POST",
        headers: origin === null ? {} : { origin },
      }),
    );
    expect(response.status).toBe(403);
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.db).not.toHaveBeenCalled();
  },
);
it("authorizes a same-origin owner form and keeps the code off referrers", async () => {
  mocks.auth.mockResolvedValue({ user: { email: device.email } });
  const values = vi.fn().mockResolvedValue(undefined);
  setDatabase({
    delete: () => ({ where: async () => undefined }),
    insert: () => ({ values }),
  });
  const response = await authorize(
    new Request("https://journal.example/native/connect", {
      method: "POST",
      headers: { origin: "https://journal.example" },
      body: new URLSearchParams({ challenge: token, state: token }),
    }),
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
  const body = await response.text();
  expect(body).toContain("Return to Android app");
  expect(body).toContain(`href="intent://journal/native/callback?code=`);
  expect(body).toContain(`&amp;state=${token}#Intent;scheme=ajjournal;end"`);
  expect(body).not.toContain('href="/native/callback');
  expect(body).toContain("<details>");
  expect(values.mock.calls[0][0]).toMatchObject({
    email: device.email,
    challenge: token,
    state: token,
  });
  expect(values.mock.calls[0][0].hash).toHaveLength(64);
});
it("renders the callback with the same private return screen and rejects injected values", async () => {
  const { GET: callback } = await import("@/app/native/callback/route");
  const response = await callback(
    new Request(
      `https://journal.example/native/callback?code=${token}&state=${token}`,
    ),
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
  expect(await response.text()).toContain("Return to Android app");
  const invalid = await callback(
    new Request(
      "https://journal.example/native/callback?code=%3Cimg%20src=x%20onerror=alert(1)%3E&state=bad",
    ),
  );
  expect(invalid.status).toBe(400);
  expect(await invalid.text()).not.toContain("<img");
});

it("protects the native tag catalogue without a bearer token", async () => {
  const response = await GET(
    new Request("https://journal.example/api/native/tags"),
    context(["tags"]),
  );
  expect(response.status).toBe(401);
  expect(mocks.db).not.toHaveBeenCalled();
});
it("downloads the signed-in native owner's reusable tags", async () => {
  const select = vi
    .fn()
    .mockReturnValueOnce({ from: () => ({ where: async () => [device] }) })
    .mockReturnValueOnce({ from: () => ({ where: async () => [] }) })
    .mockReturnValueOnce({
      from: () => ({
        where: async () => [
          { owner: digest(device.email), key: "travel", name: "Travel" },
        ],
      }),
    });
  setDatabase({ select });
  const response = await GET(
    new Request("https://journal.example/api/native/tags", {
      headers: { authorization: `Bearer ${token}` },
    }),
    context(["tags"]),
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(["Travel"]);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
});

it("rejects reordering photos that belong to another entry", async () => {
  const photo = "00000000-0000-4000-8000-000000000002";
  const select = vi
    .fn()
    .mockReturnValueOnce({ from: () => ({ where: async () => [device] }) })
    .mockReturnValueOnce({
      from: () => ({
        where: async () => [
          {
            id,
            title: "Saved",
            body: "Keep",
            tags: [],
            deleted: false,
            nativeVersion: 0,
            photoOrder: [],
          },
        ],
      }),
    })
    .mockReturnValueOnce({ from: () => ({ where: async () => [] }) });
  const update = vi.fn();
  setDatabase({ select, update });
  const response = await PATCH(
    new Request(`https://journal.example/api/native/entries/${id}`, {
      method: "PATCH",
      headers: {
        authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        baseVersion: 0,
        title: "Saved",
        body: "Keep",
        tags: [],
        photoOrder: [photo],
      }),
    }),
    context(["entries", id]),
  );
  expect(response.status).toBe(400);
  expect(update).not.toHaveBeenCalled();
});
it("saves a photo reorder with the same optimistic version check as text edits", async () => {
  const photo = "00000000-0000-4000-8000-000000000002";
  const select = vi
    .fn()
    .mockReturnValueOnce({ from: () => ({ where: async () => [device] }) })
    .mockReturnValueOnce({
      from: () => ({
        where: async () => [
          {
            id,
            title: "Saved",
            body: "Keep",
            tags: [],
            deleted: false,
            nativeVersion: 0,
            photoOrder: [],
          },
        ],
      }),
    })
    .mockReturnValueOnce({
      from: () => ({ where: async () => [{ id: photo }] }),
    });
  const set = vi
    .fn()
    .mockReturnValue({
      where: () => ({ returning: async () => [{ nativeVersion: 1 }] }),
    });
  setDatabase({ select, update: () => ({ set }) });
  const response = await PATCH(
    new Request(`https://journal.example/api/native/entries/${id}`, {
      method: "PATCH",
      headers: {
        authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        baseVersion: 0,
        title: "Saved",
        body: "Keep",
        tags: [],
        photoOrder: [photo],
      }),
    }),
    context(["entries", id]),
  );
  expect(response.status).toBe(200);
  expect((await response.json()).nativeVersion).toBe(1);
  expect(set).toHaveBeenCalledWith(
    expect.objectContaining({ photoOrder: [photo] }),
  );
});
