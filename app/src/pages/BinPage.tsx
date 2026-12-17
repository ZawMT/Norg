import { useState, type ReactNode } from 'react'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { ErrorMessage, Loading } from '../components/Status'
import { listBin, purgeNote, purgeSubject, purgeTopic, restoreNote, restoreSubject, restoreTopic } from '../data/bin'
import { useDb } from '../db/DatabaseProvider'
import { countList } from '../lib/text'
import { useAsync } from '../lib/useAsync'
import { useSession } from '../session/SessionProvider'

type Kind = 'subject' | 'topic' | 'note'

interface Entry {
  kind: Kind
  id: string
  title: string
  deletedAt: Date
  /** Where it was, and what went with it. */
  details: string
  /** Set when it can't be restored yet: its subject or topic is in the Bin too. */
  blockedBy?: string
  /** For the permanent-delete confirmation. */
  alsoGoes: string
}

function deletedOn(when: Date): string {
  return `Deleted ${when.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}, ${when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`
}

/**
 * Deleted subjects, topics and notes, each to restore or delete permanently, one at a time
 * (design 02, section 10). Items can't be opened here: restore them first.
 */
export function BinPage() {
  const db = useDb()
  const { user } = useSession()
  const { data, error, reload } = useAsync(() => listBin(db, user.id), [db, user.id])
  const [message, setMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [purging, setPurging] = useState<Entry | null>(null)

  if (error) return <ErrorMessage message={error} />
  if (data === undefined) return <Loading />

  const groups: { heading: string; entries: Entry[] }[] = [
    {
      heading: 'Deleted subjects',
      entries: data.subjects.map((s) => {
        const contents = countList([
          [s.topicCount, 'topic'],
          [s.noteCount, 'note'],
        ])
        return {
          kind: 'subject',
          id: s.id,
          title: s.title,
          deletedAt: s.deletedAt,
          details: contents ? `With ${contents}` : 'No topics',
          alsoGoes: 'Everything in it goes too: its topics, notes, tags and images, including any of them listed separately in the Bin.',
        }
      }),
    },
    {
      heading: 'Deleted topics',
      entries: data.topics.map((t) => ({
        kind: 'topic',
        id: t.id,
        title: t.title,
        deletedAt: t.deletedAt,
        details: `In ${t.subjectTitle}${t.noteCount ? `, with ${countList([[t.noteCount, 'note']])}` : ''}`,
        blockedBy: t.subjectDeleted ? `Restore subject “${t.subjectTitle}” first.` : undefined,
        alsoGoes: 'Every note in it goes too, with its images, including any of its notes listed separately in the Bin.',
      })),
    },
    {
      heading: 'Deleted notes',
      entries: data.notes.map((n) => ({
        kind: 'note',
        id: n.id,
        title: n.title,
        deletedAt: n.deletedAt,
        details: `In ${n.subjectTitle} › ${n.topicTitle}`,
        blockedBy: n.parentDeleted ? `Restore topic “${n.topicTitle}” first.` : undefined,
        alsoGoes: 'Its images go too.',
      })),
    },
  ]
  const empty = groups.every((g) => g.entries.length === 0)

  async function restore(entry: Entry) {
    setMessage(null)
    setActionError(null)
    try {
      const restore = { subject: restoreSubject, topic: restoreTopic, note: restoreNote }[entry.kind]
      const title = await restore(db, user.id, entry.id)
      setMessage(
        title === entry.title
          ? `Restored ${entry.kind} “${title}”.`
          : `Restored ${entry.kind} “${entry.title}” as “${title}”, because the name was taken.`,
      )
      reload()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err))
    }
  }

  async function purge(entry: Entry) {
    const purgeItem = { subject: purgeSubject, topic: purgeTopic, note: purgeNote }[entry.kind]
    await purgeItem(db, user.id, entry.id)
    setPurging(null)
    setMessage(`Deleted ${entry.kind} “${entry.title}” permanently.`)
    setActionError(null)
    reload()
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs items={[{ label: 'Subjects', to: '/' }, { label: 'Bin' }]} />
        <h2 className="text-2xl font-semibold">Bin</h2>
        <p className="text-sm text-slate-600">
          Deleted subjects, topics and notes stay here until you restore them or delete them permanently.
        </p>
      </div>

      {message && <p className="rounded border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{message}</p>}
      {actionError && <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{actionError}</p>}

      {empty ? (
        <p className="text-slate-500">The Bin is empty.</p>
      ) : (
        groups
          .filter((g) => g.entries.length > 0)
          .map((g) => (
            <section key={g.heading} className="space-y-2">
              <h3 className="text-lg font-semibold">{g.heading}</h3>
              <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                {g.entries.map((e) => (
                  <BinRow key={e.id} entry={e} onRestore={() => void restore(e)} onPurge={() => setPurging(e)} />
                ))}
              </ul>
            </section>
          ))
      )}

      {purging && (
        <ConfirmDialog
          title={`Delete ${purging.kind} “${purging.title}” permanently?`}
          confirmLabel="Delete permanently"
          onConfirm={() => purge(purging)}
          onClose={() => setPurging(null)}
        >
          <p>{purging.alsoGoes}</p>
          <p>
            <strong>This can’t be undone.</strong> Only a backup made before the delete can bring it back.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}

function BinRow({ entry, onRestore, onPurge }: { entry: Entry; onRestore: () => void; onPurge: () => void }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 p-4">
      <div className="min-w-0 space-y-0.5">
        <p className="font-medium break-words">{entry.title}</p>
        <p className="text-sm text-slate-600">{entry.details}</p>
        <p className="text-xs text-slate-500">{deletedOn(entry.deletedAt)}</p>
        {entry.blockedBy && <p className="text-xs text-amber-700">{entry.blockedBy}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        <RowButton onClick={onRestore} disabled={entry.blockedBy !== undefined} title={entry.blockedBy}>
          Restore
        </RowButton>
        <RowButton onClick={onPurge} danger>
          Delete permanently
        </RowButton>
      </div>
    </li>
  )
}

function RowButton({
  onClick,
  disabled = false,
  danger = false,
  title,
  children,
}: {
  onClick: () => void
  disabled?: boolean
  danger?: boolean
  title?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`rounded border px-3 py-1.5 text-sm disabled:opacity-40 ${
        danger ? 'border-red-300 text-red-700 enabled:hover:bg-red-50' : 'border-slate-300 enabled:hover:bg-slate-100'
      }`}
    >
      {children}
    </button>
  )
}
