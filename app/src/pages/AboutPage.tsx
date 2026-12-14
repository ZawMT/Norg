import { marked } from 'marked'
import { useNavigate } from 'react-router'
import about from '../../texts/about.md?raw'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { PROSE_CLASSES } from '../components/RichText'
import { useSession } from '../session/SessionProvider'

const html = marked.parse(about, { async: false, gfm: true })

/**
 * What Norg is and how to use it. The text is in app/texts/about.md.
 * Opened from the menu, and shown first after signing in. "Let's go" leads to the subjects,
 * by way of the preset offer if the profile is new.
 */
export function AboutPage() {
  const { welcome, isNewProfile, showPresets, endWelcome } = useSession()
  const navigate = useNavigate()

  function letsGo() {
    window.scrollTo(0, 0)
    if (welcome && isNewProfile) {
      showPresets()
      return
    }
    endWelcome()
    navigate('/', { replace: welcome !== null })
  }

  return (
    <div className="space-y-5">
      {!welcome && <Breadcrumbs items={[{ label: 'Subjects', to: '/' }, { label: 'About' }]} />}
      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-2xl font-semibold">About Norg</h2>
        {/* Safe: the text is one of the app's own source files, not from users. */}
        <div className={PROSE_CLASSES} dangerouslySetInnerHTML={{ __html: html }} />
      </section>
      <button type="button" onClick={letsGo} className="rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">
        Let’s go
      </button>
    </div>
  )
}
