import { useEffect, useRef } from 'react'
import { BrowserRouter, Link, Outlet, Route, Routes, useLocation } from 'react-router'
import { HeaderMenu } from './components/HeaderMenu'
import { LogoIcon } from './components/icons'
import { DatabaseProvider } from './db/DatabaseProvider'
import { AboutPage } from './pages/AboutPage'
import { BackupPage } from './pages/BackupPage'
import { BinPage } from './pages/BinPage'
import { NoteEditorPage } from './pages/NoteEditorPage'
import { NotePage } from './pages/NotePage'
import { QroulettePage } from './pages/QroulettePage'
import { SubjectPage } from './pages/SubjectPage'
import { SubjectsPage } from './pages/SubjectsPage'
import { TagPage } from './pages/TagPage'
import { TopicPage } from './pages/TopicPage'
import { PresetsPage } from './pages/PresetsPage'
import { VersionHistoryPage, VersionPage } from './pages/VersionPages'
import { WelcomePage } from './pages/WelcomePage'
import { SessionProvider, useSession } from './session/SessionProvider'

function Layout() {
  const { user, signOut, welcome, endWelcome } = useSession()
  // Going anywhere from the menu leaves the welcome screens.
  const location = useLocation()
  const firstLocation = useRef(location.key)
  useEffect(() => {
    if (location.key !== firstLocation.current) endWelcome()
  }, [location.key, endWelcome])
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-lg font-semibold">
            <LogoIcon />
            Norg
          </Link>
          <HeaderMenu account={user.email ?? user.displayName} onSignOut={signOut} />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">
        {welcome === 'about' ? <AboutPage /> : welcome === 'presets' ? <WelcomePage /> : <Outlet />}
      </main>
    </div>
  )
}

export default function App() {
  return (
    <DatabaseProvider>
      <SessionProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<SubjectsPage />} />
              <Route path="subjects/:subjectId" element={<SubjectPage />} />
              <Route path="subjects/:subjectId/tags/:tagName" element={<TagPage />} />
              <Route path="topics/:topicId" element={<TopicPage />} />
              <Route path="topics/:topicId/notes/new" element={<NoteEditorPage />} />
              <Route path="notes/:noteId" element={<NotePage />} />
              <Route path="notes/:noteId/edit" element={<NoteEditorPage />} />
              <Route path="backup" element={<BackupPage />} />
              <Route path="bin" element={<BinPage />} />
              <Route path="presets" element={<PresetsPage />} />
              <Route path="qroulette" element={<QroulettePage />} />
              <Route path="about" element={<AboutPage />} />
              <Route path="versions" element={<VersionHistoryPage />} />
              <Route path="versions/:version" element={<VersionPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </SessionProvider>
    </DatabaseProvider>
  )
}
