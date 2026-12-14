import { Link } from 'react-router'
import type { SortKey, SortState } from '../lib/sort'
import { FilterBox } from './FilterBox'
import { PlusIcon } from './icons'
import { SortButtons } from './SortButtons'

interface Props {
  title: string
  sort: SortState
  onSort: (key: SortKey) => void
  /** Called with the filter text once typing stops; '' for no filter. Must be stable (a state setter is). */
  onFilter: (text: string) => void
  /** True while the page is still looking for matches. */
  filtering?: boolean
  /** Either toggle an inline "add" panel… */
  onNew?: () => void
  adding?: boolean
  /** …or go to a page. */
  newTo?: string
  /** "h2" for a page's main list, "h3" for a section within a page. */
  level?: 'h2' | 'h3'
}

/** List title, sort buttons, a filter box, and a "+ New" button at the right end. */
export function ListHeader({ title, sort, onSort, onFilter, filtering, onNew, adding, newTo, level = 'h3' }: Props) {
  const Heading = level
  const buttonClass = 'ml-auto flex shrink-0 items-center gap-1.5 rounded bg-slate-900 px-3 py-2 text-sm text-white hover:bg-slate-700 sm:ml-0'
  return (
    <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
      <Heading className={level === 'h2' ? 'text-xl font-semibold' : 'text-lg font-semibold'}>{title}</Heading>
      <SortButtons sort={sort} onChoose={onSort} />
      <FilterBox label={`Filter ${title.toLowerCase()}`} onFilter={onFilter} searching={filtering} />
      {newTo ? (
        <Link to={newTo} className={buttonClass}>
          <PlusIcon />
          New
        </Link>
      ) : (
        <button type="button" onClick={onNew} aria-expanded={adding} className={buttonClass}>
          <PlusIcon />
          New
        </button>
      )}
    </div>
  )
}
