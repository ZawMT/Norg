import { BrowserRouter, Link, Outlet, Route, Routes } from 'react-router'
import { DatabaseProvider } from './db/DatabaseProvider'
import { BackupPage } from './pages/BackupPage'
import { NoteEditorPage } from './pages/NoteEditorPage'
import { NotePage } from './pages/NotePage'
import { SubjectPage } from './pages/SubjectPage'
import { SubjectsPage } from './pages/SubjectsPage'
import { TagPage } from './pages/TagPage'
import { TopicPage } from './pages/TopicPage'
import { SessionProvider, useSession } from './session/SessionProvider'

function Layout() {
  const { user, signOut } = useSession()
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="text-lg font-semibold">
            Norg
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-600">{user.email}</span>
            <Link to="/backup" className="rounded border border-slate-300 px-3 py-1 hover:bg-slate-100">
              Back up
            </Link>
            <button type="button" onClick={signOut} className="rounded border border-slate-300 px-3 py-1 hover:bg-slate-100">
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Outlet />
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
            </Route>
          </Routes>
        </BrowserRouter>
      </SessionProvider>
    </DatabaseProvider>
  )
}
