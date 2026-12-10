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

/** The app's logo: an open book with a pen writing on the right page. Same drawing as public/favicon.svg. */
export function LogoIcon({ className = 'h-6 w-6' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 7C10 5.6 7 5.2 3 5.6v12.6c4-.4 7 0 9 1.4 2-1.4 5-1.8 9-1.4V12" />
      <path d="M12 7v12.6" />
      <path d="M15 13.5l6-6.5 1.6 1.5-6 6.5-2.3.8z" />
    </svg>
  )
}

/** A bin: delete. */
export function TrashIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 7h16M10 3h4M6 7l1 13h10l1-13M10 11v5M14 11v5" />
    </svg>
  )
}

/** Three lines: open the menu. */
export function MenuIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  )
}
