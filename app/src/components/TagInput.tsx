import { useState, type KeyboardEvent } from 'react'
import { normalizeTag } from '../lib/tags'

interface Props {
  value: string[]
  onChange: (tags: string[]) => void
  /** Existing tags in the subject, offered as suggestions. */
  suggestions: string[]
}

/**
 * Type a tag and press Enter, Space or comma to add it. Matching tags from the
 * subject are suggested while typing. Tag rules are checked as each tag is added.
 */
export function TagInput({ value, onChange, suggestions }: Props) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const query = text.trim().replace(/^#+/, '').toLowerCase()
  const matches = query
    ? suggestions.filter((s) => s.includes(query) && !value.includes(s)).slice(0, 8)
    : []

  /** Adds one or more tags. Spaces and commas separate tags, so pasting "a, b c" adds three. */
  function add(raw: string) {
    const parts = raw.split(/[\s,]+/).filter(Boolean)
    if (parts.length === 0) return
    const next = [...value]
    const invalid: string[] = []
    for (const part of parts) {
      const check = normalizeTag(part)
      if (!check.ok) {
        invalid.push(part)
        setError(`"${part}": ${check.error}`)
      } else if (!next.includes(check.name)) {
        next.push(check.name)
      }
    }
    if (next.length !== value.length) onChange(next)
    // Keep any invalid parts in the box so they can be corrected.
    setText(invalid.join(' '))
    if (invalid.length === 0) setError(null)
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ' ' || e.key === ',') {
      e.preventDefault()
      add(text)
    } else if (e.key === 'Backspace' && text === '' && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 rounded border border-slate-300 bg-white px-2 py-1.5">
        {value.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-sm">
            #{tag}
            <button
              type="button"
              aria-label={`Remove ${tag}`}
              className="text-slate-400 hover:text-slate-900"
              onClick={() => onChange(value.filter((t) => t !== tag))}
            >
              ×
            </button>
          </span>
        ))}
        <input
          className="min-w-32 flex-1 px-1 py-1 outline-none"
          placeholder={value.length ? '' : 'Add tags, e.g. costsaving (optional)'}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setError(null)
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => add(text)}
          aria-label="Tags"
        />
      </div>
      {matches.length > 0 && (
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="text-slate-500">Existing:</span>
          {matches.map((m) => (
            <button
              key={m}
              type="button"
              // Keep focus in the input so onBlur doesn't add the half-typed text first.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(m)}
              className="rounded-full border border-slate-300 px-2.5 py-0.5 hover:bg-slate-100"
            >
              #{m}
            </button>
          ))}
        </div>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
      <p className="text-xs text-slate-500">
        Press Enter, Space or comma after each tag to add another. No need to type “#”. Letters, digits and “.” only. No tags means the
        note shows under #general.
      </p>
    </div>
  )
}
