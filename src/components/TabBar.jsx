import React from 'react'
import { useApp } from '../context/AppContext.jsx'
import { needsHelp } from '../data/derive.js'

const TABS = [
  { id: 'room', label: 'Room', glyph: '▤' },
  { id: 'mine', label: 'My Laundry', glyph: '◍' },
  { id: 'help', label: 'Help Out', glyph: '🤝' },
  { id: 'standings', label: 'Standings', glyph: '✦' },
  { id: 'buttery', label: 'Buttery', glyph: '🍪' },
]

export default function TabBar() {
  const { state, dispatch, machines } = useApp()

  const helpCount = machines.filter((m) => needsHelp(m) && m.ownerId !== state.currentUserId).length
  const mineCount =
    machines.filter((m) => m.ownerId === state.currentUserId && m.state === 'finished').length +
    state.notifications.filter((n) => n.actionable && !n.resolved).length

  const badges = { help: helpCount, mine: mineCount }

  return (
    <nav className="shrink-0 border-t border-cream-300/80 bg-cream-50/95 px-1.5 pb-1.5 pt-1 backdrop-blur">
      <div className="flex items-stretch">
        {TABS.map((t) => {
          const active = state.tab === t.id
          const badge = badges[t.id]
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`tab-${t.id}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => dispatch({ type: 'SET_TAB', tab: t.id })}
              className="relative flex flex-1 flex-col items-center gap-0.5 rounded-xl px-0.5 py-1.5 transition-colors duration-200"
            >
              <span
                className={[
                  'relative grid h-7 w-full max-w-[42px] place-items-center rounded-full text-[14px] transition-all duration-300',
                  active ? 'bg-yale text-white shadow-soft' : 'text-clay-400',
                ].join(' ')}
              >
                <span aria-hidden="true">{t.glyph}</span>
                {badge ? (
                  <span className="absolute -right-0.5 -top-0.5 grid h-[15px] min-w-[15px] place-items-center rounded-full border-2 border-cream-50 bg-amber-500 px-[3px] text-[8.5px] font-extrabold text-amber-950">
                    {badge}
                  </span>
                ) : null}
              </span>
              <span
                className={[
                  'text-[9.5px] font-extrabold leading-none tracking-tight transition-colors duration-200',
                  active ? 'text-yale' : 'text-clay-400',
                ].join(' ')}
              >
                {t.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
