import React from 'react'
import { useApp } from '../context/AppContext.jsx'

export function Card({ className = '', children, ...rest }) {
  return (
    <div
      className={`rounded-2xl border border-cream-300/70 bg-cream-50 shadow-soft transition-shadow duration-300 ${className}`}
      {...rest}
    >
      {children}
    </div>
  )
}

export function SectionTitle({ children, hint }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <h2 className="text-[13px] font-extrabold uppercase tracking-[0.13em] text-clay-500">{children}</h2>
      {hint ? <span className="text-[11px] font-semibold text-clay-400">{hint}</span> : null}
    </div>
  )
}

const VARIANTS = {
  primary: 'bg-yale text-white hover:bg-yale-700 active:bg-yale-800 shadow-soft',
  amber: 'bg-amber-500 text-amber-950 hover:bg-amber-400 active:bg-amber-600 shadow-soft',
  quiet: 'bg-cream-100 text-clay-700 border border-cream-300 hover:bg-cream-200',
  ghost: 'bg-transparent text-clay-600 border border-cream-300 hover:bg-cream-100',
  danger: 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100',
}

/**
 * Every state-changing action in Rack runs through here. When the user is not
 * physically in the laundry room the button stays visible but is disabled and
 * explains itself — the constraint is the design, not an error.
 */
export function GatedButton({
  children,
  onClick,
  variant = 'primary',
  className = '',
  note = true,
  disabled = false,
  disabledHint,
  full = true,
  wrapperClassName = '',
  requireProximity = true,
  ...rest
}) {
  const { state } = useApp()
  const blocked = requireProximity && !state.inRoom
  const isDisabled = blocked || disabled
  const hint = blocked ? "Switch to 'In laundry room' to do this" : disabledHint

  return (
    <div className={`${full ? 'w-full' : ''} ${wrapperClassName}`}>
      <button
        type="button"
        onClick={isDisabled ? undefined : onClick}
        disabled={isDisabled}
        title={isDisabled ? hint : undefined}
        aria-disabled={isDisabled}
        className={[
          full ? 'w-full' : '',
          'rounded-xl px-4 py-3 text-[15px] font-extrabold tracking-tight transition-all duration-200',
          isDisabled
            ? 'cursor-not-allowed border border-dashed border-clay-400/50 bg-cream-200/70 text-clay-400 shadow-none'
            : `${VARIANTS[variant]} active:scale-[0.985]`,
          className,
        ].join(' ')}
        {...rest}
      >
        {children}
      </button>
      {isDisabled && note && hint ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold leading-snug text-clay-400">
          <span aria-hidden="true">📍</span>
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function Pill({ children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-[3px] text-[10.5px] font-extrabold uppercase tracking-wider ${className}`}
    >
      {children}
    </span>
  )
}

export function Modal({ open, onClose, children, labelledBy }) {
  if (!open) return null
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center px-5">
      <div className="absolute inset-0 animate-fade-in bg-clay-700/35 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="relative w-full animate-pop-in overflow-hidden rounded-2xl border border-cream-300 bg-cream-50 shadow-lift"
      >
        {children}
      </div>
    </div>
  )
}

export function Sheet({ open, onClose, children, title }) {
  if (!open) return null
  return (
    <div className="absolute inset-0 z-30">
      <div className="absolute inset-0 animate-fade-in bg-clay-700/35 backdrop-blur-[2px]" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 max-h-[86%] animate-sheet-up overflow-y-auto rounded-t-3xl border-t border-cream-300 bg-cream-50 shadow-lift no-scrollbar">
        <div className="sticky top-0 z-10 bg-cream-50/95 px-5 pb-2 pt-3 backdrop-blur">
          <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-cream-300" />
          {title ? (
            <div className="flex items-center justify-between gap-3">
              {title}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-full bg-cream-200 px-2.5 py-1 text-[13px] font-extrabold text-clay-500 transition hover:bg-cream-300"
              >
                ✕
              </button>
            </div>
          ) : null}
        </div>
        <div className="px-5 pb-8 pt-1">{children}</div>
      </div>
    </div>
  )
}

export function EmptyState({ glyph, title, body, children }) {
  return (
    <div className="rounded-2xl border border-dashed border-cream-300 bg-cream-100/60 px-5 py-8 text-center">
      <div className="mb-2 text-3xl" aria-hidden="true">
        {glyph}
      </div>
      <p className="text-[15px] font-extrabold text-clay-600">{title}</p>
      {body ? <p className="mx-auto mt-1 max-w-[16rem] text-[12.5px] font-semibold leading-relaxed text-clay-400">{body}</p> : null}
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  )
}
