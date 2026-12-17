import { handleJournal } from "@/lib/journal-api";
export const runtime = "nodejs";
export const maxDuration = 60;
async function privateResponse(
  req: Request,
  context: Parameters<typeof handleJournal>[1],
) {
  const response = await handleJournal(req, context);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const GET = privateResponse;
export const POST = privateResponse;
export const PATCH = privateResponse;
export const PUT = privateResponse;
export const DELETE = privateResponse;
