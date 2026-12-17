CREATE TABLE "native_codes" (
	"hash" text PRIMARY KEY NOT NULL,
	"challenge" text NOT NULL,
	"state" text NOT NULL,
	"email" text NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "native_devices" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tokenHash" text NOT NULL,
	"email" text NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"revoked" boolean DEFAULT false NOT NULL,
	CONSTRAINT "native_devices_tokenHash_unique" UNIQUE("tokenHash")
);
--> statement-breakpoint
CREATE TABLE "native_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"window" timestamp with time zone NOT NULL,
	"hits" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "nativeVersion" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE FUNCTION bump_journal_native_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.title, NEW.body, NEW.tags, NEW.deleted) IS DISTINCT FROM (OLD.title, OLD.body, OLD.tags, OLD.deleted) THEN
    NEW."nativeVersion" := OLD."nativeVersion" + 1;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER journal_native_version BEFORE UPDATE ON entries FOR EACH ROW EXECUTE FUNCTION bump_journal_native_version();
