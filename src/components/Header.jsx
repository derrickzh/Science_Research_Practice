import React from 'react'
import { DEMO_SPEED, useApp } from '../context/AppContext.jsx'
import { displayName } from '../data/aliases.js'
import { machineLabel } from '../data/derive.js'

function ProximityToggle() {
  const { state, dispatch } = useApp()
  const options = [
    { id: true, label: 'In laundry room', glyph: '📍' },
    { id: false, label: 'Remote', glyph: '🛏' },
  ]
  return (
    <div
      className="flex items-center gap-0.5 rounded-full border border-cream-300 bg-cream-100 p-0.5"
      role="group"
      aria-label="Where you are"
    >
      {options.map((o) => {
        const active = state.inRoom === o.id
        return (
          <button
            key={String(o.id)}
            type="button"
            data-testid={o.id ? 'proximity-in' : 'proximity-remote'}
            aria-pressed={active}
            onClick={() => dispatch({ type: 'SET_PROXIMITY', inRoom: o.id })}
            className={[
              'flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11.5px] font-extrabold transition-all duration-200',
              active ? 'bg-yale text-white shadow-soft' : 'text-clay-500 hover:bg-cream-200',
            ].join(' ')}
          >
            <span aria-hidden="true">{o.glyph}</span>
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export default function Header() {
  const { state, dispatch, me, machines } = useApp()
  const demo = state.demo.active
  const demoMachine = demo ? machines.find((m) => m.id === state.demo.targetId) : null
  const demoLabel = demoMachine ? machineLabel(demoMachine) : 'the highlighted machine'

  return (
    <header className="sticky top-0 z-20 border-b border-cream-300/80 bg-cream-50/95 backdrop-blur">
      <div className="flex items-center gap-2.5 px-4 pb-2 pt-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-yale text-[17px] font-extrabold text-white shadow-soft">
          <span aria-hidden="true">◍</span>
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-[19px] font-extrabold leading-none tracking-tight text-clay-700">Rack</h1>
          <p className="mt-0.5 truncate text-[11px] font-semibold text-clay-400">
            Pierson College · {displayName(me)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_TAB', tab: 'buttery' })}
          className="flex items-center gap-1 rounded-full border border-yale/20 bg-yale-50 px-2.5 py-1.5 transition hover:bg-yale-100"
          title="Karma balance — spend it at the buttery"
        >
          <span className="text-[12px]" aria-hidden="true">
            ✦
          </span>
          <span className="font-mono text-[14px] font-extrabold tabular-nums text-yale" data-testid="header-karma">
            {me.karma}
          </span>
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: 'OPEN_SETTINGS' })}
          aria-label="Settings"
          data-testid="open-settings"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-cream-300 bg-cream-100 text-[13px] text-clay-500 transition hover:bg-cream-200"
        >
          <span aria-hidden="true">⚙</span>
        </button>
      </div>

      <div className="flex items-center gap-2 px-4 pb-2.5">
        <ProximityToggle />
        <button
          type="button"
          onClick={() => dispatch({ type: 'TOGGLE_DEMO' })}
          data-testid="demo-toggle"
          aria-pressed={demo}
          className={[
            'ml-auto flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11.5px] font-extrabold transition-all duration-200',
            demo
              ? 'bg-amber-500 text-amber-950 shadow-soft'
              : 'border border-cream-300 bg-cream-100 text-clay-500 hover:bg-cream-200',
          ].join(' ')}
          title={demo ? 'Return to real time' : `Fast-forward the clock ${DEMO_SPEED}× for a demo`}
        >
          <span aria-hidden="true">{demo ? '⏩' : '▶'}</span>
          {demo ? `Demo ${DEMO_SPEED}×` : 'Demo mode'}
        </button>
      </div>

      {demo ? (
        <div className="flex animate-fade-in items-center justify-center gap-1.5 bg-amber-500/15 px-4 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-amber-800">
          <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-amber-600" aria-hidden="true" />
          Clock {DEMO_SPEED}× · watching {demoLabel}
        </div>
      ) : null}
    </header>
  )
}
