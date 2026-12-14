import { useState, type ReactNode } from 'react'
import { ConfirmDialog } from './ConfirmDialog'
import { TrashIcon } from './icons'

interface Props {
  /** For example 'Delete subject "AWS"?' */
  title: string
  /** Loads what will be lost when the dialog opens, so the counts are current. */
  describe: () => Promise<ReactNode>
  onDelete: () => Promise<void>
}

/** A "Delete" button that asks first, showing what will be deleted with the item. */
export function DeleteButton({ title, describe, onDelete }: Props) {
  const [message, setMessage] = useState<ReactNode | null>(null)
  const [open, setOpen] = useState(false)

  async function openDialog() {
    setMessage(null)
    setOpen(true)
    try {
      setMessage(await describe())
    } catch (err) {
      setMessage(<p className="text-red-700">{err instanceof Error ? err.message : String(err)}</p>)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="flex shrink-0 items-center gap-1.5 rounded border border-red-300 px-3 py-1.75 text-sm text-red-700 hover:bg-red-50"
      >
        <TrashIcon />
        Delete
      </button>
      {open && (
        <ConfirmDialog title={title} confirmLabel="Delete" onConfirm={onDelete} onClose={() => setOpen(false)}>
          {message ?? <p className="text-slate-500">Checking what’s inside…</p>}
        </ConfirmDialog>
      )}
    </>
  )
}

/** The closing lines every delete confirmation shares. `single`: one note, so "It" instead of "They". */
export function DeleteWarning({ single = false }: { single?: boolean }) {
  return (
    <p>
      {single ? 'It' : 'They'} will no longer appear anywhere, including tag views and backups. If you might need{' '}
      {single ? 'it' : 'them'} again, <strong>make a backup first</strong>.
    </p>
  )
}
