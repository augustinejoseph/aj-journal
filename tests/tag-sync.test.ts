import { beforeEach, expect, it, vi } from "vitest";
import type { LocalTag } from "@/lib/local";
const mocks = vi.hoisted(() => ({
  api: vi.fn(),
  rows: new Map<string, LocalTag>(),
}));
vi.mock("@/lib/api", () => ({ api: mocks.api }));
vi.mock("@/lib/local", () => ({
  local: {
    tags: async (owner: string) =>
      [...mocks.rows.values()].filter((tag) => tag.owner === owner),
    tag: async (tag: LocalTag) => {
      mocks.rows.set(tag.id, tag);
    },
  },
}));
import { syncTagCatalog } from "@/components/use-tag-catalog";
beforeEach(() => {
  mocks.rows.clear();
  vi.resetAllMocks();
});
it("retains offline tags for retry, merges remote tags and never removes unused tags", async () => {
  mocks.rows.set("owner:travel", {
    id: "owner:travel",
    owner: "owner",
    name: "Travel",
    pending: true,
  });
  mocks.rows.set("other:private", {
    id: "other:private",
    owner: "other",
    name: "Private",
    pending: true,
  });
  mocks.api.mockRejectedValue(new TypeError("offline"));
  await expect(syncTagCatalog("owner")).rejects.toThrow("offline");
  expect(mocks.rows.get("owner:travel")?.pending).toBe(true);
  mocks.api.mockImplementation(async (_path, method) =>
    method === "POST" ? { name: "travel" } : ["travel", "Family"],
  );
  expect(await syncTagCatalog("owner")).toEqual(["travel", "Family"]);
  expect(mocks.rows.get("owner:travel")?.pending).toBe(false);
  expect(mocks.rows.get("other:private")?.pending).toBe(true);
  mocks.api.mockClear().mockResolvedValue([]);
  expect(await syncTagCatalog("owner")).toEqual(["travel", "Family"]);
  expect(mocks.api).toHaveBeenCalledTimes(1);
});
it("keeps a tag created during a download pending until the next sync", async () => {
  mocks.api.mockImplementationOnce(async () => {
    mocks.rows.set("owner:new", {
      id: "owner:new",
      owner: "owner",
      name: "New",
      pending: true,
    });
    return ["Work"];
  });
  expect(await syncTagCatalog("owner")).toEqual(["New", "Work"]);
  expect(mocks.rows.get("owner:new")?.pending).toBe(true);
  mocks.api.mockImplementation(async (_path, method) =>
    method === "POST" ? { name: "New" } : ["New", "Work"],
  );
  await syncTagCatalog("owner");
  expect(mocks.rows.get("owner:new")?.pending).toBe(false);
});
