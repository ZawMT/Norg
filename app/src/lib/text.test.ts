import { describe, expect, it } from 'vitest'
import { countList } from './text'

describe('countList', () => {
  it('lists counts in words, leaving out zeros', () => {
    expect(countList([[2, 'topic'], [12, 'note'], [1, 'image']])).toBe('2 topics, 12 notes and 1 image')
    expect(countList([[0, 'topic'], [1, 'note'], [0, 'image']])).toBe('1 note')
    expect(countList([[3, 'note'], [2, 'image']])).toBe('3 notes and 2 images')
    expect(countList([[0, 'note']])).toBe('')
  })
})
