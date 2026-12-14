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
import { BackgroundColor, Color, TextStyle } from '@tiptap/extension-text-style'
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

export const extensions: Extensions = [
  StarterKit.configure({ link: { openOnClick: false } }),
  TextStyle,
  Color,
  BackgroundColor,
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

/** Drops colours that aren't in the palette (e.g. from imported or old content). */
function keepPaletteColors(node: JSONContent): JSONContent {
  const marks = node.marks?.map((mark) => {
    if (mark.type !== 'textStyle' || !mark.attrs) return mark
    const attrs = { ...mark.attrs }
    if (attrs.color && !allowedText.has(toRgb(attrs.color))) attrs.color = null
    if (attrs.backgroundColor && !allowedBackground.has(toRgb(attrs.backgroundColor))) attrs.backgroundColor = null
    return { ...mark, attrs }
  })
  return { ...node, marks, content: node.content?.map(keepPaletteColors) }
}

function toDoc(html: string): JSONContent {
  return keepPaletteColors(generateJSON(html, extensions) as JSONContent)
}

/** Safe HTML for display: only what the editor supports, and only palette colours. */
export function renderNoteHtml(html: string): string {
  return generateHTML(toDoc(html), extensions)
}

/** Plain text of a note body, for previews and search. */
export function noteText(html: string): string {
  return generateText(toDoc(html), extensions, { blockSeparator: ' ' })
}

/**
 * Pasted content keeps its structure (bold, lists, links…) but loses inline styles,
 * so colours from other apps never leak in. Colours come from the palette only.
 */
export function stripPastedStyles(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('[style]').forEach((el) => el.removeAttribute('style'))
  doc.querySelectorAll('font').forEach((el) => el.replaceWith(...el.childNodes))
  return doc.body.innerHTML
}
