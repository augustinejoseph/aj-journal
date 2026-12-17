import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";
it("serves saved documents offline and never intercepts API or authentication requests", async () => {
  const handlers: Record<string, (event: unknown) => void> = {};
  const match = vi.fn().mockResolvedValue(new Response("saved journal"));
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self: {
      location: { origin: "https://journal.example" },
      addEventListener: (name: string, handler: (event: unknown) => void) => {
        handlers[name] = handler;
      },
    },
    URL,
    caches: { open: async () => ({ match }) },
    fetch: async () => {
      throw new TypeError("offline");
    },
  });
  let response!: Promise<Response>;
  handlers.fetch({
    request: {
      method: "GET",
      mode: "navigate",
      url: "https://journal.example/journal",
    },
    respondWith: (value: Promise<Response>) => {
      response = value;
    },
  });
  expect(await (await response).text()).toBe("saved journal");
  expect(match).toHaveBeenCalledWith("/journal");
  const respondWith = vi.fn();
  for (const path of ["/api/entries", "/api/auth/session", "/demo"]) {
    handlers.fetch({
      request: {
        method: "GET",
        mode: "navigate",
        url: `https://journal.example${path}`,
      },
      respondWith,
    });
  }
  expect(respondWith).not.toHaveBeenCalled();
});
