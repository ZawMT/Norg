/**
 * Merging a backup into the current profile, step by step: plan, ask about conflicts,
 * apply, show what happened. Used for restoring a backup file and for adding presets.
 * The merge rules are in src/backup/import.ts.
 */
import { useEffect, useState, type ReactNode } from 'react'
import type { BackupFile } from '../backup/format'
import { applyImport, planImport, type Conflict, type Decision, type ImportPlan, type ImportResult, type NoteVersion } from '../backup/import'
import { useDb } from '../db/DatabaseProvider'
import { preview } from '../lib/text'
import { useSession } from '../session/SessionProvider'

export const primary = 'rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700 disabled:opacity-50'
export const secondary = 'rounded border border-slate-300 px-4 py-1.75 text-sm hover:bg-slate-100 disabled:opacity-50'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

/** Words that differ between restoring a backup and adding presets. */
const WORDING = {
  backup: { source: 'In the backup', apply: 'Restore', busy: 'Restoring…', done: 'Restore finished.', cancel: 'Cancel restore', failed: 'Restore failed' },
  preset: { source: 'In the preset', apply: 'Add', busy: 'Adding…', done: 'Added.', cancel: 'Cancel', failed: 'Adding failed' },
}

type Step =
  | { step: 'busy'; label: string }
  | { step: 'confirm'; plan: ImportPlan }
  | { step: 'choose'; plan: ImportPlan }
  | { step: 'oneByOne'; plan: ImportPlan; index: number; decisions: Map<string, Decision> }
  | { step: 'done'; result: ImportResult }
  | { step: 'failed'; error: string }

interface Props {
  kind: 'backup' | 'preset'
  /** Reads the backup. Runs once, when the flow starts. */
  load: () => Promise<BackupFile>
  /** One line about where the notes come from, shown above the counts. */
  describe?: (backup: BackupFile) => ReactNode
  /** Ask before adding even when there are no conflicts (restoring a file). Presets were just chosen, so they don't ask again. */
  confirmFirst: boolean
  /** Leaves the flow: after Cancel, after an error, or with the "done" buttons. */
  onClose: () => void
  /** Buttons shown with the result. */
  doneActions: (result: ImportResult) => ReactNode
}

export function ImportFlow({ kind, load, describe, confirmFirst, onClose, doneActions }: Props) {
  const db = useDb()
  const { user } = useSession()
  const words = WORDING[kind]
  const [state, setState] = useState<Step>({ step: 'busy', label: 'Reading…' })

  async function apply(plan: ImportPlan, decide: (c: { key: string }) => Decision) {
    setState({ step: 'busy', label: words.busy })
    try {
      setState({ step: 'done', result: await applyImport(db, user.id, plan, decide) })
    } catch (err) {
      setState({ step: 'failed', error: `${words.failed}, and nothing was changed: ${errorText(err)}` })
    }
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const plan = await planImport(db, user.id, await load())
        if (cancelled) return
        if (plan.conflicts.length > 0) setState({ step: 'choose', plan })
        else if (confirmFirst) setState({ step: 'confirm', plan })
        else await apply(plan, () => 'skip')
      } catch (err) {
        if (!cancelled) setState({ step: 'failed', error: errorText(err) })
      }
    })()
    return () => {
      cancelled = true
    }
    // Runs once: the parent remounts the flow (with a new key) for a new file or selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function decideOne(decision: Decision, forAllRemaining: boolean) {
    if (state.step !== 'oneByOne') return
    const { plan, index } = state
    const decisions = new Map(state.decisions)
    const remaining = forAllRemaining ? plan.conflicts.slice(index) : [plan.conflicts[index]]
    for (const c of remaining) decisions.set(c.key, decision)
    if (decisions.size >= plan.conflicts.length) void apply(plan, (c) => decisions.get(c.key) ?? 'skip')
    else setState({ step: 'oneByOne', plan, index: index + 1, decisions })
  }

  switch (state.step) {
    case 'busy':
      return <p className="text-slate-500">{state.label}</p>

    case 'failed':
      return (
        <div className="space-y-3">
          <p className="text-sm text-red-700">{state.error}</p>
          <button type="button" className={secondary} onClick={onClose}>
            Back
          </button>
        </div>
      )

    case 'confirm':
      return (
        <div className="space-y-3">
          <PlanSummary plan={state.plan} describe={describe} />
          <div className="flex gap-2">
            <button type="button" className={primary} onClick={() => apply(state.plan, () => 'skip')}>
              {words.apply}
            </button>
            <button type="button" className={secondary} onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      )

    case 'choose':
      return (
        <div className="space-y-3">
          <PlanSummary plan={state.plan} describe={describe} />
          <p className="font-medium">
            {plural(state.plan.conflicts.length, 'note')} already {state.plan.conflicts.length === 1 ? 'exists' : 'exist'} here with
            different content. What should happen?
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} onClick={() => apply(state.plan, () => 'overwrite')}>
              Overwrite all
            </button>
            <button type="button" className={primary} onClick={() => apply(state.plan, () => 'skip')}>
              Skip all
            </button>
            <button
              type="button"
              className={primary}
              onClick={() => setState({ step: 'oneByOne', plan: state.plan, index: 0, decisions: new Map() })}
            >
              Decide one by one
            </button>
            <button type="button" className={secondary} onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      )

    case 'oneByOne':
      return (
        <ConflictReview
          key={state.index}
          conflict={state.plan.conflicts[state.index]}
          position={state.index + 1}
          total={state.plan.conflicts.length}
          sourceLabel={words.source}
          cancelLabel={words.cancel}
          onDecide={decideOne}
          onCancel={onClose}
        />
      )

    case 'done':
      return (
        <div className="space-y-3">
          <ResultSummary result={state.result} heading={words.done} />
          <div className="flex flex-wrap gap-2">{doneActions(state.result)}</div>
        </div>
      )
  }
}

