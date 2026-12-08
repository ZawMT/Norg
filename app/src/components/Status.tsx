import { Link } from 'react-router'

export function Loading() {
  return <p className="text-slate-500">Loading…</p>
}

export function ErrorMessage({ message }: { message: string }) {
  return <p className="text-red-700">{message}</p>
}

export function NotFound({ what }: { what: string }) {
  return (
    <div className="space-y-2">
      <p className="text-slate-700">This {what} doesn’t exist, or isn’t yours.</p>
      <Link to="/" className="text-sm text-slate-500 underline">
        Back to subjects
      </Link>
    </div>
  )
}
