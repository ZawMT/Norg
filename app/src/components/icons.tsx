/** Small inline SVG icons. They use currentColor, so they follow the surrounding text colour. */
interface IconProps {
  className?: string
}

/** "A" followed by lines: sort by text. */
export function SortTextIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M2.5 18 6 6l3.5 12M3.8 14h4.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13 7h9M13 12h7M13 17h4" strokeLinecap="round" />
    </svg>
  )
}

/** A clock followed by lines: sort by time. */
export function SortTimeIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="6.5" cy="12" r="4.5" />
      <path d="M6.5 9.5V12h2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 7h8M14 12h6M14 17h4" strokeLinecap="round" />
    </svg>
  )
}

export function PlusIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  )
}
