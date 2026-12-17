import { auth } from "@/auth";
import { allowed } from "@/lib/access";
import {
  connectionSchema,
  issueCode,
  nativeRateLimit,
} from "@/lib/native-auth";
export const runtime = "nodejs";
function html(body: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Connect AJ Journal</title><body><main><h1>Connect AJ Journal for Android</h1>${body}</main></body></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      },
    },
  );
}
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
    return html(
      "<p>Invalid connection request. Start again from the Android app.</p>",
      400,
    );
  // Both values have a strict base64url alphabet; no untrusted HTML is interpolated.
  return html(
    `<p>Allow the Android app to read and change your private Journal, including entries and media. Approve only if you started this request in your app.</p><p>The connection lasts 30 days. Signing out on Android revokes it.</p><form method="post"><input type="hidden" name="challenge" value="${data.data.challenge}"><input type="hidden" name="state" value="${data.data.state}"><button type="submit">Authorize Android app</button></form>`,
  );
}
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return html("<p>Invalid origin.</p>", 403);
  const session = await auth();
  if (!allowed(session?.user?.email, process.env.ALLOWED_EMAIL))
    return html("<p>Sign in as the Journal owner first.</p>", 401);
  const data = connectionSchema.safeParse(
    Object.fromEntries(await req.formData()),
  );
  if (!data.success) return html("<p>Invalid request.</p>", 400);
  if (!(await nativeRateLimit("authorize", 10)))
    return html(
      "<p>Too many authorization requests. Try again in a minute.</p>",
      429,
    );
  const code = await issueCode(
    session!.user!.email!.toLowerCase(),
    data.data.challenge,
    data.data.state,
  );
  return html(
    `<p>Copy this single-use code into the Android app that opened this page. It expires in five minutes. Never send it to anyone.</p><p><code>${code}</code></p><p><a href="/native/callback?code=${code}&amp;state=${data.data.state}">Return to Android app</a></p><p>You can close this page after connecting.</p>`,
  );
}
