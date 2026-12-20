export const cleanTag = (value: string) => value.trim().replace(/\s+/gu, " ");
export const tagKey = (value: string) => cleanTag(value).toLowerCase();
export function uniqueTags(values: string[]) {
  const tags = new Map<string, string>();
  for (const value of values) {
    const name = cleanTag(value);
    if (name && !tags.has(tagKey(name))) tags.set(tagKey(name), name);
  }
  return [...tags.values()];
}

// Short queries use literal matches; longer queries also tolerate typos and initials.
export function tagScore(name: string, query: string): number {
  const tag = tagKey(name),
    text = tagKey(query);
  if (!text) return 1;
  if (tag === text) return 100;
  if (tag.startsWith(text)) return 90;
  if (tag.includes(text)) return 80;
  if (text.length < 3) return 0;
  let index = 0;
  for (const letter of tag) if (letter === text[index]) index++;
  if (index === text.length) return 50;
  if (text.length < 4 || Math.abs(tag.length - text.length) > 2) return 0;
  let row = Array.from({ length: text.length + 1 }, (_, i) => i);
  for (let i = 0; i < tag.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < text.length; j++)
      next.push(
        Math.min(
          next[j] + 1,
          row[j + 1] + 1,
          row[j] + (tag[i] === text[j] ? 0 : 1),
        ),
      );
    row = next;
  }
  const distance = row[text.length];
  return distance <= (text.length >= 7 ? 2 : 1) ? 40 - distance : 0;
}
export function tagSuggestions(
  known: string[],
  selected: string[],
  query: string,
  content: string,
) {
  const keys = new Set(selected.map(tagKey));
  const text = tagKey(content);
  const words = [...new Set(text.match(/[\p{L}\p{N}]+/gu) ?? [])];
  const contextScore = (name: string) => {
    if (text.includes(tagKey(name))) return 100;
    let score = 0;
    for (const word of words) score = Math.max(score, tagScore(name, word));
    return score;
  };
  return uniqueTags(known)
    .filter((name) => !keys.has(tagKey(name)))
    .map((name) => ({
      name,
      score: query.trim() ? tagScore(name, query) : contextScore(name),
    }))
    .filter(({ score }) => !query.trim() || score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .map(({ name }) => name);
}
