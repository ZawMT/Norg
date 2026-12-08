import { SortTextIcon, SortTimeIcon } from './icons'
import type { SortKey, SortState } from '../lib/sort'

export function SortButtons({ sort, onChoose }: { sort: SortState; onChoose: (key: SortKey) => void }) {
  const describe = (key: SortKey) => {
    const name = key === 'title' ? 'Sort by title' : 'Sort by last updated'
    if (sort.key !== key) return name
    if (key === 'title') return `${name} (${sort.direction === 'asc' ? 'A to Z' : 'Z to A'}). Click to reverse.`
    return `${name} (${sort.direction === 'desc' ? 'newest first' : 'oldest first'}). Click to reverse.`
  }

  return (
    <div className="flex items-center gap-1">
      {(['title', 'time'] as const).map((key) => {
        const active = sort.key === key
        return (
          <button
            key={key}
            type="button"
            title={describe(key)}
            aria-label={describe(key)}
            aria-pressed={active}
            onClick={() => onChoose(key)}
            className={`flex items-center gap-0.5 rounded px-1.5 py-1 ${
              active ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-200 hover:text-slate-900'
            }`}
          >
            {key === 'title' ? <SortTextIcon className="h-6 w-6" /> : <SortTimeIcon className="h-6 w-6" />}
            {active && (
              <span className="text-xs" aria-hidden>
                {sort.direction === 'asc' ? '↑' : '↓'}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
