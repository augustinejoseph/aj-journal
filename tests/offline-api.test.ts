import { afterEach, expect, it, vi } from "vitest";
const saved = vi.hoisted(() => vi.fn());
vi.mock("../lib/offline", () => ({
  cachedData: saved,
  offlineGeneration: () => 0,
}));
import { api } from "../lib/api";
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
it("persists journal responses and reads them during a network outage", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json([{ id: "one" }])),
  );
  await expect(api("entries")).resolves.toEqual([{ id: "one" }]);
  expect(saved).toHaveBeenCalledWith("entries", expect.any(Response), 0);
  saved.mockResolvedValue(Response.json([{ id: "one" }]));
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
  await expect(api("entries")).resolves.toEqual([{ id: "one" }]);
});
it("never falls back to saved content after an authorization denial", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json({ error: "Unauthorized" }, { status: 401 }),
      ),
  );
  await expect(api("entries")).rejects.toThrow("Unauthorized");
  expect(saved).not.toHaveBeenCalled();
});
it("does not replay cached mutations or signed media URLs offline", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
  await expect(api("entries/one", "PATCH", { title: "new" })).rejects.toThrow(
    "offline",
  );
  await expect(api("entries/one/media/two")).rejects.toThrow("offline");
  expect(saved).not.toHaveBeenCalled();
});
