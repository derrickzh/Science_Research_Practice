import React from 'react'
import { useApp } from '../context/AppContext.jsx'

const TONES = {
  good: 'border-emerald-300 bg-emerald-50 text-emerald-950',
  warn: 'border-amber-400 bg-amber-50 text-amber-950',
  info: 'border-cream-300 bg-cream-50 text-clay-700',
}

const GLYPHS = { good: '✓', warn: '🧺', info: '›' }

export default function Toasts() {
  const { state, dispatch } = useApp()
  if (!state.toasts.length) return null

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[76px] z-40 flex flex-col gap-2 px-4" data-testid="toasts">
      {state.toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => dispatch({ type: 'DISMISS_TOAST', id: t.id })}
          className={[
            'pointer-events-auto flex w-full animate-toast-in items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left shadow-lift',
            TONES[t.tone] || TONES.info,
          ].join(' ')}
        >
          <span className="mt-[1px] text-[14px]" aria-hidden="true">
            {GLYPHS[t.tone] || GLYPHS.info}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-extrabold leading-tight">{t.title}</span>
            {t.body ? <span className="mt-0.5 block text-[11.5px] font-semibold leading-snug opacity-80">{t.body}</span> : null}
          </span>
        </button>
      ))}
    </div>
  )
}
