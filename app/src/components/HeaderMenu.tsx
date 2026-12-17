import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { CURRENT_VERSION } from '../lib/versions'
import { MenuIcon } from './icons'

interface Props {
  /** Who is signed in, shown at the top of the menu. */
  account: string
  onSignOut: () => void
}

/** The hamburger menu at the right of the header. Closes on a click outside, on Esc, or after a choice. */
export function HeaderMenu({ account, onSignOut }: Props) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const item = 'block w-full px-4 py-2 text-left hover:bg-slate-100 focus:bg-slate-100 focus:outline-none'

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-label="Menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`rounded p-2 hover:bg-slate-100 ${open ? 'bg-slate-100' : ''}`}
      >
        <MenuIcon />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-64 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 text-sm shadow-lg">
          <p className="truncate border-b border-slate-100 px-4 pt-1 pb-2 text-xs text-slate-500" title={account}>
            Signed in as <span className="text-slate-700">{account}</span>
          </p>
          <Link role="menuitem" to="/" className={item} onClick={() => setOpen(false)}>
            Home
          </Link>
          <Link role="menuitem" to="/presets" className={item} onClick={() => setOpen(false)}>
            Presets
          </Link>
          <Link role="menuitem" to="/backup" className={item} onClick={() => setOpen(false)}>
            Back up and restore
          </Link>
          <Link role="menuitem" to="/bin" className={item} onClick={() => setOpen(false)}>
            Bin
          </Link>
          <Link role="menuitem" to="/qroulette" className={item} onClick={() => setOpen(false)}>
            Qroulette
          </Link>
          <Link role="menuitem" to="/about" className={item} onClick={() => setOpen(false)}>
            About
          </Link>
          <Link
            role="menuitem"
            to={CURRENT_VERSION ? `/versions/${CURRENT_VERSION.version}` : '/versions'}
            className={item}
            onClick={() => setOpen(false)}
          >
            {CURRENT_VERSION ? `Version ${CURRENT_VERSION.version}` : 'Version history'}
          </Link>
          <div className="my-1 border-t border-slate-100" />
          <button
            role="menuitem"
            type="button"
            className={item}
            onClick={() => {
              setOpen(false)
              onSignOut()
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
