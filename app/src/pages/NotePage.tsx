import { Link, useNavigate, useParams } from 'react-router'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { DeleteButton, DeleteWarning } from '../components/DeleteButton'
import { MoveNoteButton } from '../components/MoveNoteButton'
import { RichText } from '../components/RichText'
import { ErrorMessage, Loading, NotFound } from '../components/Status'
import { TagChip } from '../components/TagChip'
import { countNoteContents, deleteNote, getNote } from '../data/notes'
import { useDb } from '../db/DatabaseProvider'
import { GENERAL_FILTER } from '../lib/tags'
import { useAsync } from '../lib/useAsync'
import { useSession } from '../session/SessionProvider'

export function NotePage() {
  const { noteId = '' } = useParams()
  const db = useDb()
  const { user } = useSession()
  const navigate = useNavigate()
  const { data, error, reload } = useAsync(async () => (await getNote(db, user.id, noteId)) ?? null, [db, user.id, noteId])

  if (error) return <ErrorMessage message={error} />
  if (data === undefined) return <Loading />
  if (data === null) return <NotFound what="note" />

  const { note, topic, subject } = data

  return (
    <article className="space-y-5">
      <div>
        <Breadcrumbs
          items={[
            { label: 'Subjects', to: '/' },
            { label: subject.title, to: `/subjects/${subject.id}` },
            { label: topic.title, to: `/topics/${topic.id}` },
            { label: note.title },
          ]}
        />
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-2xl font-semibold">{note.title}</h2>
          <div className="flex shrink-0 gap-2">
            <Link to={`/notes/${note.id}/edit`} className="rounded border border-slate-300 px-4 py-1.75 text-sm hover:bg-slate-100">
              Edit
            </Link>
            <MoveNoteButton noteId={note.id} noteTitle={note.title} topicId={topic.id} subjectId={subject.id} onMoved={reload} />
            <DeleteButton
              title={`Delete note “${note.title}”?`}
              describe={async () => {
                const { images } = await countNoteContents(db, note.id)
                return (
                  <>
                    <p>
                      This deletes the note
                      {images > 0 && (
                        <>
                          {' '}
                          and its <strong>{images === 1 ? '1 image' : `${images} images`}</strong>
                        </>
                      )}
                      .
                    </p>
                    <DeleteWarning single />
                  </>
                )
              }}
              onDelete={async () => {
                await deleteNote(db, user.id, note.id)
                navigate(`/topics/${topic.id}`, { replace: true })
              }}
            />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {(note.tags.length ? note.tags : [GENERAL_FILTER]).map((t) => (
            <TagChip key={t} name={t} subjectId={subject.id} />
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5">
        {note.body ? <RichText html={note.body} /> : <p className="text-slate-400 italic">No content yet.</p>}
      </div>

      <p className="text-xs text-slate-500">Last edited {note.updatedAt.toLocaleString()}</p>
    </article>
  )
}
