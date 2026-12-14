import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { DeleteButton, DeleteWarning } from '../components/DeleteButton'
import { EditButton, EditDetailsForm } from '../components/EditDetailsForm'
import { ListHeader } from '../components/ListHeader'
import { ErrorMessage, Loading, NotFound } from '../components/Status'
import { TagChip } from '../components/TagChip'
import { listNotesInTopic } from '../data/notes'
import { countTopicContents, deleteTopic, getTopic, updateTopic } from '../data/topics'
import { useDb } from '../db/DatabaseProvider'
import { noteContains } from '../lib/filter'
import { sortItems, useSortState } from '../lib/sort'
import { countList, preview } from '../lib/text'
import { useAsync } from '../lib/useAsync'
import { useSession } from '../session/SessionProvider'

export function TopicPage() {
  const { topicId = '' } = useParams()
  const db = useDb()
  const { user } = useSession()
  const navigate = useNavigate()

  const [sort, chooseSort] = useSortState('notes')
  const [editing, setEditing] = useState(false)
  const { data, error, reload } = useAsync(async () => {
    const found = await getTopic(db, user.id, topicId)
    if (!found) return null
    return { ...found, notes: await listNotesInTopic(db, topicId) }
  }, [db, user.id, topicId])
  const [filter, setFilter] = useState('')
  const shown = useMemo(() => (data?.notes ?? []).filter((n) => !filter || noteContains(n, filter)), [data, filter])

  if (error) return <ErrorMessage message={error} />
  if (data === undefined) return <Loading />
  if (data === null) return <NotFound what="topic" />

  const { topic, subject, notes } = data

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs
          items={[{ label: 'Subjects', to: '/' }, { label: subject.title, to: `/subjects/${subject.id}` }, { label: topic.title }]}
        />
        {editing ? (
          <EditDetailsForm
            initial={{ title: topic.title, description: '' }}
            onCancel={() => setEditing(false)}
            onSave={async ({ title }) => {
              await updateTopic(db, user.id, topic.id, title)
              setEditing(false)
              reload()
            }}
          />
        ) : (
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-2xl font-semibold">{topic.title}</h2>
            <div className="flex shrink-0 gap-2">
              <EditButton onClick={() => setEditing(true)} />
              <DeleteButton
                title={`Delete topic “${topic.title}”?`}
                describe={async () => {
                  const c = await countTopicContents(db, topic.id)
                  const list = countList([
                    [c.notes, 'note'],
                    [c.images, 'image'],
                  ])
                  return (
                    <>
                      {list ? (
                        <p>
                          This also deletes everything in it: <strong>{list}</strong>.
                        </p>
                      ) : (
                        <p>This topic has no notes.</p>
                      )}
                      <p>The subject’s tags stay; their note counts go down.</p>
                      <DeleteWarning />
                    </>
                  )
                }}
                onDelete={async () => {
                  await deleteTopic(db, user.id, topic.id)
                  navigate(`/subjects/${subject.id}`, { replace: true })
                }}
              />
            </div>
          </div>
        )}
      </div>

      <ListHeader title="Notes" sort={sort} onSort={chooseSort} onFilter={setFilter} newTo={`/topics/${topic.id}/notes/new`} />

      {notes.length === 0 ? (
        <p className="text-slate-500">No notes yet. Click “New” to write the first one.</p>
      ) : shown.length === 0 ? (
        <p className="text-slate-500">No notes match “{filter}”.</p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {sortItems(shown, sort).map((n) => (
            <li key={n.id} className="space-y-1.5 p-4">
              <Link to={`/notes/${n.id}`} className="font-medium hover:underline">
                {n.title}
              </Link>
              <p className="text-sm text-slate-600">{n.body ? preview(n.body) : <em className="text-slate-400">No content yet</em>}</p>
              {n.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {n.tags.map((t) => (
                    <TagChip key={t} name={t} subjectId={subject.id} />
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
