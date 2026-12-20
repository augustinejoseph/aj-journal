"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { local } from "@/lib/local";
import { cleanTag, tagKey } from "@/lib/tags";

export function useTagCatalog(
  owner: string,
  onError: (message: string) => void,
) {
  const [tags, setTags] = useState<string[]>([]);
  const syncing = useRef<Promise<void> | null>(null);
  const sync = useCallback(() => {
    if (syncing.current) return syncing.current;
    syncing.current = syncTagCatalog(owner)
      .then(setTags)
      .finally(() => {
        syncing.current = null;
      });
    return syncing.current;
  }, [owner]);
  useEffect(() => {
    let cancelled = false;
    void local
      .tags(owner)
      .then((rows) => {
        if (!cancelled) setTags(rows.map((tag) => tag.name));
      })
      .catch((error: Error) => onError(error.message));
    const retry = () => {
      void sync().catch((error: Error) => {
        if (!cancelled && !(error instanceof TypeError))
          onError(`Tag sync: ${error.message}. Saved tags will retry.`);
      });
    };
    retry();
    window.addEventListener("online", retry);
    const timer = setInterval(retry, 60000);
    return () => {
      cancelled = true;
      window.removeEventListener("online", retry);
      clearInterval(timer);
    };
  }, [owner, sync, onError]);
  const create = async (value: string) => {
    const name = cleanTag(value);
    if (!name || name.length > 60)
      throw new Error("Use a tag of 1–60 characters.");
    const existing = (await local.tags(owner)).find(
      (tag) => tagKey(tag.name) === tagKey(name),
    );
    if (existing) return existing.name;
    await local.tag({
      id: `${owner}:${tagKey(name)}`,
      owner,
      name,
      pending: true,
    });
    setTags((previous) => [...previous, name]);
    void sync().catch((error: Error) => {
      if (!(error instanceof TypeError))
        onError(`Tag sync: ${error.message}. Saved tags will retry.`);
    });
    return name;
  };
  return { tags, create, sync };
}

export async function syncTagCatalog(owner: string): Promise<string[]> {
  for (const tag of await local.tags(owner)) {
    if (!tag.pending) continue;
    const result = await api<{ name: string }>("tags", "POST", {
      name: tag.name,
    });
    await local.tag({ ...tag, name: result.name, pending: false });
  }
  const remote = await api<string[]>("tags");
  for (const name of remote)
    await local.tag({
      id: `${owner}:${tagKey(name)}`,
      owner,
      name,
      pending: false,
    });
  return (await local.tags(owner)).map((tag) => tag.name);
}
