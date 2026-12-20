import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "./db";
import { entries, journalTags } from "./schema";
import { cleanTag, tagKey, uniqueTags } from "./tags";
export const tagName = z
  .string()
  .transform(cleanTag)
  .pipe(z.string().min(1).max(60));
export const entryTags = z.array(tagName).max(30).transform(uniqueTags);
export async function rememberTags(owner: string, names: string[]) {
  const values = uniqueTags(names).map((name) => ({
    owner,
    key: tagKey(name),
    name,
  }));
  if (values.length)
    await db().insert(journalTags).values(values).onConflictDoNothing();
}
export async function handleTags(req: Request, owner: string) {
  if (req.method === "POST") {
    const { name } = z.object({ name: tagName }).parse(await req.json());
    await rememberTags(owner, [name]);
    const [tag] = await db()
      .select()
      .from(journalTags)
      .where(
        and(eq(journalTags.owner, owner), eq(journalTags.key, tagKey(name))),
      );
    return Response.json({ name: tag.name });
  }
  if (req.method === "GET") {
    // Import existing and generated entry tags into the durable catalogue as well.
    const saved = await db()
      .select({ tags: entries.tags })
      .from(entries)
      .where(eq(entries.userId, owner));
    await rememberTags(
      owner,
      saved.flatMap((entry) => entry.tags),
    );
    const tags = await db()
      .select()
      .from(journalTags)
      .where(eq(journalTags.owner, owner));
    return Response.json(
      tags.map((tag) => tag.name).sort((a, b) => a.localeCompare(b)),
    );
  }
  return Response.json({ error: "Method not allowed" }, { status: 405 });
}
