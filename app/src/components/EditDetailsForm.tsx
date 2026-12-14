import { useState, type FormEvent } from 'react'

export interface Details {
  title: string
  description: string
}

interface Props {
  initial: Details
  /** Subjects have a description; topics don't. */
  withDescription?: boolean
  onSave: (details: Details) => Promise<void>
  onCancel: () => void
}

/** Edits a subject's title and description, or a topic's title, in place of the page heading. */
export function EditDetailsForm({ initial, withDescription = false, onSave, onCancel }: Props) {
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      await onSave({ title, description })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
    >
      <label className="block space-y-1">
        <span className="text-sm font-medium text-slate-700">Title</span>
        <input
          className="w-full rounded border border-slate-300 px-3 py-2"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
        />
      </label>
      {withDescription && (
        <label className="block space-y-1">
          <span className="text-sm font-medium text-slate-700">Description</span>
          <input
            className="w-full rounded border border-slate-300 px-3 py-2"
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="rounded bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50" disabled={!title.trim() || saving}>
          Save
        </button>
        <button type="button" onClick={onCancel} className="rounded border border-slate-300 px-4 py-1.75 text-sm hover:bg-slate-100">
          Cancel
        </button>
      </div>
    </form>
  )
}

/** The "Edit" button shown next to "Delete" on subject and topic pages. Matches the note page's Edit link. */
export function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="shrink-0 rounded border border-slate-300 px-4 py-1.75 text-sm hover:bg-slate-100">
      Edit
    </button>
  )
}
