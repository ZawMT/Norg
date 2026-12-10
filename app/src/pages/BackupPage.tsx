import { Capacitor } from '@capacitor/core'
import { useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { backupFileName, buildBackup, getLastBackup, saveBackup, setLastBackup } from '../backup/export'
import { parseBackup } from '../backup/format'
import { applyImport, planImport, type Conflict, type Decision, type ImportPlan, type ImportResult, type NoteVersion } from '../backup/import'
import { useDb } from '../db/DatabaseProvider'
import { preview } from '../lib/text'
import { useSession } from '../session/SessionProvider'

const primary = 'rounded bg-slate-900 px-4 py-2 text-white hover:bg-slate-700 disabled:opacity-50'
const secondary = 'rounded border border-slate-300 px-4 py-2 hover:bg-slate-100 disabled:opacity-50'
const card = 'space-y-3 rounded-lg border border-slate-200 bg-white p-4'

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

/** For example "today at 17:04", or "5 days ago (5 Dec 2026, 17:04)". */
function describeBackupTime(when: Date, now = new Date()): string {
  const time = when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOfDay(now) - startOfDay(when)) / 86_400_000)
  if (days <= 0) return `today at ${time}`
  if (days === 1) return `yesterday at ${time}`
  const date = when.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  return `${days} days ago (${date}, ${time})`
}

const backupFolder = Capacitor.isNativePlatform() ? 'Documents/Norg' : 'Downloads'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function BackupPage() {
  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <Link to="/" className="text-sm text-slate-500 underline">
          Back to subjects
        </Link>
        <h2 className="text-xl font-semibold">Back up and restore</h2>
        <p className="text-sm text-slate-600">
          Your notes are kept only on this device. Back up regularly, so you don’t lose them if the browser data is cleared,
          and to move them to another device.
        </p>
      </div>
      <BackUpPanel />
      <RestorePanel />
    </section>
  )
}

