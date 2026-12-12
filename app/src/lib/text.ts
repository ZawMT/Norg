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

/** Titles are "the same" ignoring case and spaces at either end: "AWS" and " aws " match. */
export const sameTitle = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Throws if `title` is already used by one of `siblings` (subjects of a profile, topics of a
 * subject, or notes of a topic), leaving out `exceptId`: the item being renamed.
 */
export function assertTitleFree(
  siblings: { id: string; title: string }[],
  title: string,
  kind: 'subject' | 'topic' | 'note',
  exceptId?: string,
): void {
  const taken = siblings.find((s) => s.id !== exceptId && sameTitle(s.title, title))
  if (!taken) return
  const name = `“${taken.title}”`
  const where = {
    subject: `You already have a subject named ${name}.`,
    topic: `This subject already has a topic named ${name}.`,
    note: `This topic already has a note named ${name}.`,
  }
  throw new Error(`${where[kind]} Choose another title.`)
}
