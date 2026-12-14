import { describe, expect, it } from 'vitest'
import { parseQuote, pickIndex, QUOTES } from './quotes'

describe('quote files', () => {
  it('reads the quote, source and author', () => {
    expect(parseQuote('As iron sharpens iron. \n\nProverbs 27:17\n\nThe Holy Bible\n')).toEqual({
      text: 'As iron sharpens iron.',
      source: 'Proverbs 27:17',
      author: 'The Holy Bible',
    })
  })

  it('keeps the lines of a quote that has several', () => {
    expect(parseQuote('Docent discunt.\nPeople learn while they teach.\n\nLetter 7.8')?.text).toBe('Docent discunt.\nPeople learn while they teach.')
  })

  it('works without an author', () => {
    expect(parseQuote('Quote\n\nSource')).toEqual({ text: 'Quote', source: 'Source', author: undefined })
  })

  it('accepts Windows line endings and spaces on the empty lines', () => {
    expect(parseQuote('Quote\r\n  \r\nSource\r\n\r\nAuthor')).toEqual({ text: 'Quote', source: 'Source', author: 'Author' })
  })

  it('ignores an empty file', () => {
    expect(parseQuote(' \n\n')).toBeNull()
  })
})

describe('picking a quote', () => {
  /** Every index that can come up, trying random numbers evenly spread from 0 to 1. */
  const possible = (count: number, previous: number | null) => [
    ...new Set(Array.from({ length: 1000 }, (_, i) => pickIndex(count, previous, () => i / 1000))),
  ]

  it('can be any quote the first time', () => {
    expect(possible(4, null)).toEqual([0, 1, 2, 3])
  })

  it('is never the previous one, whether that was in the middle, first or last', () => {
    expect(possible(4, 2)).toEqual([0, 1, 3])
    expect(possible(4, 0)).toEqual([1, 2, 3])
    expect(possible(4, 3)).toEqual([0, 1, 2])
  })

  it('repeats when there is only one quote', () => {
    expect(possible(1, 0)).toEqual([0])
  })

  it('ignores a previous number that no longer exists', () => {
    expect(possible(3, 7)).toEqual([0, 1, 2])
  })
})

describe('the app’s own quote files', () => {
  it('all have a quote and a source', () => {
    expect(QUOTES.length).toBeGreaterThan(0)
    for (const q of QUOTES) expect(q.source, q.text).toBeTruthy()
  })
})
