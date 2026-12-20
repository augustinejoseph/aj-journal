-- Run only in an isolated database after migrations 0000-0005.
BEGIN;
DO $$
DECLARE changed integer;
BEGIN
  INSERT INTO users (id, email) VALUES ('photo-order-test', 'photo-order-test@example.com');
  INSERT INTO entries (id, "userId", title, body) VALUES ('00000000-0000-4000-8000-000000000001', 'photo-order-test', 'Photos', 'Saved text');
  UPDATE entries SET "photoOrder" = '["00000000-0000-4000-8000-000000000002"]'::jsonb WHERE id = '00000000-0000-4000-8000-000000000001';
  IF (SELECT "nativeVersion" FROM entries WHERE id = '00000000-0000-4000-8000-000000000001') <> 1 THEN RAISE EXCEPTION 'Reorder did not advance version'; END IF;
  UPDATE entries SET body = 'Stale edit' WHERE id = '00000000-0000-4000-8000-000000000001' AND "nativeVersion" = 0;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 0 THEN RAISE EXCEPTION 'Stale edit overwrote reorder'; END IF;
  UPDATE entries SET "photoOrder" = '["00000000-0000-4000-8000-000000000002"]'::jsonb WHERE id = '00000000-0000-4000-8000-000000000001';
  IF (SELECT "nativeVersion" FROM entries WHERE id = '00000000-0000-4000-8000-000000000001') <> 1 THEN RAISE EXCEPTION 'Unchanged order advanced version'; END IF;
  UPDATE entries SET title = 'Changed' WHERE id = '00000000-0000-4000-8000-000000000001';
  IF (SELECT "nativeVersion" FROM entries WHERE id = '00000000-0000-4000-8000-000000000001') <> 2 THEN RAISE EXCEPTION 'Text version tracking regressed'; END IF;
END $$;
ROLLBACK;