function PlanSummary({ plan, describe }: { plan: ImportPlan; describe?: (backup: BackupFile) => ReactNode }) {
  const { newSubjects, newTopics, newNotes, sameNotes } = plan.counts
  const lines = [
    newSubjects > 0 && `${plural(newSubjects, 'new subject')}`,
    newTopics > 0 && `${plural(newTopics, 'new topic')}`,
    newNotes > 0 && `${plural(newNotes, 'new note')}`,
    sameNotes > 0 && `${plural(sameNotes, 'note')} already here and unchanged`,
  ].filter(Boolean)
  return (
    <div className="text-sm text-slate-700">
      {describe && <p>{describe(plan.backup)}</p>}
      {lines.length > 0 ? (
        <ul className="mt-1 list-disc pl-5">
          {lines.map((l) => (
            <li key={l as string}>{l}</li>
          ))}
        </ul>
      ) : (
        plan.conflicts.length === 0 && <p className="mt-1">Everything in it is already here. Nothing to add.</p>
      )}
    </div>
  )
}

function ResultSummary({ result, heading }: { result: ImportResult; heading: string }) {
  const lines = [
    result.subjectsAdded > 0 && `${plural(result.subjectsAdded, 'subject')} added`,
    result.topicsAdded > 0 && `${plural(result.topicsAdded, 'topic')} added`,
    result.notesAdded > 0 && `${plural(result.notesAdded, 'note')} added`,
    result.notesOverwritten > 0 && `${plural(result.notesOverwritten, 'note')} overwritten`,
    result.notesSkipped > 0 && `${plural(result.notesSkipped, 'note')} skipped`,
    result.notesUnchanged > 0 && `${plural(result.notesUnchanged, 'note')} already up to date`,
  ].filter(Boolean)
  return (
    <div className="text-sm text-green-800">
      <p className="font-medium">{heading}</p>
      {lines.length > 0 ? (
        <ul className="mt-1 list-disc pl-5">
          {lines.map((l) => (
            <li key={l as string}>{l}</li>
          ))}
        </ul>
      ) : (
        <p>Nothing needed to change.</p>
      )}
    </div>
  )
}

function ConflictReview({
  conflict,
  position,
  total,
  sourceLabel,
  cancelLabel,
  onDecide,
  onCancel,
}: {
  conflict: Conflict
  position: number
  total: number
  sourceLabel: string
  cancelLabel: string
  onDecide: (decision: Decision, forAllRemaining: boolean) => void
  onCancel: () => void
}) {
  const [dontAsk, setDontAsk] = useState(false)
  const remaining = total - position
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">
        Note {position} of {total} · {conflict.subjectTitle} › {conflict.topicTitle}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <VersionCard label="On this device" version={conflict.local} />
        <VersionCard label={sourceLabel} version={conflict.incoming} />
      </div>
      {remaining > 0 && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={dontAsk} onChange={(e) => setDontAsk(e.target.checked)} />
          Don’t ask anymore (use this choice for the {plural(remaining, 'remaining note')} too)
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} onClick={() => onDecide('overwrite', dontAsk)}>
          Overwrite with {sourceLabel === 'In the backup' ? 'backup' : 'preset'}
        </button>
        <button type="button" className={primary} onClick={() => onDecide('skip', dontAsk)}>
          Skip (keep mine)
        </button>
        <button type="button" className={secondary} onClick={onCancel}>
          {cancelLabel}
        </button>
      </div>
    </div>
  )
}

function VersionCard({ label, version }: { label: string; version: NoteVersion }) {
  const text = version.body ? preview(version.body, 400) : ''
  return (
    <div className="space-y-1 rounded border border-slate-200 p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="font-medium">{version.title}</p>
      <p className="text-xs text-slate-500">Last edited {version.updatedAt.toLocaleString()}</p>
      {version.tags.length > 0 && <p className="text-xs text-slate-600">{version.tags.map((t) => `#${t}`).join(' ')}</p>}
      <p className="text-sm whitespace-pre-wrap text-slate-700">{text || <span className="text-slate-400">(no text)</span>}</p>
    </div>
  )
}
