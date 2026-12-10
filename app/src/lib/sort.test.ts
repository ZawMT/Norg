import { describe, expect, it } from 'vitest'
import { sortItems } from './sort'

const item = (title: string, day: number) => ({ title, updatedAt: new Date(2026, 0, day) })
const items = [item('b', 2), item('A', 3), item('item 10', 1), item('item 9', 4)]
const titles = (list: { title: string }[]) => list.map((i) => i.title)

describe('sortItems', () => {
  it('sorts titles A→Z ignoring case, with numbers in natural order', () => {
    expect(titles(sortItems(items, { key: 'title', direction: 'asc' }))).toEqual(['A', 'b', 'item 9', 'item 10'])
    expect(titles(sortItems(items, { key: 'title', direction: 'desc' }))).toEqual(['item 10', 'item 9', 'b', 'A'])
  })

  it('sorts by last update, newest first or oldest first', () => {
    expect(titles(sortItems(items, { key: 'time', direction: 'desc' }))).toEqual(['item 9', 'A', 'b', 'item 10'])
    expect(titles(sortItems(items, { key: 'time', direction: 'asc' }))).toEqual(['item 10', 'b', 'A', 'item 9'])
  })

  it('does not change the original list', () => {
    const copy = [...items]
    sortItems(items, { key: 'title', direction: 'asc' })
    expect(items).toEqual(copy)
  })
})
