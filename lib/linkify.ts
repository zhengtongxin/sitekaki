export interface LinkPart {
  text: string;
  href?: string;
}

const TOKEN = /https?:\/\/[^\s]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/gi;
const TRAILING = /[.,)!?;:]+$/;
const UNSAFE = /["'<>]|javascript:/i;

/** Strip light markdown the model sometimes emits (bold markers, leading "# "). */
function stripMarkdown(text: string): string {
  return text.replace(/\*\*/g, "").replace(/^[ \t]*#+[ \t]+/gm, "");
}

/** Split assistant text into plain and link parts. Only http(s) and mailto hrefs are ever produced. */
export function linkify(input: string): LinkPart[] {
  const text = stripMarkdown(input);
  const parts: LinkPart[] = [];
  const push = (t: string, href?: string) => {
    if (!t) return;
    const last = parts[parts.length - 1];
    if (!href && last && !last.href) last.text += t;
    else parts.push(href ? { text: t, href } : { text: t });
  };
  let pos = 0;
  for (const m of text.matchAll(TOKEN)) {
    const start = m.index ?? 0;
    const raw = m[0];
    const tok = raw.replace(TRAILING, "");
    push(text.slice(pos, start));
    if (UNSAFE.test(tok) || tok.length === 0) {
      push(raw);
    } else {
      const isUrl = /^https?:\/\//i.test(tok);
      push(tok, isUrl ? tok : `mailto:${tok}`);
      push(raw.slice(tok.length));
    }
    pos = start + raw.length;
  }
  push(text.slice(pos));
  return parts;
}
