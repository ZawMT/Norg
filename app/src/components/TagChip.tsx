import { Link } from 'react-router'

export function TagChip({ name, subjectId, count }: { name: string; subjectId?: string; count?: number }) {
  const className = 'inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700'
  const content = (
    <>
      #{name}
      {count !== undefined && <span className="text-slate-400">{count}</span>}
    </>
  )
  if (!subjectId) return <span className={className}>{content}</span>
  return (
    <Link to={`/subjects/${subjectId}/tags/${encodeURIComponent(name)}`} className={`${className} hover:bg-slate-200`}>
      {content}
    </Link>
  )
}
