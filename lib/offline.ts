let generation = 0;
export const offlineGeneration = () => generation;
const DATA = "diary-offline-data-v1";
export async function cachedData(
  path: string,
  response?: Response,
  epoch = generation,
) {
  try {
    if (epoch !== generation) return;
    const cache = await caches.open(DATA);
    const key = `/__offline-data/${path}`;
    if (response) {
      if (epoch !== generation) return;
      await cache.put(key, response);
      if (epoch !== generation) await cache.delete(key);
      return;
    }
    return await cache.match(key);
  } catch {
    return undefined;
  }
}
export async function clearOfflineData() {
  generation++;
  if (typeof caches === "undefined") return;
  const worker = navigator.serviceWorker?.controller;
  if (worker)
    await new Promise<void>((resolve) => {
      const channel = new MessageChannel();
      const finish = () => {
        channel.port1.close();
        resolve();
      };
      const timeout = setTimeout(finish, 2000);
      channel.port1.onmessage = () => {
        clearTimeout(timeout);
        finish();
      };
      worker.postMessage({ type: "CLEAR_OFFLINE" }, [channel.port2]);
    });
  await Promise.all(
    [DATA, "diary-offline-shell-v1"].map((name) => caches.delete(name)),
  );
}
