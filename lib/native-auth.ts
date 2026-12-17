import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { nativeCodes, nativeDevices } from "@/lib/schema";
import { allowed } from "@/lib/access";

export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const challengeFor = (verifier: string) =>
  createHash("sha256").update(verifier).digest("base64url");
export const connectionSchema = z.object({
  challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  state: z.string().regex(/^[A-Za-z0-9_-]{32,128}$/),
});
export function privateJson(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function nativeIdentity(req: Request) {
  const token = req.headers
    .get("authorization")
    ?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (!token) return null;
  const [device] = await db()
    .select()
    .from(nativeDevices)
    .where(
      and(
        eq(nativeDevices.tokenHash, digest(token)),
        eq(nativeDevices.revoked, false),
        gt(nativeDevices.expiresAt, new Date()),
      ),
    );
  if (!device || !allowed(device.email, process.env.ALLOWED_EMAIL)) return null;
  return device;
}
export async function issueCode(
  email: string,
  challenge: string,
  state: string,
) {
  const code = randomBytes(32).toString("base64url");
  const database = db();
  await database
    .delete(nativeCodes)
    .where(lt(nativeCodes.expiresAt, new Date()));
  await database
    .insert(nativeCodes)
    .values({
      hash: digest(code),
      email,
      challenge,
      state,
      expiresAt: new Date(Date.now() + 5 * 60_000),
    });
  return code;
}
export async function exchangeCode(body: unknown) {
  const { code, verifier, state } = z
    .object({
      code: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
      verifier: z.string().regex(/^[A-Za-z0-9_-]{43,128}$/),
      state: connectionSchema.shape.state,
    })
    .parse(body);
  // DELETE … RETURNING makes authorization codes single use across server instances.
  const [grant] = await db()
    .delete(nativeCodes)
    .where(
      and(
        eq(nativeCodes.hash, digest(code)),
        eq(nativeCodes.challenge, challengeFor(verifier)),
        eq(nativeCodes.state, state),
        gt(nativeCodes.expiresAt, new Date()),
      ),
    )
    .returning();
  if (!grant || !allowed(grant.email, process.env.ALLOWED_EMAIL))
    return privateJson({ error: "Invalid or expired authorization code" }, 401);
  const token = randomBytes(32).toString("base64url");
  const id = randomUUID(),
    expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60_000);
  await db()
    .insert(nativeDevices)
    .values({ id, tokenHash: digest(token), email: grant.email, expiresAt });
  return privateJson({
    token,
    deviceId: id,
    accountId: digest(grant.email.toLowerCase()),
    email: grant.email,
    expiresAt: expiresAt.toISOString(),
    audience: "aj-journal",
  });
}
export async function rotateDevice(
  device: NonNullable<Awaited<ReturnType<typeof nativeIdentity>>>,
) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60_000);
  const changed = await db()
    .update(nativeDevices)
    .set({ tokenHash: digest(token), expiresAt })
    .where(
      and(
        eq(nativeDevices.id, device.id),
        eq(nativeDevices.tokenHash, device.tokenHash),
        eq(nativeDevices.revoked, false),
      ),
    )
    .returning();
  return changed.length
    ? privateJson({ token, expiresAt: expiresAt.toISOString() })
    : privateJson({ error: "Credential already rotated or revoked" }, 401);
}

/** Shared database buckets avoid per-process limits disappearing across serverless instances. */
export async function nativeRateLimit(key: string, maximum: number) {
  const result = await db().execute(sql`
    INSERT INTO native_limits (key, "window", hits) VALUES (${key}, now(), 1)
    ON CONFLICT (key) DO UPDATE SET
      "window" = CASE WHEN native_limits."window" < now() - interval '1 minute' THEN now() ELSE native_limits."window" END,
      hits = CASE WHEN native_limits."window" < now() - interval '1 minute' THEN 1 ELSE native_limits.hits + 1 END
    WHERE native_limits."window" < now() - interval '1 minute' OR native_limits.hits < ${maximum}
    RETURNING hits
  `);
  const rows = "rows" in result ? result.rows : result;
  return rows.length > 0;
}
