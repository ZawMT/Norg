import { Capacitor } from '@capacitor/core'
import { useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { backupFileName, buildBackup, getLastBackup, saveBackup, setLastBackup } from '../backup/export'
import { parseBackup } from '../backup/format'
import { ImportFlow, primary, secondary } from '../components/ImportFlow'
import { useDb } from '../db/DatabaseProvider'
import { useSession } from '../session/SessionProvider'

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
        Saves every subject in this profile, with its topics, notes, tags and images, as one file. Items in the Bin are not included.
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

/** Restore: pick a backup file, then merge it in with the shared import flow. */
function RestorePanel() {
  const fileInput = useRef<HTMLInputElement>(null)
  /** The chosen file, with a number so picking the same file again starts a fresh flow. */
  const [chosen, setChosen] = useState<{ file: File; n: number } | null>(null)

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // Lets the same file be picked again.
    if (file) setChosen((c) => ({ file, n: (c?.n ?? 0) + 1 }))
  }

  return (
    <div className={card}>
      <h3 className="text-lg font-semibold">Restore</h3>
      <p className="text-sm text-slate-600">
        Adds the notes from a backup file to this profile. Nothing is deleted. Subjects, topics and notes with the same name are
        merged; if a note differs from yours, you choose what to do.
      </p>

      <input ref={fileInput} type="file" accept=".json,application/json" className="hidden" onChange={handleFile} />

      {chosen ? (
        <ImportFlow
          key={chosen.n}
          kind="backup"
          load={async () => parseBackup(await chosen.file.text())}
          describe={(b) => `Backup${b.profile ? ` of “${b.profile}”` : ''}, made ${new Date(b.exportedAt).toLocaleString()}.`}
          confirmFirst
          onClose={() => setChosen(null)}
          doneActions={() => (
            <>
              <Link to="/" className={primary}>
                Go to subjects
              </Link>
              <button type="button" className={secondary} onClick={() => setChosen(null)}>
                Restore another file
              </button>
            </>
          )}
        />
      ) : (
        <button type="button" className={secondary} onClick={() => fileInput.current?.click()}>
          Choose backup file…
        </button>
      )}
    </div>
  )
}
