import { Link, useParams } from 'react-router'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { PROSE_CLASSES } from '../components/RichText'
import { APP_VERSIONS, CURRENT_VERSION, versionHtml, type AppVersion } from '../lib/versions'

function VersionNotes({ version, heading: Heading }: { version: AppVersion; heading: 'h2' | 'h3' }) {
  const isCurrent = version === CURRENT_VERSION
  return (
    <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-2">
        <Heading className={Heading === 'h2' ? 'text-2xl font-semibold' : 'text-xl font-semibold'}>Version {version.version}</Heading>
        {isCurrent && <span className="rounded-full bg-slate-900 px-2 py-0.5 text-xs text-white">Current</span>}
      </div>
      {/* Safe: the notes come from the app's own source files (app/versions/), not from users. */}
      <div className={PROSE_CLASSES} dangerouslySetInnerHTML={{ __html: versionHtml(version) }} />
    </section>
  )
}

/** One version's notes, with a button to see them all. */
export function VersionPage() {
  const { version = '' } = useParams()
  const found = APP_VERSIONS.find((v) => v.version === version)

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: 'Subjects', to: '/' }, { label: `Version ${version}` }]} />
      {found ? <VersionNotes version={found} heading="h2" /> : <p className="text-slate-700">There are no notes for version {version}.</p>}
      <Link to="/versions" className="inline-block rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">
        View version history
      </Link>
    </div>
  )
}

/** Every version's notes, newest first. */
export function VersionHistoryPage() {
  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: 'Subjects', to: '/' }, { label: 'Version history' }]} />
      <h2 className="text-2xl font-semibold">Version history</h2>
      {APP_VERSIONS.length === 0 ? (
        <p className="text-slate-500">No version notes yet.</p>
      ) : (
        APP_VERSIONS.map((v) => <VersionNotes key={v.version} version={v} heading="h3" />)
      )}
    </div>
  )
}
