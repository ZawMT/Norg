import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { pickIndex, QUOTES } from '../lib/quotes'

/** The last quote's number, so the next one is different. Kept until the tab or app is closed. */
const LAST_QUOTE_KEY = 'norg.qroulette.last'

function lastIndex(): number | null {
  const saved = sessionStorage.getItem(LAST_QUOTE_KEY)
  return saved === null ? null : Number(saved)
}

/** A random quote on a random background colour. The quotes are in app/texts/quotes/. */
export function QroulettePage() {
  // The key changes on every visit, so choosing Qroulette again from the menu gives a new quote.
  const { key } = useLocation()
  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: 'Subjects', to: '/' }, { label: 'Qroulette' }]} />
      <QuotePanel key={key} />
      <Link to="/" className="inline-block rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">
        Go back home
      </Link>
    </div>
  )
}

function QuotePanel() {
  const [index] = useState(() => pickIndex(QUOTES.length, lastIndex()))
  useEffect(() => sessionStorage.setItem(LAST_QUOTE_KEY, String(index)), [index])
  const quote = QUOTES[index]
  // Any hue, but always light, so the dark text stays readable.
  const [backgroundColor] = useState(() => `hsl(${Math.floor(Math.random() * 360)} 75% 88%)`)

  if (!quote) return <p className="text-slate-500">No quotes yet.</p>
  return (
    <figure className="rounded-lg p-8" style={{ backgroundColor }}>
      <blockquote className="whitespace-pre-line">{quote.text}</blockquote>
      <figcaption className="mt-6">
        {quote.source && <p className="font-bold">{quote.source}</p>}
        {quote.author && <p className="text-sm whitespace-pre-line italic">{quote.author}</p>}
      </figcaption>
    </figure>
  )
}
