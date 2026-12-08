import { useState } from 'react'

export type SortKey = 'title' | 'time'
export type SortDirection = 'asc' | 'desc'
export interface SortState {
  key: SortKey
  direction: SortDirection
}

/** Default direction when switching to a key: A→Z for titles, newest first for time. */
const DEFAULT_DIRECTION: Record<SortKey, SortDirection> = { title: 'asc', time: 'desc' }

/** Sort choice remembered per list (e.g. "subjects") in localStorage. */
export function useSortState(listName: string, initial: SortState = { key: 'time', direction: 'desc' }) {
  const storageKey = `norg.sort.${listName}`
  const [sort, setSort] = useState<SortState>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as SortState | null
      if (saved && (saved.key === 'title' || saved.key === 'time') && (saved.direction === 'asc' || saved.direction === 'desc')) return saved
    } catch {
      // ignore a corrupt value
    }
    return initial
  })

  const choose = (key: SortKey) => {
    const next: SortState =
      sort.key === key
        ? { key, direction: sort.direction === 'asc' ? 'desc' : 'asc' } // same button again: flip
        : { key, direction: DEFAULT_DIRECTION[key] }
    setSort(next)
    localStorage.setItem(storageKey, JSON.stringify(next))
  }

  return [sort, choose] as const
}

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })

/** Sorts a copy of `items` by title or by last update. */
export function sortItems<T extends { title: string; updatedAt: Date }>(items: T[], sort: SortState): T[] {
  const sign = sort.direction === 'asc' ? 1 : -1
  return [...items].sort((a, b) =>
    sort.key === 'title'
      ? sign * collator.compare(a.title, b.title)
      : sign * (a.updatedAt.getTime() - b.updatedAt.getTime()),
  )
}
