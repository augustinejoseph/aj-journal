export const runtime = "nodejs";
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code"),
    state = url.searchParams.get("state");
  if (
    !code?.match(/^[A-Za-z0-9_-]{43}$/) ||
    !state?.match(/^[A-Za-z0-9_-]{32,128}$/)
  )
    return new Response("Invalid callback", { status: 400 });
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><title>Return to AJ Journal</title><body><h1>Return to AJ Journal for Android</h1><p>If Android did not open the app, enable Open supported links in its app settings, then open this link again. You can also paste this single-use code into the app:</p><p><code>${code}</code></p></body></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
      },
    },
  );
}
