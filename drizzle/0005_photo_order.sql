ALTER TABLE "entries" ADD COLUMN "photoOrder" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION bump_journal_native_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.title, NEW.body, NEW.tags, NEW.deleted, NEW."photoOrder") IS DISTINCT FROM (OLD.title, OLD.body, OLD.tags, OLD.deleted, OLD."photoOrder") THEN
    NEW."nativeVersion" := OLD."nativeVersion" + 1;
  END IF;
  RETURN NEW;
END;
$$;
