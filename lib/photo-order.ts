import { z } from "zod";
export const photoOrderSchema = z
  .array(z.string().uuid())
  .max(1000)
  .refine(
    (ids) => new Set(ids).size === ids.length,
    "Photo order contains duplicates",
  );
export function orderedPhotos<T extends { id: string; sequence: number }>(
  photos: T[],
  order: string[] = [],
): T[] {
  const ranks = new Map(order.map((id, index) => [id, index]));
  return [...photos].sort(
    (a, b) =>
      (ranks.get(a.id) ?? order.length) - (ranks.get(b.id) ?? order.length) ||
      a.sequence - b.sequence,
  );
}
export function movePhoto<T>(photos: T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (
    index < 0 ||
    target < 0 ||
    index >= photos.length ||
    target >= photos.length
  )
    return photos;
  const result = [...photos];
  const [item] = result.splice(index, 1);
  result.splice(target, 0, item);
  return result;
}
