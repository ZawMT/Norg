import { useState, type ReactNode } from 'react'
import { moveNote } from '../data/notes'
import { listSubjects } from '../data/subjects'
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

interface SubjectTopics {
  id: string
  title: string
  /** Topics the note can move to (its own topic left out). */
  topics: TopicSummary[]
}

/** Where the dialog is: choosing this subject or another, choosing the other subject, or choosing a topic. */
type Step = { kind: 'start' } | { kind: 'subjects' } | { kind: 'topics'; subjectId: string }

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/**
 * "Move" on the note page (design 02, section 9), in steps:
 * "Move to a topic in <this subject>" → its topics, or
 * "Move to another subject" → the other subjects → that subject's topics.
 */
export function MoveNoteButton({ noteId, noteTitle, topicId, subjectId, onMoved }: Props) {
  const db = useDb()
  const { user } = useSession()
  const [open, setOpen] = useState(false)
  const [subjects, setSubjects] = useState<SubjectTopics[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [step, setStep] = useState<Step>({ kind: 'start' })
  const [target, setTarget] = useState<string | null>(null)

  async function openDialog() {
    setSubjects(null)
    setStep({ kind: 'start' })
    setTarget(null)
    setLoadError(null)
    setOpen(true)
    try {
      const rows = await listSubjects(db, user.id)
      const loaded = await Promise.all(
        rows.map(async (s) => ({ id: s.id, title: s.title, topics: (await listTopics(db, s.id)).filter((t) => t.id !== topicId) })),
      )
      setSubjects(loaded.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })))
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err))
    }
  }

  function go(next: Step) {
    setTarget(null)
    setStep(next)
  }

  const current = subjects?.find((s) => s.id === subjectId)
  const others = subjects?.filter((s) => s.id !== subjectId) ?? []

  function body(): ReactNode {
    if (loadError) return <p className="text-red-700">{loadError}</p>
    if (!subjects || !current) return <p className="text-slate-500">Loading…</p>

    if (step.kind === 'start') {
      return (
        <div className="space-y-2">
          <Choice
            onClick={() => go({ kind: 'topics', subjectId })}
            disabled={current.topics.length === 0}
            hint={current.topics.length === 0 ? 'No other topic in this subject' : plural(current.topics.length, 'topic')}
          >
            Move to a topic in “{current.title}”
          </Choice>
          <Choice
            onClick={() => go({ kind: 'subjects' })}
            disabled={others.length === 0}
            hint={others.length === 0 ? 'You have no other subject' : plural(others.length, 'subject')}
          >
            Move to another subject
          </Choice>
        </div>
      )
    }

    if (step.kind === 'subjects') {
      return (
        <div className="space-y-2">
          <BackLink onClick={() => go({ kind: 'start' })} />
          <p>Choose a subject.</p>
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {others.map((s) => (
              <Choice
                key={s.id}
                onClick={() => go({ kind: 'topics', subjectId: s.id })}
                disabled={s.topics.length === 0}
                hint={s.topics.length === 0 ? 'No topics yet' : plural(s.topics.length, 'topic')}
              >
                {s.title}
              </Choice>
            ))}
          </div>
        </div>
      )
    }

    const subject = subjects.find((s) => s.id === step.subjectId)!
    const isOther = subject.id !== subjectId
    return (
      <div className="space-y-2">
        <BackLink onClick={() => go(isOther ? { kind: 'subjects' } : { kind: 'start' })} />
        <p>
          Choose a topic in <strong>{subject.title}</strong>.
          {isOther && ' The note’s tags and images go with it: that subject’s tags of the same names are used, or added.'}
        </p>
        <fieldset className="max-h-64 space-y-1 overflow-y-auto rounded border border-slate-200 p-2">
          <legend className="sr-only">Target topic</legend>
          {subject.topics.map((t) => (
            <label key={t.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-slate-50">
              <input type="radio" name="target-topic" value={t.id} checked={target === t.id} onChange={() => setTarget(t.id)} />
              <span className="flex-1">{t.title}</span>
              <span className="text-xs text-slate-500">{plural(t.noteCount, 'note')}</span>
            </label>
          ))}
        </fieldset>
      </div>
    )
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
          {body()}
        </ConfirmDialog>
      )}
    </>
  )
}

/** A full-width choice that leads to the next step. */
function Choice({ onClick, disabled, hint, children }: { onClick: () => void; disabled: boolean; hint: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center justify-between gap-3 rounded border border-slate-300 px-3 py-2 text-left enabled:hover:bg-slate-50 disabled:opacity-50"
    >
      <span className="min-w-0 break-words">{children}</span>
      <span className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
        {hint}
        {!disabled && <span aria-hidden>›</span>}
      </span>
    </button>
  )
}

function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-sm text-slate-500 underline hover:text-slate-800">
      ‹ Back
    </button>
  )
}
