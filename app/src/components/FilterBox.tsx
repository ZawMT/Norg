import { useCallback, useEffect, useState } from 'react'

/** How long to wait after the last key before filtering. */
const DELAY_MS = 1000

interface Props {
  label: string
  onFilter: (text: string) => void
  /** The page is still looking for matches. */
  searching?: boolean
}

/**
 * A text box that reports its trimmed text once typing stops. Enter, or emptying the box, reports at once.
 * It is grey from the first key until the list shows the result, then white again.
 */
export function FilterBox({ label, onFilter, searching = false }: Props) {
  const [text, setText] = useState('')
  const [reported, setReported] = useState('')
  const busy = searching || text.trim() !== reported

  const report = useCallback(
    (value: string) => {
      setReported(value)
      onFilter(value)
    },
    [onFilter],
  )

  useEffect(() => {
    const timer = setTimeout(() => report(text.trim()), text.trim() ? DELAY_MS : 0)
    return () => clearTimeout(timer)
  }, [text, report])

  return (
    <input
      type="search"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        // Enter also confirms a word in Japanese and similar keyboards; that isn't a request to filter.
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) report(text.trim())
      }}
      placeholder="Filter ..."
      aria-label={label}
      aria-busy={busy}
      // On a phone the header row is too narrow, so the box takes a row of its own below it.
      className={`order-last w-full min-w-0 rounded border border-slate-300 px-3 py-1.75 text-sm placeholder:text-slate-400 sm:order-none sm:ml-auto sm:w-56 ${busy ? 'bg-slate-200' : 'bg-white'}`}
    />
  )
}
