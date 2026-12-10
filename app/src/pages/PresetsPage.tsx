import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { ImportFlow, primary, secondary } from '../components/ImportFlow'
import { PresetPicker } from '../components/PresetPicker'
import { mergeBackups, type Preset } from '../lib/presets'

/** Shared by the Presets page and the welcome screen: pick presets, then add them. */
export function PresetChooser({ otherLabel, onOther, onFinished, onLoaded }: {
  otherLabel?: string
  onOther?: () => void
  /** Shown with the result, for example "Go to subjects". */
  onFinished: () => void
  onLoaded?: (count: number) => void
}) {
  const [chosen, setChosen] = useState<{ presets: Preset[]; n: number } | null>(null)

  if (!chosen) {
    return <PresetPicker onAdd={(presets) => setChosen((c) => ({ presets, n: (c?.n ?? 0) + 1 }))} otherLabel={otherLabel} onOther={onOther} onLoaded={onLoaded} />
  }
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <ImportFlow
        key={chosen.n}
        kind="preset"
        load={async () => mergeBackups(chosen.presets.map((p) => p.backup))}
        describe={() => `Preset: ${chosen.presets.map((p) => p.title).join(', ')}.`}
        confirmFirst={false}
        onClose={() => setChosen(null)}
        doneActions={() => (
          <>
            <button type="button" className={primary} onClick={onFinished}>
              Go to subjects
            </button>
            <button type="button" className={secondary} onClick={() => setChosen(null)}>
              Add more presets
            </button>
          </>
        )}
      />
    </div>
  )
}

export function PresetsPage() {
  const navigate = useNavigate()
  return (
    <section className="space-y-5">
      <Breadcrumbs items={[{ label: 'Subjects', to: '/' }, { label: 'Presets' }]} />
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold">Presets</h2>
        <p className="text-sm text-slate-600">
          Ready-made subjects with notes, to start from or learn with. Tick the ones you want. If you already have a subject with the
          same name, the notes are merged; if a note differs from yours, you choose what to do.
        </p>
      </div>
      <PresetChooser onFinished={() => navigate('/')} />
    </section>
  )
}
