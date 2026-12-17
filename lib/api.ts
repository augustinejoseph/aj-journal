import { cachedData, offlineGeneration } from "./offline";
export async function api<T = unknown>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const epoch = offlineGeneration();
  const cacheable =
    method === "GET" &&
    (path === "entries" ||
      path === "entries/photos" ||
      /^entries\/[^/]+$/.test(path));
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch (error) {
    const cached = cacheable && (await cachedData(path, undefined, epoch));
    if (cached) return cached.json();
    throw error;
  }
  if (response.ok && cacheable) await cachedData(path, response.clone(), epoch);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}
