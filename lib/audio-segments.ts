/** Android checkpoints have independent WAV headers; MediaRecorder chunks share one container. */
export async function joinAudioSegments(
  blobs: Blob[],
  mime?: string,
): Promise<Blob> {
  if (mime?.split(";")[0] !== "audio/wav" || blobs.length < 2)
    return new Blob(blobs, { type: mime });
  const payloads: Blob[] = [];
  let total = 0;
  let format: Uint8Array | undefined;
  for (const blob of blobs) {
    const header = new Uint8Array(await blob.slice(0, 44).arrayBuffer());
    const view = new DataView(header.buffer);
    const text = (start: number, end: number) =>
      String.fromCharCode(...header.slice(start, end));
    if (
      header.length !== 44 ||
      text(0, 4) !== "RIFF" ||
      text(8, 16) !== "WAVEfmt " ||
      text(36, 40) !== "data" ||
      view.getUint32(16, true) !== 16 ||
      view.getUint16(20, true) !== 1 ||
      view.getUint32(40, true) !== blob.size - 44
    )
      throw new Error("Invalid WAV checkpoint. Original audio is retained.");
    const current = header.slice(20, 36);
    if (format && current.some((value, index) => value !== format![index]))
      throw new Error("WAV checkpoint formats differ.");
    format = current;
    total += blob.size - 44;
    payloads.push(blob.slice(44));
  }
  if (total > 0xffffffff - 36)
    throw new Error("Audio is too large for WAV playback.");
  const header = new Uint8Array(await blobs[0].slice(0, 44).arrayBuffer());
  const view = new DataView(header.buffer);
  view.setUint32(4, total + 36, true);
  view.setUint32(40, total, true);
  return new Blob([header, ...payloads], { type: "audio/wav" });
}
