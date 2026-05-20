const MAX_CHUNK_LENGTH = 1600;
const OVERLAP_LENGTH = 220;

export function chunkText(text: string) {
  const normalized = text
    .replace(/\r/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+/g, " ")
    .trim();

  if (!normalized) return [];

  const paragraphs = normalized.split(/\n\s*\n/);
  const chunks: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    const next = current ? `${current}\n\n${paragraph}` : paragraph;
    if (next.length <= MAX_CHUNK_LENGTH) {
      current = next;
      continue;
    }

    if (current) chunks.push(current);

    if (paragraph.length <= MAX_CHUNK_LENGTH) {
      current = paragraph;
      continue;
    }

    for (let index = 0; index < paragraph.length; index += MAX_CHUNK_LENGTH - OVERLAP_LENGTH) {
      chunks.push(paragraph.slice(index, index + MAX_CHUNK_LENGTH).trim());
    }
    current = "";
  }

  if (current) chunks.push(current);
  return chunks.filter(Boolean).slice(0, 300);
}
