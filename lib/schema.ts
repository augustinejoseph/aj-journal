import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/pg-core";
export const users = pgTable("users", {
  id: text().primaryKey(),
  email: text().notNull().unique(),
  googleId: text().unique(),
  name: text(),
  image: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
export const entries = pgTable("entries", {
  id: uuid().primaryKey(),
  userId: text().references(() => users.id),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  kind: text().$type<"audio" | "photo" | "text">().notNull().default("audio"),
  nativeVersion: integer().notNull().default(0),
  title: text().notNull().default("Untitled recording"),
  body: text().notNull().default(""),
  transcript: text().notNull().default(""),
  tags: jsonb().$type<string[]>().notNull().default([]),
  photoOrder: jsonb().$type<string[]>().notNull().default([]),
  upload: text().notNull().default("pending"),
  transcription: text().notNull().default("pending"),
  writing: text().notNull().default("pending"),
  transcriptionLease: uuid(),
  transcriptionLeaseUntil: timestamp({ withTimezone: true }),
  error: text(),
  sealed: boolean().notNull().default(false),
  deleted: boolean().notNull().default(false),
  purged: boolean().notNull().default(false),
  lease: uuid(),
  leaseUntil: timestamp({ withTimezone: true }),
});
export const media = pgTable(
  "media",
  {
    id: uuid().primaryKey(),
    entryId: uuid()
      .notNull()
      .references(() => entries.id, { onDelete: "cascade" }),
    kind: text().notNull(),
    sequence: integer().notNull(),
    key: text().notNull(),
    mime: text().notNull(),
    size: integer().notNull(),
    uploaded: boolean().notNull().default(false),
    uploadExpiresAt: timestamp({ withTimezone: true }),
  },
  (t) => [uniqueIndex("media_order").on(t.entryId, t.kind, t.sequence)],
);
export const settings = pgTable("settings", {
  id: integer().primaryKey(),
  model: text().notNull(),
});
export type Entry = typeof entries.$inferSelect;
export type Media = typeof media.$inferSelect;

// Native device credentials are opaque, scoped to Journal and stored only as hashes.
export const nativeCodes = pgTable("native_codes", {
  hash: text().primaryKey(),
  challenge: text().notNull(),
  state: text().notNull(),
  email: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
});
export const nativeDevices = pgTable("native_devices", {
  id: uuid().primaryKey(),
  tokenHash: text().notNull().unique(),
  email: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  revoked: boolean().notNull().default(false),
});

export const nativeLimits = pgTable("native_limits", {
  key: text().primaryKey(),
  window: timestamp({ withTimezone: true }).notNull(),
  hits: integer().notNull(),
});

export const journalTags = pgTable(
  "journal_tags",
  {
    owner: text().notNull(),
    key: text().notNull(),
    name: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.key] })],
);
