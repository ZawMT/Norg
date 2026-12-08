import { Link, useParams } from 'react-router'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { RichText } from '../components/RichText'
import { ErrorMessage, Loading, NotFound } from '../components/Status'
import { TagChip } from '../components/TagChip'
import { listNotesByTag } from '../data/notes'
import { getSubject } from '../data/subjects'
import { useDb } from '../db/DatabaseProvider'
import { GENERAL_FILTER } from '../lib/tags'
import { useAsync } from '../lib/useAsync'
import { useSession } from '../session/SessionProvider'

/** Study mode: every note in the subject with one tag, grouped by topic, shown in full. */
export function TagPage() {
  const { subjectId = '', tagName = '' } = useParams()
  const db = useDb()
  const { user } = useSession()

  const { data, error } = useAsync(async () => {
    const subject = await getSubject(db, user.id, subjectId)
    if (!subject) return null
    return { subject, groups: await listNotesByTag(db, subjectId, tagName) }
  }, [db, user.id, subjectId, tagName])

  if (error) return <ErrorMessage message={error} />
  if (data === undefined) return <Loading />
  if (data === null) return <NotFound what="subject" />

  const { subject, groups } = data
  const total = groups.reduce((sum, g) => sum + g.notes.length, 0)

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs
          items={[{ label: 'Subjects', to: '/' }, { label: subject.title, to: `/subjects/${subject.id}` }, { label: `#${tagName}` }]}
        />
        <h2 className="text-2xl font-semibold">#{tagName}</h2>
        <p className="mt-1 text-slate-600">
          {tagName === GENERAL_FILTER ? 'Notes without tags' : 'Notes tagged'} in {subject.title}: {total}{' '}
          {total === 1 ? 'note' : 'notes'} across {groups.length} {groups.length === 1 ? 'topic' : 'topics'}.
        </p>
      </div>

      {groups.length === 0 && <p className="text-slate-500">No notes here yet.</p>}

      {groups.map((group) => (
        <section key={group.topicId} className="space-y-3">
          <h3 className="text-lg font-semibold">
            <Link to={`/topics/${group.topicId}`} className="hover:underline">
              {group.topicTitle}
            </Link>
          </h3>
          {group.notes.map((note) => (
            <article key={note.id} className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-4">
                <Link to={`/notes/${note.id}`} className="font-medium hover:underline">
                  {note.title}
                </Link>
                <div className="flex flex-wrap justify-end gap-1.5">
                  {note.tags.map((t) => (
                    <TagChip key={t} name={t} subjectId={subject.id} />
                  ))}
                </div>
              </div>
              {note.body ? <RichText html={note.body} /> : <p className="text-sm text-slate-400 italic">No content yet.</p>}
            </article>
          ))}
        </section>
      ))}
    </div>
  )
}
