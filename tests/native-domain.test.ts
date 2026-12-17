import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ auth: vi.fn(), db: vi.fn() }));
vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
import { handleJournal } from "@/lib/journal-api";
const id = "00000000-0000-4000-8000-000000000001";
const native = { user: { email: "owner@example.com" } };
beforeEach(() => {
  vi.resetAllMocks();
  process.env.ALLOWED_EMAIL = native.user.email;
});
it.each(["GET", "DELETE"])(
  "does not expose another account's entry through native %s",
  async (method) => {
    mocks.db.mockReturnValue({
      select: () => ({
        from: () => ({
          where: async () => [{ id, userId: "other-owner", deleted: false }],
        }),
      }),
    });
    const response = await handleJournal(
      new Request(`https://journal.example/api/native/entries/${id}`, {
        method,
      }),
      { params: Promise.resolve({ path: ["entries", id] }) },
      native,
    );
    expect(response.status).toBe(404);
    expect(mocks.auth).not.toHaveBeenCalled();
  },
);
it("does not reuse another account's UUID during native creation", async () => {
  const insert = vi.fn();
  mocks.db.mockReturnValue({
    select: () => ({
      from: () => ({
        where: async () => [{ id, userId: "other-owner", deleted: false }],
      }),
    }),
    insert,
  });
  const response = await handleJournal(
    new Request("https://journal.example/api/native/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, kind: "text", body: "Native text" }),
    }),
    { params: Promise.resolve({ path: ["entries"] }) },
    native,
  );
  expect(response.status).toBe(404);
  expect(insert).not.toHaveBeenCalled();
});
