/**
 * Owners write pricing and notes as plain text, often with "- " bullet
 * lines. This splits that text into paragraphs and lists so a page can show
 * it as structured content instead of a wall of text with literal dashes.
 */
export type PlainBlock = { kind: "paragraph"; text: string } | { kind: "list"; items: string[] };

const BULLET = /^\s*(?:[-*•]|\d+[.)])\s+/;

export function plainBlocks(text: string): PlainBlock[] {
  const blocks: PlainBlock[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const last = blocks.at(-1);
    if (!line) {
      blocks.push({ kind: "paragraph", text: "" });
      continue;
    }
    if (BULLET.test(line)) {
      const item = line.replace(BULLET, "");
      if (last?.kind === "list") last.items.push(item);
      else blocks.push({ kind: "list", items: [item] });
      continue;
    }
    if (last?.kind === "paragraph" && last.text) last.text = `${last.text}\n${line}`;
    else blocks.push({ kind: "paragraph", text: line });
  }
  return blocks.filter((block) => block.kind === "list" || block.text);
}
