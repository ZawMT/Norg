import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { RichTextEditor } from '../components/RichTextEditor'
import { ErrorMessage, Loading, NotFound } from '../components/Status'
import { TagInput } from '../components/TagInput'
import { addImage } from '../data/images'
import { createNote, getNote, updateNote, type NoteWithTags } from '../data/notes'
import { listTags } from '../data/tags'
import { getTopic } from '../data/topics'
import { useDb } from '../db/DatabaseProvider'
import type { Subject, Topic } from '../db/schema'
import { useAsync } from '../lib/useAsync'
import { useSession } from '../session/SessionProvider'

/** Routes: /topics/:topicId/notes/new (create) and /notes/:noteId/edit (edit). */
export function NoteEditorPage() {
  const { topicId, noteId } = useParams()
  const db = useDb()
  const { user } = useSession()

  const { data, error } = useAsync(async () => {
    let found: { topic: Topic; subject: Subject; note?: NoteWithTags } | undefined
    if (noteId) found = await getNote(db, user.id, noteId)
    else if (topicId) found = await getTopic(db, user.id, topicId)
    if (!found) return null
    const tags = await listTags(db, found.subject.id)
    return { ...found, tagSuggestions: tags.map((t) => t.name) }
  }, [db, user.id, topicId, noteId])

  if (error) return <ErrorMessage message={error} />
  if (data === undefined) return <Loading />
  if (data === null) return <NotFound what={noteId ? 'note' : 'topic'} />

  // Keyed so the form starts fresh when switching between notes.
  return <NoteForm key={data.note?.id ?? 'new'} {...data} />
}

function NoteForm({
  topic,
  subject,
  note,
  tagSuggestions,
}: {
  topic: Topic
  subject: Subject
  note?: NoteWithTags
  tagSuggestions: string[]
}) {
  const db = useDb()
  const navigate = useNavigate()
  const [title, setTitle] = useState(note?.title ?? '')
  const [body, setBody] = useState(note?.body ?? '')
  const [tags, setTags] = useState<string[]>(note?.tags ?? [])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const input = { title, body, tags }
      let id: string
      if (note) {
        await updateNote(db, note, subject.id, input)
        id = note.id
      } else {
        id = await createNote(db, topic, input)
      }
      navigate(`/notes/${id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setSaving(false)
    }
  }

  const cancelTo = note ? `/notes/${note.id}` : `/topics/${topic.id}`

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Breadcrumbs
        items={[
          { label: 'Subjects', to: '/' },
          { label: subject.title, to: `/subjects/${subject.id}` },
          { label: topic.title, to: `/topics/${topic.id}` },
          { label: note ? 'Edit note' : 'New note' },
        ]}
      />

      <label className="block space-y-1">
        <span className="text-sm font-medium">Title</span>
        <input
          className="w-full rounded border border-slate-300 px-3 py-2"
          placeholder="e.g. S3 lifecycle for cost saving"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus={!note}
        />
      </label>

      <div className="space-y-1">
        <span className="text-sm font-medium">Note</span>
        <RichTextEditor value={body} onChange={setBody} onAddImage={(file) => addImage(db, subject.id, file)} />
        <p className="text-xs text-slate-500">Optional. You can fill it in later.</p>
      </div>

      <div className="space-y-1">
        <span className="text-sm font-medium">Tags</span>
        <TagInput value={tags} onChange={setTags} suggestions={tagSuggestions} />
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}

      <div className="flex gap-2">
        <button type="submit" className="rounded bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50" disabled={saving || !title.trim()}>
          {note ? 'Save' : 'Add note'}
        </button>
        <button type="button" className="rounded border border-slate-300 px-4 py-1.75 text-sm hover:bg-slate-100" onClick={() => navigate(cancelTo)}>
          Cancel
        </button>
      </div>
    </form>
  )
}
