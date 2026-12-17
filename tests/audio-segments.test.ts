import { expect, it } from "vitest";
import { joinAudioSegments } from "@/lib/audio-segments";
function wav(payload: number[]) {
  const header = new Uint8Array(44),
    view = new DataView(header.buffer);
  header.set(new TextEncoder().encode("RIFF"));
  header.set(new TextEncoder().encode("WAVEfmt "), 8);
  header.set(new TextEncoder().encode("data"), 36);
  view.setUint32(4, payload.length + 36, true);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(40, payload.length, true);
  return new Blob([header, new Uint8Array(payload)], { type: "audio/wav" });
}
it("joins Android WAV checkpoints into one playable container", async () => {
  const result = await joinAudioSegments(
    [wav([1, 2]), wav([3, 4])],
    "audio/wav",
  );
  expect(result.size).toBe(48);
  const bytes = new Uint8Array(await result.arrayBuffer());
  expect([...bytes.slice(44)]).toEqual([1, 2, 3, 4]);
  expect(new DataView(bytes.buffer).getUint32(40, true)).toBe(4);
});
it("keeps existing browser container chunks byte-for-byte", async () => {
  const result = await joinAudioSegments(
    [new Blob(["header"]), new Blob(["continuation"])],
    "audio/webm;codecs=opus",
  );
  expect(await result.text()).toBe("headercontinuation");
});
it("rejects truncated WAV checkpoints instead of silently dropping audio", async () => {
  await expect(
    joinAudioSegments([wav([1, 2]), new Blob(["incomplete"])], "audio/wav"),
  ).rejects.toThrow("Invalid WAV checkpoint");
});
