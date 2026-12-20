import { photoOrderSchema } from "@/lib/photo-order";
import { entryTags, handleTags, rememberTags } from "@/lib/tag-catalog";
import { and, asc, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { entries, media, nativeDevices } from "@/lib/schema";
import {
  digest,
  exchangeCode,
  nativeIdentity,
  nativeRateLimit,
  privateJson,
  rotateDevice,
} from "@/lib/native-auth";
import { handleJournal } from "@/lib/journal-api";
export const runtime = "nodejs";
export const maxDuration = 60;
class BodyTooLarge extends Error {}
async function boundedRequest(req: Request) {
  if (!req.body) return req;
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 600_000) {
        await reader.cancel();
        throw new BodyTooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return new Request(req.url, {
    method: req.method,
    headers: req.headers,
    body: Buffer.concat(chunks),
  });
}
async function handle(
  req: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    if (Number(req.headers.get("content-length") || 0) > 600_000)
      return privateJson({ error: "Request too large" }, 413);
    const path = (await context.params).path;
    if (path.length === 1 && path[0] === "exchange" && req.method === "POST") {
      if (!(await nativeRateLimit("exchange", 120)))
        return privateJson({ error: "Try again in a minute" }, 429);
      req = await boundedRequest(req);
      return await exchangeCode(await req.json());
    }
    const identity = await nativeIdentity(req);
    if (!identity) return privateJson({ error: "Sign in again" }, 401);
    if (!(await nativeRateLimit(`device:${identity.id}`, 600)))
      return privateJson({ error: "Try again in a minute" }, 429);
    req = await boundedRequest(req);
    if (path.length === 1 && path[0] === "revoke" && req.method === "POST") {
      await db()
        .update(nativeDevices)
        .set({ revoked: true })
        .where(eq(nativeDevices.id, identity.id));
      return privateJson({ ok: true });
    }
    if (path.length === 1 && path[0] === "rotate" && req.method === "POST")
      return await rotateDevice(identity);
    if (path.length === 1 && path[0] === "identity" && req.method === "GET")
      return privateJson({ email: identity.email, audience: "aj-journal" });
    if (path.length === 1 && path[0] === "snapshot" && req.method === "GET") {
      const after = new URL(req.url).searchParams.get("after");
      if (after) z.string().uuid().parse(after);
      // Repeat the full paged snapshot each sync, including tombstones: no timestamp cursor can miss a late commit.
      const rows = await db()
        .select()
        .from(entries)
        .where(
          and(
            eq(entries.userId, digest(identity.email)),
            after ? gt(entries.id, after) : undefined,
          ),
        )
        .orderBy(asc(entries.id))
        .limit(21);
      const page = rows.slice(0, 20);
      const files = page.length
        ? await db()
            .select()
            .from(media)
            .where(
              inArray(
                media.entryId,
                page.filter((entry) => !entry.deleted).map((entry) => entry.id),
              ),
            )
            .orderBy(asc(media.sequence))
        : [];
      return privateJson({
        entries: page.map((entry) => ({
          ...entry,
          media: files.filter((file) => file.entryId === entry.id),
        })),
        next: rows.length > 20 ? rows[19].id : null,
      });
    }
    if (path.length === 1 && path[0] === "tags") {
      const response = await handleTags(req, digest(identity.email));
      response.headers.set("Cache-Control", "private, no-store");
      return response;
    }
    // Native audio has manual text only. Browser transcription/generation remain untouched.
    if (
      path[0] !== "entries" ||
      path.some((p) =>
        ["generate", "transcription", "transcript", "failure"].includes(p),
      )
    )
      return privateJson({ error: "Not found" }, 404);
    if (path.length === 2 && ["PATCH", "DELETE"].includes(req.method)) {
      const id = z.string().uuid().parse(path[1]);
      const body = z
        .object({
          baseVersion: z.number().int().nonnegative(),
          title: z.string().max(200).optional(),
          body: z.string().max(200000).optional(),
          tags: entryTags.optional(),
          photoOrder: photoOrderSchema.optional(),
        })
        .parse(await req.json());
      const database = db();
      const condition = and(
        eq(entries.id, id),
        eq(entries.userId, digest(identity.email)),
      );
      const [current] = await database.select().from(entries).where(condition);
      if (!current) return privateJson({ error: "Entry not found" }, 404);
      if (req.method === "PATCH") {
        if (current.deleted)
          return privateJson({ error: "Entry deleted", current }, 409);
        const edit = z
          .object({
            title: z.string().max(200),
            body: z.string().max(200000),
            tags: entryTags,
            photoOrder: photoOrderSchema.optional(),
          })
          .parse(body);
        if (edit.photoOrder?.length) {
          const photos = await database
            .select({ id: media.id })
            .from(media)
            .where(and(eq(media.entryId, id), eq(media.kind, "photo")));
          if (
            edit.photoOrder.some(
              (photoId) => !photos.some((photo) => photo.id === photoId),
            )
          )
            return privateJson(
              { error: "Photo does not belong to this entry" },
              400,
            );
        }
        // A lost response can retry the same desired state without creating a conflict copy.
        if (
          current.title === edit.title &&
          current.body === edit.body &&
          JSON.stringify(current.tags) === JSON.stringify(edit.tags) &&
          (edit.photoOrder === undefined ||
            JSON.stringify(current.photoOrder ?? []) ===
              JSON.stringify(edit.photoOrder))
        ) {
          await rememberTags(digest(identity.email), edit.tags);
          return privateJson({
            ok: true,
            nativeVersion: current.nativeVersion,
          });
        }
        const changed = await database
          .update(entries)
          .set({ ...edit, lease: null, leaseUntil: null })
          .where(
            and(
              condition,
              eq(entries.deleted, false),
              eq(entries.nativeVersion, body.baseVersion),
            ),
          )
          .returning();
        if (changed.length)
          await rememberTags(digest(identity.email), [
            ...current.tags,
            ...edit.tags,
          ]);
        return changed.length
          ? privateJson({ ok: true, nativeVersion: changed[0].nativeVersion })
          : privateJson(
              { error: "Entry changed on another device", current },
              409,
            );
      }
      if (!current.deleted) {
        const changed = await database
          .update(entries)
          .set({ deleted: true })
          .where(and(condition, eq(entries.nativeVersion, body.baseVersion)))
          .returning();
        if (!changed.length)
          return privateJson(
            { error: "Entry changed on another device", current },
            409,
          );
      }
      // The existing deletion handler removes private media and preserves the scrubbed UUID tombstone.
    }
    const response = await handleJournal(req, context, {
      user: { email: identity.email },
    });
    if (response.status === 409) {
      const error = (await response.clone().json()).error as string;
      const invalid = [
        "Unsupported media type",
        "Only recordings can contain audio",
        "Recording already finished",
        "Chunk identity conflict",
        "Upload size mismatch",
        "Some photos still need uploading",
        "Some audio is still only saved locally",
        "Media upload incomplete",
      ].some((message) => error?.startsWith(message));
      // Storage/provider failures are retryable; optimistic edit conflicts are returned above.
      return privateJson(
        { error: invalid ? error : "Storage request failed; retry saved work" },
        invalid ? 422 : 503,
      );
    }
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    if (error instanceof BodyTooLarge)
      return privateJson({ error: "Request too large" }, 413);
    if (error instanceof SyntaxError)
      return privateJson({ error: "Invalid JSON" }, 400);
    return privateJson(
      {
        error:
          error instanceof z.ZodError ? "Invalid request" : "Request failed",
      },
      error instanceof z.ZodError ? 400 : 503,
    );
  }
}
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
