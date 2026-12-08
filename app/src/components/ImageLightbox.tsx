import { useEffect } from 'react'

/** Full-screen view of one image. Closes on click, the ✕ button, or Escape. */
export function ImageLightbox({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      onClick={onClose}
    >
      <img src={src} alt="" className="h-full w-full object-contain" />
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute top-3 right-3 rounded-full bg-white/15 px-3 py-1.5 text-lg text-white hover:bg-white/30"
      >
        ✕
      </button>
    </div>
  )
}
