import { useRef } from 'react'
import { useNavigate } from 'react-router'
import about from '../../texts/about.md?raw'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { PROSE_CLASSES } from '../components/RichText'
import { splitSections } from '../lib/sections'
import { useSession } from '../session/SessionProvider'

const { introHtml, sections } = splitSections(about)

/**
 * What Norg is and how to use it. The text is in app/texts/about.md; its ## headings are listed
 * at the start, to jump to.
 * Opened from the menu, and shown first after signing in. "Let's go" leads to the subjects,
 * by way of the preset offer if the profile is new.
 */
export function AboutPage() {
  const { welcome, isNewProfile, showPresets, endWelcome } = useSession()
  const navigate = useNavigate()
  const sectionRefs = useRef<(HTMLElement | null)[]>([])

  // Not #links: changing the address would end the welcome screen (see Layout in App.tsx).
  function goToSection(index: number) {
    const section = sectionRefs.current[index]
    section?.focus({ preventScroll: true })
    section?.scrollIntoView()
  }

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
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-2xl font-semibold">About Norg</h2>
          <LetsGoButton onClick={letsGo} />
        </div>
        {/* Safe: the text is one of the app's own source files, not from users. */}
        <div className={PROSE_CLASSES}>
          <div dangerouslySetInnerHTML={{ __html: introHtml }} />
          <nav aria-label="Topics">
            <ul>
              {sections.map((s, i) => (
                <li key={i}>
                  <button type="button" onClick={() => goToSection(i)} className="text-left text-blue-700 underline hover:text-blue-900">
                    {s.title}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          {sections.map((s, i) => (
            <section
              key={i}
              ref={(el) => {
                sectionRefs.current[i] = el
              }}
              tabIndex={-1}
              className="focus:outline-none"
              dangerouslySetInnerHTML={{ __html: s.html }}
            />
          ))}
        </div>
        <div className="pt-2">
          <LetsGoButton onClick={letsGo} />
        </div>
      </section>
    </div>
  )
}

function LetsGoButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="shrink-0 rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">
      Let’s go
    </button>
  )
}
