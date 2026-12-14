import { describe, expect, it } from 'vitest'
import { parseQuote, pickRandom, QUOTES } from './quotes'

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
  it('can pick every item, first to last', () => {
    const items = ['a', 'b', 'c']
    expect([0, 0.34, 0.999].map((n) => pickRandom(items, () => n))).toEqual(items)
  })

  it('picks nothing from an empty list', () => {
    expect(pickRandom([])).toBeUndefined()
  })
})

describe('the app’s own quote files', () => {
  it('all have a quote and a source', () => {
    expect(QUOTES.length).toBeGreaterThan(0)
    for (const q of QUOTES) expect(q.source, q.text).toBeTruthy()
  })
})
