import { useState } from 'react'
import { loadPresets, type Preset } from '../lib/presets'
import { countList } from '../lib/text'
import { useAsync } from '../lib/useAsync'
import { primary, secondary } from './ImportFlow'

interface Props {
  /** Called with the ticked presets. */
  onAdd: (presets: Preset[]) => void
  /** The second button, for example "Skip" or "Cancel". */
  otherLabel?: string
  onOther?: () => void
  /** Called once the list is loaded, with how many presets there are. */
  onLoaded?: (count: number) => void
}

/** The list of presets with a checkbox each, and an "Add selected" button. */
export function PresetPicker({ onAdd, otherLabel, onOther, onLoaded }: Props) {
  const { data: presets, error } = useAsync(async () => {
    const list = await loadPresets()
    onLoaded?.(list.length)
    return list
  }, [])
  const [ticked, setTicked] = useState<Set<string>>(new Set())

  if (error) return <p className="text-red-700">Presets couldn’t be loaded: {error}</p>
  if (!presets) return <p className="text-slate-500">Loading presets…</p>
  if (presets.length === 0) return <p className="text-slate-500">There are no presets yet.</p>

  const toggle = (id: string) =>
    setTicked((t) => {
      const next = new Set(t)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {presets.map((p) => (
          <li key={p.id}>
            <label className="flex cursor-pointer items-start gap-3 p-4 hover:bg-slate-50">
              <input type="checkbox" className="mt-1 h-4 w-4" checked={ticked.has(p.id)} onChange={() => toggle(p.id)} />
              <span className="space-y-0.5">
                <span className="block font-medium">{p.title}</span>
                {p.description && <span className="block text-sm text-slate-600">{p.description}</span>}
                <span className="block text-xs text-slate-500">
                  {countList([
                    [p.counts.topics, 'topic'],
                    [p.counts.notes, 'note'],
                  ])}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} disabled={ticked.size === 0} onClick={() => onAdd(presets.filter((p) => ticked.has(p.id)))}>
          {ticked.size > 1 ? `Add ${ticked.size} selected` : 'Add selected'}
        </button>
        {otherLabel && onOther && (
          <button type="button" className={secondary} onClick={onOther}>
            {otherLabel}
          </button>
        )}
      </div>
    </div>
  )
}
