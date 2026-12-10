/**
 * Pasting Markdown into a note: text such as "## Heading" or "**bold**" becomes formatting.
 * See notes/design/02_app_design.md, "Note formatting".
 *
 * Only plain text is converted. A paste that already has formatting (from a web page, Word…)
 * is left to the editor as before. Some apps (code editors, for example) also put HTML on the
 * clipboard that is just coloured text with no structure; that counts as plain text.
 *
 * The result still goes through the editor's schema, like any paste, so only what the editor
 * supports is kept: no scripts, no web images, palette colours only.
 */
import { marked } from 'marked'

/** Lines that mark block Markdown: headings, lists, quotes, code fences, dividers, tables. */
const BLOCK_PATTERNS = [
  /^#{1,6}\s+\S/, // # Heading
  /^\s*[-*+]\s+\S/, // - item
  /^\s*\d+[.)]\s+\S/, // 1. item
  /^>\s?/, // > quote
  /^```/, // code fence
  /^\s*([-*_])(\s*\1){2,}\s*$/, // --- divider
  /^\|.*\|\s*$/, // | table | row |
]

/** Inline Markdown that is unlikely in ordinary text. A single *star* alone is not enough. */
const INLINE_PATTERNS = [
  /\*\*[^*\n]+\*\*/, // **bold**
  /__[^_\n]+__/, // __bold__
  /~~[^~\n]+~~/, // ~~strike~~
  /`[^`\n]+`/, // `code`
  /\[[^\]\n]+\]\([^)\s]+\)/, // [link](url)
]

/**
 * Removes the indentation every line shares. Text copied from some apps comes with each line
 * indented, and Markdown would read 4+ leading spaces as a code block. Indentation that differs
 * between lines (a nested list, a code block inside the text) is kept.
 */
export function dedent(text: string): string {
  const lines = text.replace(/\t/g, '    ').split(/\r?\n/)
  const indents = lines.filter((l) => l.trim()).map((l) => /^ */.exec(l)![0].length)
  const shared = indents.length ? Math.min(...indents) : 0
  return shared ? lines.map((l) => l.slice(Math.min(shared, /^ */.exec(l)![0].length))).join('\n') : lines.join('\n')
}

export function looksLikeMarkdown(text: string): boolean {
  const lines = text.split(/\r?\n/)
  return lines.some((line) => BLOCK_PATTERNS.some((p) => p.test(line))) || INLINE_PATTERNS.some((p) => p.test(text))
}

/** HTML tags that show the clipboard HTML has real structure, not just coloured text. */
const STRUCTURE = 'h1,h2,h3,h4,h5,h6,strong,b,em,i,u,s,ul,ol,li,blockquote,pre,code,a,table,img,hr'

function hasStructure(html: string): boolean {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return doc.body.querySelector(STRUCTURE) !== null
}

/**
 * The HTML to insert for a paste, or null to let the editor paste as usual.
 * `text` and `html` are the clipboard's text/plain and text/html.
 */
export function pastedMarkdownHtml(pasted: string, html?: string): string | null {
  const text = dedent(pasted)
  if (!text.trim() || !looksLikeMarkdown(text)) return null
  if (html && hasStructure(html)) return null

  const singleLine = !/\r?\n/.test(text.trim())
  // One line with no block marker ("see **this**") stays inline, so it joins the current paragraph.
  if (singleLine && !BLOCK_PATTERNS.some((p) => p.test(text.trim()))) {
    return marked.parseInline(text.trim(), { async: false, gfm: true })
  }
  return marked.parse(text, { async: false, gfm: true })
}
