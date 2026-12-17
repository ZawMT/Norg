/**
 * Note bodies are rich text, stored as HTML produced by the TipTap editor.
 * See notes/design/02_app_design.md, "Note formatting".
 *
 * The same extension list is used for editing and for displaying, so stored HTML is
 * always re-parsed through the editor's schema before it is shown: anything the editor
 * doesn't support (scripts, unknown tags, arbitrary styles) is dropped.
 */
import { generateHTML, generateJSON, generateText, type Extensions, type JSONContent } from '@tiptap/core'
import { TableKit } from '@tiptap/extension-table'
import { BackgroundColor, Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style'
import StarterKit from '@tiptap/starter-kit'
import { NoteImage } from './noteImage'

export interface PaletteColor {
  name: string
  value: string
}

/** Fixed palette, in pairs: the dark shade for text, the light shade for background. */
export const TEXT_COLORS: PaletteColor[] = [
  { name: 'Black', value: '#111827' },
  { name: 'Red', value: '#dc2626' },
  { name: 'Orange', value: '#ea580c' },
  { name: 'Dark green', value: '#166534' },
  { name: 'Dark blue', value: '#1e3a8a' },
]

export const BACKGROUND_COLORS: PaletteColor[] = [
  { name: 'Grey', value: '#e5e7eb' },
  { name: 'Light red', value: '#fecaca' },
  { name: 'Light orange', value: '#fed7aa' },
  { name: 'Lime green', value: '#bef264' },
  { name: 'Blue', value: '#93c5fd' },
]

export interface FontChoice {
  name: string
  /** CSS value. `null` means the default (no style stored). */
  value: string | null
}

/**
 * Font families, not named fonts: each one uses the device's own font of that kind,
 * so a note looks right on every device (browsers can't list the installed fonts).
 */
export const FONT_FAMILIES: FontChoice[] = [
  { name: 'Default', value: null },
  { name: 'Sans-serif', value: 'ui-sans-serif, system-ui, sans-serif' },
  { name: 'Serif', value: 'ui-serif, Georgia, serif' },
  { name: 'Monospace', value: 'ui-monospace, Menlo, Consolas, monospace' },
  { name: 'Rounded', value: 'ui-rounded, "Arial Rounded MT Bold", sans-serif' },
  { name: 'Handwriting', value: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive' },
]

/** Named sizes, relative to the surrounding text so they also work inside headings. */
export const FONT_SIZES: FontChoice[] = [
  { name: 'Small', value: '0.875em' },
  { name: 'Normal', value: null },
  { name: 'Large', value: '1.25em' },
  { name: 'Extra large', value: '1.5em' },
]

/** Browsers may re-quote or re-space CSS values: compare them in one form. */
function normalizeCss(value: string): string {
  return value.replace(/["']/g, '').replace(/\s*,\s*/g, ',').trim().toLowerCase()
}

/** The choice matching a stored CSS value; the default choice when there is none or it's unknown. */
export function findChoice(choices: FontChoice[], value: string | null | undefined): FontChoice {
  const wanted = value ? normalizeCss(value) : null
  const match = choices.find((c) => (c.value ? normalizeCss(c.value) : null) === wanted)
  return match ?? choices.find((c) => c.value === null)!
}

export const extensions: Extensions = [
  StarterKit.configure({ link: { openOnClick: false } }),
  TextStyle,
  Color,
  BackgroundColor,
  FontFamily,
  FontSize,
  NoteImage,
  // Tables: from the toolbar, pasted Markdown or web pages. No column resizing: widths follow the content.
  TableKit.configure({ table: { resizable: false } }),
]

/** Browsers report colours as rgb(); normalise anything to that form so values can be compared. */
export function toRgb(color: string): string {
  const probe = document.createElement('span')
  probe.style.color = color
  return probe.style.color
}

const allowedText = new Set(TEXT_COLORS.map((c) => toRgb(c.value)))
const allowedBackground = new Set(BACKGROUND_COLORS.map((c) => toRgb(c.value)))

/** Drops colours, fonts and sizes that aren't on the lists (e.g. from imported or old content). */
function keepAllowedStyles(node: JSONContent): JSONContent {
  const marks = node.marks?.map((mark) => {
    if (mark.type !== 'textStyle' || !mark.attrs) return mark
    const attrs = { ...mark.attrs }
    if (attrs.color && !allowedText.has(toRgb(attrs.color))) attrs.color = null
    if (attrs.backgroundColor && !allowedBackground.has(toRgb(attrs.backgroundColor))) attrs.backgroundColor = null
    attrs.fontFamily = findChoice(FONT_FAMILIES, attrs.fontFamily).value
    attrs.fontSize = findChoice(FONT_SIZES, attrs.fontSize).value
    return { ...mark, attrs }
  })
  return { ...node, marks, content: node.content?.map(keepAllowedStyles) }
}

function toDoc(html: string): JSONContent {
  return keepAllowedStyles(generateJSON(html, extensions) as JSONContent)
}

/** Safe HTML for display: only what the editor supports, and only palette colours, listed fonts and sizes. */
export function renderNoteHtml(html: string): string {
  return generateHTML(toDoc(html), extensions)
}

/** Plain text of a note body, for previews and search. */
export function noteText(html: string): string {
  return generateText(toDoc(html), extensions, { blockSeparator: ' ' })
}

/**
 * Pasted content keeps its structure (bold, lists, links…) but loses inline styles,
 * so colours, fonts and sizes from other apps never leak in. They come from the lists only.
 */
export function stripPastedStyles(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('[style]').forEach((el) => el.removeAttribute('style'))
  doc.querySelectorAll('font').forEach((el) => el.replaceWith(...el.childNodes))
  return doc.body.innerHTML
}
