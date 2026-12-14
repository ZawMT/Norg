import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ListHeader } from '../components/ListHeader'
import { ErrorMessage, Loading } from '../components/Status'
import { filterSubjects } from '../data/filter'
import { createSubject, listSubjects } from '../data/subjects'
import { useDb } from '../db/DatabaseProvider'
import { sortItems, useSortState } from '../lib/sort'
import { useAsync } from '../lib/useAsync'
import { useSession } from '../session/SessionProvider'

export function SubjectsPage() {
  const db = useDb()
  const { user } = useSession()
  const { data: subjects, error, reload } = useAsync(() => listSubjects(db, user.id), [db, user.id])
  const [sort, chooseSort] = useSortState('subjects')
  const [adding, setAdding] = useState(false)
  const [filter, setFilter] = useState('')
  // Runs again when the list changes, so an added subject is checked too.
  const { data: matches, error: filterError } = useAsync(
    async () => (filter ? { filter, ids: await filterSubjects(db, user.id, filter) } : null),
    [db, user.id, filter, subjects],
  )
  const filtering = filter !== '' && !filterError && matches?.filter !== filter
  const shown = filter && matches ? subjects?.filter((s) => matches.ids.has(s.id)) : subjects

  return (
    <section className="space-y-6">
      <ListHeader title="Subjects" level="h2" sort={sort} onSort={chooseSort} onFilter={setFilter} filtering={filtering} adding={adding} onNew={() => setAdding((a) => !a)} />

      {adding && (
        <NewSubjectForm
          onCancel={() => setAdding(false)}
          onAdded={() => {
            setAdding(false)
            reload()
          }}
        />
      )}

      {error || filterError ? (
        <ErrorMessage message={(error ?? filterError)!} />
      ) : subjects === undefined || shown === undefined ? (
        <Loading />
      ) : subjects.length === 0 ? (
        <p className="text-slate-500">No subjects yet. Click “New” to create your first one.</p>
      ) : shown.length === 0 ? (
        <p className="text-slate-500">No subjects match “{filter}”.</p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {sortItems(shown, sort).map((s) => (
            <li key={s.id}>
              <Link to={`/subjects/${s.id}`} className="block p-4 hover:bg-slate-50">
                <p className="font-medium">{s.title}</p>
                {s.description && <p className="text-sm text-slate-600">{s.description}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function NewSubjectForm({ onCancel, onAdded }: { onCancel: () => void; onAdded: () => void }) {
  const db = useDb()
  const { user } = useSession()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      await createSubject(db, user.id, { title, description })
      onAdded()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
      <input
        className="w-full rounded border border-slate-300 px-3 py-2"
        placeholder="Title, e.g. AWS"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        autoFocus
      />
      <input
        className="w-full rounded border border-slate-300 px-3 py-2"
        placeholder="Description (optional)"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="rounded bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50" disabled={!title.trim()}>
          Add subject
        </button>
        <button type="button" onClick={onCancel} className="rounded border border-slate-300 px-4 py-1.75 text-sm hover:bg-slate-100">
          Cancel
        </button>
      </div>
    </form>
  )
}
