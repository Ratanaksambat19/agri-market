/** A piece of the post, with its line breaks. */
export interface PostPart {
  text: string;
  bold: boolean;
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };

/** In one step, so the text "&amp;lt;" becomes "&lt;" and not "<". What is not known stays as it was. */
const decode = (html: string) =>
  html.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(\w+));/gi, (whole, hex?: string, decimal?: string, name?: string) => {
    if (name !== undefined) return NAMED[name] ?? whole;
    const code = hex === undefined ? parseInt(decimal!, 10) : parseInt(hex, 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

/**
 * Splits the text of a Telegram post, which has only <b> and line breaks. Any other tag shows as text,
 * so nothing from the server ever becomes part of the page.
 */
export function readPost(html: string): PostPart[] {
  const parts: PostPart[] = [];
  let bold = false;
  for (const piece of html.split(/(<\/?b>|<br\s*\/?>)/i)) {
    if (/^<\/?b>$/i.test(piece)) bold = !piece.startsWith("</");
    else if (/^<br\s*\/?>$/i.test(piece)) parts.push({ text: "\n", bold });
    else if (piece) parts.push({ text: decode(piece), bold });
  }
  return parts;
}
