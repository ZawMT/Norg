import { useNavigate } from 'react-router'
import { useSession } from '../session/SessionProvider'
import { PresetChooser } from './PresetsPage'

/**
 * Shown once for a new profile, after the About page: offers the presets so the user can start
 * with some notes. Skipped automatically when there are no presets. Presets stay available
 * later from the menu.
 */
export function WelcomePage() {
  const { endWelcome } = useSession()
  const navigate = useNavigate()
  const finish = () => {
    endWelcome()
    navigate('/', { replace: true })
  }

  return (
    <section className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold">Welcome to Norg</h2>
        <p className="text-slate-600">
          Would you like to start with some ready-made notes? Tick any subjects below, or skip and start with an empty notebook. You can
          add them later too, from the menu (☰ › Presets).
        </p>
      </div>
      <PresetChooser otherLabel="Skip, start empty" onOther={finish} onFinished={finish} onLoaded={(count) => count === 0 && finish()} />
    </section>
  )
}
