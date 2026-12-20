import { beforeEach, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { createHash } from "node:crypto";
const mocks = vi.hoisted(() => ({ auth: vi.fn(), db: vi.fn() }));
vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
import { journalTags } from "@/lib/schema";
import { GET, POST } from "@/app/api/[...path]/route";
const context = { params: Promise.resolve({ path: ["tags"] }) };
const owner = createHash("sha256").update("owner@example.com").digest("hex");
const rows = new Map<string, { owner: string; key: string; name: string }>();
let saved: { tags: string[] }[];
beforeEach(() => {
  vi.resetAllMocks();
  rows.clear();
  saved = [];
  process.env.ALLOWED_EMAIL = "owner@example.com";
  mocks.auth.mockResolvedValue({ user: { email: "owner@example.com" } });
  mocks.db.mockReturnValue({
    select: () => ({
      from: (table: unknown) => ({
        where: (condition: Parameters<PgDialect["sqlToQuery"]>[0]) => {
          const params = new PgDialect().sqlToQuery(condition).params;
          expect(params[0]).toBe(owner);
          return table === journalTags
            ? [...rows.values()].filter(
                (tag) =>
                  tag.owner === params[0] &&
                  (params.length === 1 || tag.key === params[1]),
              )
            : saved;
        },
      }),
    }),
    insert: () => ({
      values: (tags: { owner: string; key: string; name: string }[]) => ({
        onConflictDoNothing: async () => {
          for (const tag of tags)
            if (!rows.has(`${tag.owner}:${tag.key}`))
              rows.set(`${tag.owner}:${tag.key}`, tag);
        },
      }),
    }),
  });
});
const create = (name: string, origin = "https://journal.example") =>
  POST(
    new Request("https://journal.example/api/tags", {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }),
    context,
  );
const list = () =>
  GET(new Request("https://journal.example/api/tags"), context);
it("creates tags idempotently across devices and retains them without any entries", async () => {
  expect(await (await create(" Quiet   moments ")).json()).toEqual({
    name: "Quiet moments",
  });
  expect(await (await create("quiet moments")).json()).toEqual({
    name: "Quiet moments",
  });
  expect(rows.size).toBe(1);
  expect(await (await list()).json()).toEqual(["Quiet moments"]);
});
it("prepopulates saved entry tags and keeps them after entries lose their tags", async () => {
  saved = [{ tags: ["Travel", "travel"] }];
  expect(await (await list()).json()).toEqual(["Travel"]);
  saved = [];
  expect(await (await list()).json()).toEqual(["Travel"]);
  rows.set("other:private", {
    owner: "other",
    key: "private",
    name: "Private",
  });
  expect(await (await list()).json()).toEqual(["Travel"]);
});
it("rejects invalid names and cross-origin creation", async () => {
  expect((await create(" ")).status).toBe(400);
  expect((await create("x".repeat(61))).status).toBe(400);
  expect((await create("Travel", "https://evil.example")).status).toBe(403);
  expect(rows.size).toBe(0);
});
