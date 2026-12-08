import { Link, useParams } from 'react-router'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { ListHeader } from '../components/ListHeader'
import { ErrorMessage, Loading, NotFound } from '../components/Status'
import { TagChip } from '../components/TagChip'
import { listNotesInTopic } from '../data/notes'
import { getTopic } from '../data/topics'
import { useDb } from '../db/DatabaseProvider'
import { sortItems, useSortState } from '../lib/sort'
import { preview } from '../lib/text'
import { useAsync } from '../lib/useAsync'
import { useSession } from '../session/SessionProvider'

export function TopicPage() {
  const { topicId = '' } = useParams()
  const db = useDb()
  const { user } = useSession()

  const [sort, chooseSort] = useSortState('notes')
  const { data, error } = useAsync(async () => {
    const found = await getTopic(db, user.id, topicId)
    if (!found) return null
    return { ...found, notes: await listNotesInTopic(db, topicId) }
  }, [db, user.id, topicId])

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
        <h2 className="text-2xl font-semibold">{topic.title}</h2>
      </div>

      <ListHeader title="Notes" sort={sort} onSort={chooseSort} newTo={`/topics/${topic.id}/notes/new`} />

      {notes.length === 0 ? (
        <p className="text-slate-500">No notes yet. Click “New” to write the first one.</p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {sortItems(notes, sort).map((n) => (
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
