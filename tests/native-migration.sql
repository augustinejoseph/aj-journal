-- Run in an isolated database after migrations 0000–0003. Never against production.
DO $$
DECLARE changed integer;
BEGIN
  INSERT INTO users (id, email) VALUES ('migration-test', 'migration-test@example.com');
  INSERT INTO entries (id, "userId", title, body) VALUES ('00000000-0000-4000-8000-000000000001', 'migration-test', 'Original', 'Saved body');
  UPDATE entries SET body = 'Web edit' WHERE id = '00000000-0000-4000-8000-000000000001';
  IF (SELECT "nativeVersion" FROM entries WHERE id = '00000000-0000-4000-8000-000000000001') <> 1 THEN RAISE EXCEPTION 'Web edit did not bump version'; END IF;
  UPDATE entries SET body = 'Stale native edit' WHERE id = '00000000-0000-4000-8000-000000000001' AND "nativeVersion" = 0;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 0 THEN RAISE EXCEPTION 'Stale edit overwrote web edit'; END IF;
  UPDATE entries SET upload = 'complete' WHERE id = '00000000-0000-4000-8000-000000000001';
  IF (SELECT "nativeVersion" FROM entries WHERE id = '00000000-0000-4000-8000-000000000001') <> 1 THEN RAISE EXCEPTION 'Upload changed content version'; END IF;
  UPDATE entries SET deleted = true WHERE id = '00000000-0000-4000-8000-000000000001';
  IF (SELECT "nativeVersion" FROM entries WHERE id = '00000000-0000-4000-8000-000000000001') <> 2 THEN RAISE EXCEPTION 'Deletion did not bump version'; END IF;

  INSERT INTO native_codes (hash, challenge, state, email, "expiresAt") VALUES ('test-code', 'correct', 'state', 'migration-test@example.com', now() + interval '5 minutes');
  DELETE FROM native_codes WHERE hash = 'test-code' AND challenge = 'wrong';
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 0 THEN RAISE EXCEPTION 'Wrong PKCE consumed code'; END IF;
  DELETE FROM native_codes WHERE hash = 'test-code' AND challenge = 'correct' AND state = 'state' AND "expiresAt" > now();
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN RAISE EXCEPTION 'Valid code not consumed'; END IF;
  DELETE FROM native_codes WHERE hash = 'test-code';
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 0 THEN RAISE EXCEPTION 'Code replay succeeded'; END IF;

  INSERT INTO native_devices (id, "tokenHash", email, "expiresAt") VALUES ('00000000-0000-4000-8000-000000000002', 'old-token', 'migration-test@example.com', now() + interval '30 days');
  UPDATE native_devices SET "tokenHash" = 'new-token' WHERE "tokenHash" = 'old-token' AND revoked = false;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN RAISE EXCEPTION 'Rotation failed'; END IF;
  UPDATE native_devices SET "tokenHash" = 'replayed-token' WHERE "tokenHash" = 'old-token' AND revoked = false;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 0 THEN RAISE EXCEPTION 'Rotated credential replay succeeded'; END IF;
END $$;