function BackUpPanel() {
  const db = useDb()
  const { user } = useSession()
  const [lastBackup, setLast] = useState(() => getLastBackup(user.id))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleBackUp() {
    setBusy(true)
    setMessage(null)
    setError(null)
    try {
      const backup = await buildBackup(db, user)
      const savedTo = await saveBackup(backup, backupFileName(user))
      setLastBackup(user.id)
      setLast(new Date())
      const notes = backup.subjects.reduce((sum, s) => sum + s.topics.reduce((n, t) => n + t.notes.length, 0), 0)
      setMessage(`Saved ${plural(backup.subjects.length, 'subject')} and ${plural(notes, 'note')} to ${savedTo}.`)
    } catch (err) {
      setError(`Back up failed: ${errorText(err)}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={card}>
      <h3 className="text-lg font-semibold">Back up</h3>
      <p className="text-sm text-slate-600">
        Saves every subject in this profile, with its topics, notes, tags and images, as one file. Items in Trash are not included.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={primary} onClick={handleBackUp} disabled={busy}>
          {busy ? 'Backing up…' : 'Back up'}
        </button>
        <span className="text-sm text-slate-500">{lastBackup ? `Last backup: ${describeBackupTime(lastBackup)}` : 'No backup yet'}</span>
      </div>
      {message && <p className="text-sm text-green-800">{message}</p>}
      {error && <p className="text-sm text-red-700">{error}</p>}
      <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        <strong>Keep your backup files.</strong> Norg can’t see your {backupFolder} folder, so it doesn’t know if a backup file
        is deleted or moved. “Last backup” only tells you when one was saved. Don’t delete the file, and for extra safety copy it
        somewhere else too, such as a cloud drive or a USB stick.
      </p>
    </div>
  )
}

type RestoreStep =
  | { step: 'idle' }
  | { step: 'busy'; label: string }
  | { step: 'confirm'; plan: ImportPlan }
  | { step: 'choose'; plan: ImportPlan }
  | { step: 'oneByOne'; plan: ImportPlan; index: number; decisions: Map<string, Decision> }
  | { step: 'done'; result: ImportResult }

function RestorePanel() {
  const db = useDb()
  const { user } = useSession()
  const fileInput = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<RestoreStep>({ step: 'idle' })
  const [error, setError] = useState<string | null>(null)

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // Lets the same file be picked again.
    if (!file) return
    setError(null)
    setState({ step: 'busy', label: 'Reading the backup…' })
    try {
      const backup = parseBackup(await file.text())
      const plan = await planImport(db, user.id, backup)
      setState(plan.conflicts.length > 0 ? { step: 'choose', plan } : { step: 'confirm', plan })
    } catch (err) {
      setError(errorText(err))
      setState({ step: 'idle' })
    }
  }

  async function apply(plan: ImportPlan, decide: (c: { key: string }) => Decision) {
    setState({ step: 'busy', label: 'Restoring…' })
    try {
      const result = await applyImport(db, user.id, plan, decide)
      setState({ step: 'done', result })
    } catch (err) {
      setError(`Restore failed, and nothing was changed: ${errorText(err)}`)
      setState({ step: 'idle' })
    }
  }

  function decideOne(decision: Decision, forAllRemaining: boolean) {
    if (state.step !== 'oneByOne') return
    const { plan, index } = state
    const decisions = new Map(state.decisions)
    const remaining = forAllRemaining ? plan.conflicts.slice(index) : [plan.conflicts[index]]
    for (const c of remaining) decisions.set(c.key, decision)
    if (decisions.size >= plan.conflicts.length) {
      void apply(plan, (c) => decisions.get(c.key) ?? 'skip')
    } else {
      setState({ step: 'oneByOne', plan, index: index + 1, decisions })
    }
  }

  const cancel = () => setState({ step: 'idle' })

  return (
    <div className={card}>
      <h3 className="text-lg font-semibold">Restore</h3>
      <p className="text-sm text-slate-600">
        Adds the notes from a backup file to this profile. Nothing is deleted. Subjects, topics and notes with the same name are
        merged; if a note differs from yours, you choose what to do.
      </p>

      <input ref={fileInput} type="file" accept=".json,application/json" className="hidden" onChange={handleFile} />

      {state.step === 'idle' && (
        <button type="button" className={secondary} onClick={() => fileInput.current?.click()}>
          Choose backup file…
        </button>
      )}

      {state.step === 'busy' && <p className="text-slate-500">{state.label}</p>}

      {state.step === 'confirm' && (
        <div className="space-y-3">
          <PlanSummary plan={state.plan} />
          <div className="flex gap-2">
            <button type="button" className={primary} onClick={() => apply(state.plan, () => 'skip')}>
              Restore
            </button>
            <button type="button" className={secondary} onClick={cancel}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {state.step === 'choose' && (
        <div className="space-y-3">
          <PlanSummary plan={state.plan} />
          <p className="font-medium">
            {plural(state.plan.conflicts.length, 'note')} already {state.plan.conflicts.length === 1 ? 'exists' : 'exist'} here
            with different content. What should happen?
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
            <button type="button" className={secondary} onClick={cancel}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {state.step === 'oneByOne' && (
        <ConflictReview
          key={state.index}
          conflict={state.plan.conflicts[state.index]}
          position={state.index + 1}
          total={state.plan.conflicts.length}
          onDecide={decideOne}
          onCancel={cancel}
        />
      )}

      {state.step === 'done' && (
        <div className="space-y-3">
          <ResultSummary result={state.result} />
          <div className="flex gap-2">
            <Link to="/" className={primary}>
              Go to subjects
            </Link>
            <button type="button" className={secondary} onClick={cancel}>
              Restore another file
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  )
}

function PlanSummary({ plan }: { plan: ImportPlan }) {
  const { newSubjects, newTopics, newNotes, sameNotes } = plan.counts
  const exported = new Date(plan.backup.exportedAt).toLocaleString()
  const lines = [
    newSubjects > 0 && `${plural(newSubjects, 'new subject')}`,
    newTopics > 0 && `${plural(newTopics, 'new topic')}`,
    newNotes > 0 && `${plural(newNotes, 'new note')}`,
    sameNotes > 0 && `${plural(sameNotes, 'note')} already here and unchanged`,
  ].filter(Boolean)
  return (
    <div className="text-sm text-slate-700">
      <p>
        Backup{plan.backup.profile ? ` of “${plan.backup.profile}”` : ''}, made {exported}.
      </p>
      {lines.length > 0 ? (
        <ul className="mt-1 list-disc pl-5">
          {lines.map((l) => (
            <li key={l as string}>{l}</li>
          ))}
        </ul>
      ) : (
        plan.conflicts.length === 0 && <p className="mt-1">Everything in this backup is already here. Nothing to add.</p>
      )}
    </div>
  )
}

function ResultSummary({ result }: { result: ImportResult }) {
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
      <p className="font-medium">Restore finished.</p>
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
  onDecide,
  onCancel,
}: {
  conflict: Conflict
  position: number
  total: number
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
        <VersionCard label="In the backup" version={conflict.incoming} />
      </div>
      {remaining > 0 && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={dontAsk} onChange={(e) => setDontAsk(e.target.checked)} />
          Don’t ask anymore (use this choice for the {plural(remaining, 'remaining note')} too)
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} onClick={() => onDecide('overwrite', dontAsk)}>
          Overwrite with backup
        </button>
        <button type="button" className={primary} onClick={() => onDecide('skip', dontAsk)}>
          Skip (keep mine)
        </button>
        <button type="button" className={secondary} onClick={onCancel}>
          Cancel restore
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
