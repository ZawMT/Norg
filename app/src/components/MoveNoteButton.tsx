import { useState } from 'react'
import { moveNote } from '../data/notes'
import { listTopics, type TopicSummary } from '../data/topics'
import { useDb } from '../db/DatabaseProvider'
import { useSession } from '../session/SessionProvider'
import { ConfirmDialog } from './ConfirmDialog'

interface Props {
  noteId: string
  noteTitle: string
  /** The note's current topic: left out of the choices. */
  topicId: string
  subjectId: string
  onMoved: () => void
}

/** "Move" on the note page: pick another topic in the same subject (design 02, section 9). */
export function MoveNoteButton({ noteId, noteTitle, topicId, subjectId, onMoved }: Props) {
  const db = useDb()
  const { user } = useSession()
  const [open, setOpen] = useState(false)
  const [topics, setTopics] = useState<TopicSummary[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [target, setTarget] = useState<string | null>(null)

  async function openDialog() {
    setTopics(null)
    setTarget(null)
    setLoadError(null)
    setOpen(true)
    try {
      setTopics((await listTopics(db, subjectId)).filter((t) => t.id !== topicId))
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <>
      <button type="button" onClick={openDialog} className="rounded border border-slate-300 px-4 py-1.75 text-sm hover:bg-slate-100">
        Move
      </button>
      {open && (
        <ConfirmDialog
          title={`Move note “${noteTitle}”`}
          confirmLabel="Move"
          busyLabel="Moving…"
          tone="primary"
          confirmDisabled={!target}
          onClose={() => setOpen(false)}
          onConfirm={async () => {
            await moveNote(db, user.id, noteId, target!)
            setOpen(false)
            onMoved()
          }}
        >
          {loadError ? (
            <p className="text-red-700">{loadError}</p>
          ) : topics === null ? (
            <p className="text-slate-500">Loading topics…</p>
          ) : topics.length === 0 ? (
            <p>There is no other topic in this subject. Add one on the subject page first.</p>
          ) : (
            <>
              <p>Choose a topic in this subject. Tags and images move with the note.</p>
              <fieldset className="max-h-64 space-y-1 overflow-y-auto rounded border border-slate-200 p-2">
                <legend className="sr-only">Target topic</legend>
                {topics.map((t) => (
                  <label key={t.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-slate-50">
                    <input type="radio" name="target-topic" value={t.id} checked={target === t.id} onChange={() => setTarget(t.id)} />
                    <span className="flex-1">{t.title}</span>
                    <span className="text-xs text-slate-500">
                      {t.noteCount} {t.noteCount === 1 ? 'note' : 'notes'}
                    </span>
                  </label>
                ))}
              </fieldset>
            </>
          )}
        </ConfirmDialog>
      )}
    </>
  )
}
