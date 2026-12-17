import { nativePage, connectionReady } from "@/lib/native-page";
export const runtime = "nodejs";
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code"),
    state = url.searchParams.get("state");
  if (
    !code?.match(/^[A-Za-z0-9_-]{43}$/) ||
    !state?.match(/^[A-Za-z0-9_-]{32,128}$/)
  )
    return nativePage(
      "Invalid connection link",
      "<p>Start sign-in again from the Android app.</p>",
      400,
    );
  return connectionReady(code, state);
}
