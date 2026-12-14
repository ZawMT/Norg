/**
 * Quotes for the Qroulette page, from the files in app/texts/quotes/ (one quote per file).
 * Each file has up to three parts with an empty line between them: the quote, its source,
 * and (optionally) the author or other source info. Bundled at build time, so they work offline.
 */
export interface Quote {
  /** May have several lines, for example the original and its translation. */
  text: string
  source?: string
  author?: string
}

/** The quote in a file, or null if the file is empty. */
export function parseQuote(file: string): Quote | null {
  const [text, source, ...rest] = file
    .replace(/\r\n?/g, '\n')
    .split(/\n[^\S\n]*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
  return text ? { text, source, author: rest.join('\n') || undefined } : null
}

/**
 * A random index from 0 to count - 1, never the same as `previous` (unless there is only one).
 * Every other index is equally likely. `random` gives a number from 0 up to, not including, 1.
 */
export function pickIndex(count: number, previous: number | null = null, random: () => number = Math.random): number {
  if (previous === null || previous < 0 || previous >= count || count < 2) return Math.floor(random() * count)
  // Pick from one fewer, then step over the previous one.
  const index = Math.floor(random() * (count - 1))
  return index < previous ? index : index + 1
}

const files = import.meta.glob<string>('../../texts/quotes/*.md', { query: '?raw', import: 'default', eager: true })

export const QUOTES: Quote[] = Object.values(files)
  .map(parseQuote)
  .filter((q) => q !== null)
