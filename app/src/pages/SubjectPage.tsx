import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { DeleteButton, DeleteWarning } from '../components/DeleteButton'
import { EditButton, EditDetailsForm } from '../components/EditDetailsForm'
import { ListHeader } from '../components/ListHeader'
import { ErrorMessage, Loading, NotFound } from '../components/Status'
import { TagChip } from '../components/TagChip'
import { filterTopics } from '../data/filter'
import { countSubjectContents, deleteSubject, getSubject, updateSubject } from '../data/subjects'
import { countUntaggedNotes, listTags } from '../data/tags'
import { createTopic, listTopics } from '../data/topics'
import { useDb } from '../db/DatabaseProvider'
import { sortItems, useSortState } from '../lib/sort'
import { GENERAL_FILTER } from '../lib/tags'
import { countList } from '../lib/text'
import { useAsync } from '../lib/useAsync'
import { useSession } from '../session/SessionProvider'

export function SubjectPage() {
  const { subjectId = '' } = useParams()
  const db = useDb()
  const { user } = useSession()
  const navigate = useNavigate()

  const { data, error, reload } = useAsync(async () => {
    const subject = await getSubject(db, user.id, subjectId)
    if (!subject) return null
    const [topics, tags, untagged] = await Promise.all([
      listTopics(db, subjectId),
      listTags(db, subjectId),
      countUntaggedNotes(db, subjectId),
    ])
    return { subject, topics, tags, untagged }
  }, [db, user.id, subjectId])

  const [title, setTitle] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(false)
  const [sort, chooseSort] = useSortState('topics')
  const [filter, setFilter] = useState('')
  // Runs again when the list changes, so an added topic is checked too.
  const { data: matches, error: filterError } = useAsync(
    async () => (filter ? { filter, ids: await filterTopics(db, subjectId, filter) } : null),
    [db, subjectId, filter, data],
  )

  async function handleAddTopic(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    try {
      await createTopic(db, subjectId, title)
      setTitle('')
      setAdding(false)
      reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err))
    }
  }

  if (error) return <ErrorMessage message={error} />
  if (data === undefined) return <Loading />
  if (data === null) return <NotFound what="subject" />

  const { subject, topics, tags, untagged } = data
  const filtering = filter !== '' && !filterError && matches?.filter !== filter
  const shown = filter && matches ? topics.filter((t) => matches.ids.has(t.id)) : topics

  return (
    <div className="space-y-8">
      <div>
        <Breadcrumbs items={[{ label: 'Subjects', to: '/' }, { label: subject.title }]} />
        {editing ? (
          <EditDetailsForm
            initial={{ title: subject.title, description: subject.description ?? '' }}
            withDescription
            onCancel={() => setEditing(false)}
            onSave={async (details) => {
              await updateSubject(db, user.id, subject.id, details)
              setEditing(false)
              reload()
            }}
          />
        ) : (
          <>
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-2xl font-semibold">{subject.title}</h2>
              <div className="flex shrink-0 gap-2">
                <EditButton onClick={() => setEditing(true)} />
                <DeleteButton
                  title={`Delete subject “${subject.title}”?`}
                  describe={async () => {
                    const c = await countSubjectContents(db, subject.id)
                    const list = countList([
                      [c.topics, 'topic'],
                      [c.notes, 'note'],
                      [c.images, 'image'],
                    ])
                    return (
                      <>
                        {list ? (
                          <p>
                            This also deletes everything in it: <strong>{list}</strong>, plus all its tags.
                          </p>
                        ) : (
                          <p>This subject has no topics or notes. Its tags are deleted too.</p>
                        )}
                        <DeleteWarning />
                      </>
                    )
                  }}
                  onDelete={async () => {
                    await deleteSubject(db, user.id, subject.id)
                    navigate('/', { replace: true })
                  }}
                />
              </div>
            </div>
            {subject.description && <p className="mt-1 text-slate-600">{subject.description}</p>}
          </>
        )}
      </div>

      <section className="space-y-3">
        <ListHeader title="Topics" sort={sort} onSort={chooseSort} onFilter={setFilter} filtering={filtering} adding={adding} onNew={() => setAdding((a) => !a)} />
        {adding && (
          <form onSubmit={handleAddTopic} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
            <input
              className="w-full rounded border border-slate-300 px-3 py-2"
              placeholder="New topic, e.g. S3"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
            {formError && <p className="text-sm text-red-700">{formError}</p>}
            <div className="flex gap-2">
              <button type="submit" className="rounded bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50" disabled={!title.trim()}>
                Add topic
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdding(false)
                  setTitle('')
                  setFormError(null)
                }}
                className="rounded border border-slate-300 px-4 py-1.75 text-sm hover:bg-slate-100"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        {filterError ? (
          <ErrorMessage message={filterError} />
        ) : topics.length === 0 ? (
          <p className="text-slate-500">No topics yet. Click “New” to add the first one, e.g. “S3”.</p>
        ) : shown.length === 0 ? (
          <p className="text-slate-500">No topics match “{filter}”.</p>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            {sortItems(shown, sort).map((t) => (
              <li key={t.id}>
                <Link to={`/topics/${t.id}`} className="flex items-center justify-between p-4 hover:bg-slate-50">
                  <span className="font-medium">{t.title}</span>
                  <span className="text-sm text-slate-500">
                    {t.noteCount} {t.noteCount === 1 ? 'note' : 'notes'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Study by tag</h3>
        <div className="flex flex-wrap gap-2">
          <TagChip name={GENERAL_FILTER} subjectId={subject.id} count={untagged} />
          {tags.map((t) => (
            <TagChip key={t.id} name={t.name} subjectId={subject.id} count={t.noteCount} />
          ))}
        </div>
        <p className="text-xs text-slate-500">#general lists notes without tags.</p>
      </section>
    </div>
  )
}
