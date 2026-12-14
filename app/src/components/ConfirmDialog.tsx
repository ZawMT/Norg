import { useEffect, useRef, useState, type ReactNode } from 'react'

interface Props {
  title: string
  children: ReactNode
  confirmLabel: string
  /** Shown on the confirm button while onConfirm runs. */
  busyLabel?: string
  /** "danger" (red, for deleting) or "primary" (dark, for other actions). */
  tone?: 'danger' | 'primary'
  confirmDisabled?: boolean
  /** Runs when the user confirms. The dialog shows busyLabel until it finishes, and any error inside the dialog. */
  onConfirm: () => Promise<void>
  onClose: () => void
}

/**
 * A modal confirmation, in the app's own style (not the browser's confirm()).
 * Built on <dialog>: the page behind can't be used while it is open, Esc cancels,
 * and Cancel has the focus, so pressing Enter by accident never deletes anything.
 */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  busyLabel = 'Deleting…',
  tone = 'danger',
  confirmDisabled = false,
  onConfirm,
  onClose,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  async function confirm() {
    setBusy(true)
    setError(null)
    try {
      await onConfirm()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-dialog-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg bg-white p-0 shadow-xl backdrop:bg-slate-900/40"
      onCancel={(e) => {
        e.preventDefault() // Esc: close through React, and not while working.
        if (!busy) onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) onClose() // a click on the dimmed background
      }}
    >
      <div className="space-y-4 p-5">
        <h2 id="confirm-dialog-title" className="text-lg font-semibold">
          {title}
        </h2>
        <div className="space-y-2 text-sm text-slate-700">{children}</div>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" autoFocus onClick={onClose} disabled={busy} className="rounded border border-slate-300 px-4 py-1.75 text-sm hover:bg-slate-100 disabled:opacity-50">
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy || confirmDisabled}
            className={`rounded px-4 py-2 text-sm text-white disabled:opacity-50 ${tone === 'danger' ? 'bg-red-700 hover:bg-red-800' : 'bg-slate-900 hover:bg-slate-700'}`}
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  )
}
