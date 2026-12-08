import { noteText } from './richText'

/** First characters of a note body as plain text, for lists and feeds. */
export function preview(html: string, maxLength = 140): string {
  const plain = noteText(html).replace(/\s+/g, ' ').trim()
  return plain.length > maxLength ? `${plain.slice(0, maxLength).trimEnd()}…` : plain
}
