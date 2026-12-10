import { noteText } from './richText'

/** First characters of a note body as plain text, for lists and feeds. */
export function preview(html: string, maxLength = 140): string {
  const plain = noteText(html).replace(/\s+/g, ' ').trim()
  return plain.length > maxLength ? `${plain.slice(0, maxLength).trimEnd()}…` : plain
}

/** "2 topics, 12 notes and 1 image", leaving out zeros. Empty string if all are zero. */
export function countList(counts: [number, string][]): string {
  const parts = counts.filter(([n]) => n > 0).map(([n, word]) => `${n} ${word}${n === 1 ? '' : 's'}`)
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}
