import { auth } from "@/auth";
import { allowed } from "@/lib/access";
import {
  connectionSchema,
  issueCode,
  nativeRateLimit,
} from "@/lib/native-auth";
import { nativePage, connectionReady } from "@/lib/native-page";
export const runtime = "nodejs";
export async function GET(req: Request) {
  const session = await auth();
  if (!allowed(session?.user?.email, process.env.ALLOWED_EMAIL)) {
    return Response.redirect(
      new URL(
        `/api/auth/signin?callbackUrl=${encodeURIComponent(req.url)}`,
        req.url,
      ),
    );
  }
  const data = connectionSchema.safeParse(
    Object.fromEntries(new URL(req.url).searchParams),
  );
  if (!data.success)
    return nativePage(
      "Connection request expired",
      "<p>Start sign-in again from the Android app.</p>",
      400,
    );
  // Both values have a strict base64url alphabet; no untrusted HTML is interpolated.
  // A form POST needs a real Origin; no-referrer makes browsers send Origin: null.
  return nativePage(
    "Connect Android",
    `<p>Allow AJ Apps for Android to access your private Journal.</p><ul><li>Read and edit your entries.</li><li>Upload and download photos and recordings.</li></ul><p class="muted">Approve only if you started sign-in in the Android app. This connection lasts 30 days. Signing out in the app revokes it.</p><form data-authorize method="post" action="/native/connect"><input type="hidden" name="challenge" value="${data.data.challenge}"><input type="hidden" name="state" value="${data.data.state}"><div class="actions"><button type="submit" data-idle="Authorize Android app"><span class="spinner" aria-hidden="true"></span><span data-label>Authorize Android app</span></button><a class="secondary" href="/">Cancel</a></div></form><p class="status" role="status" aria-live="polite"></p>`,
    200,
    "same-origin",
  );
}
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return nativePage(
      "Unable to authorize",
      "<p>This request could not be verified. Start sign-in again from the Android app.</p>",
      403,
    );
  const session = await auth();
  if (!allowed(session?.user?.email, process.env.ALLOWED_EMAIL))
    return nativePage(
      "Sign-in required",
      "<p>Sign in as the Journal owner, then start again from the Android app.</p>",
      401,
    );
  const data = connectionSchema.safeParse(
    Object.fromEntries(await req.formData()),
  );
  if (!data.success)
    return nativePage(
      "Invalid connection request",
      "<p>Start sign-in again from the Android app.</p>",
      400,
    );
  if (!(await nativeRateLimit("authorize", 10)))
    return nativePage(
      "Please wait",
      "<p>Too many authorization requests. Try again in a minute.</p>",
      429,
    );
  const code = await issueCode(
    session!.user!.email!.toLowerCase(),
    data.data.challenge,
    data.data.state,
  );
  return connectionReady(code, data.data.state);
}
