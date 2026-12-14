import { noteText } from './richText'

/** Lower case, with every run of spaces (including non-breaking ones) as one space. */
const normalize = (text: string) => text.replace(/\s+/g, ' ').toLowerCase()

/** Whether `text` includes `filter`, ignoring case. The filter is matched as one piece, not word by word. */
export function containsText(text: string | null, filter: string): boolean {
  return text !== null && normalize(text).includes(normalize(filter.trim()))
}

/** Whether a note's title or body includes `filter`. The body is matched as read, not its HTML. */
export function noteContains(note: { title: string; body: string | null }, filter: string): boolean {
  return containsText(note.title, filter) || (note.body !== null && containsText(noteText(note.body), filter))
}
