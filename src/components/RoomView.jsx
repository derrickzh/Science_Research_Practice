import React from 'react'
import { useApp } from '../context/AppContext.jsx'
import { STATE_META, machineLabel, minutesSince, needsHelp, statusSource } from '../data/derive.js'
import { displayName } from '../data/aliases.js'
import MachineStrip from './MachineStrip.jsx'
import { Card, SectionTitle } from './ui.jsx'

function LegendItem({ state }) {
  const meta = STATE_META[state]
  return (
    <div className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 ${meta.chip}`}>
      <span className="text-[12px]" aria-hidden="true">
        {meta.glyph}
      </span>
      <span className="text-[10.5px] font-extrabold uppercase tracking-wide">{meta.short}</span>
    </div>
  )
}

export default function RoomView() {
  const { machines, now, dispatch, userById } = useApp()

  const openWashers = machines.filter((m) => m.kind === 'washer' && m.state === 'open').length
  const openDryers = machines.filter((m) => m.kind === 'dryer' && m.state === 'open').length
  const waiting = machines.filter((m) => m.state === 'finished')
  const helpable = waiting.filter(needsHelp)
  const conflicts = machines.filter((m) => statusSource(m, now).conflict)
  const running = machines.filter((m) => m.state === 'running').length

  return (
    <div className="space-y-5 px-4 pb-6 pt-3">
      {/* status banner */}
      <Card className="overflow-hidden">
        <div className="bg-yale px-4 py-3 text-white">
          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.15em] text-white/60">
            Sunday night · basement, entryway C
          </p>
          <p className="mt-0.5 text-[17px] font-extrabold leading-tight">
            {openWashers} washer{openWashers === 1 ? '' : 's'} open
            <span className="text-white/50"> · </span>
            {waiting.length} load{waiting.length === 1 ? '' : 's'} waiting for pickup
          </p>
        </div>
        <div className="grid grid-cols-3 divide-x divide-cream-200 text-center">
          {[
            ['Running', running, 'text-rose-700'],
            ['Dryers open', openDryers, 'text-emerald-700'],
            ['Need a hand', helpable.length, 'text-amber-700'],
          ].map(([label, value, tone]) => (
            <div key={label} className="px-2 py-2.5">
              <p className={`text-[19px] font-extrabold leading-none ${tone}`}>{value}</p>
              <p className="mt-1 text-[10px] font-extrabold uppercase tracking-wider text-clay-400">{label}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* the wall */}
      <div>
        <MachineStrip />
        <div className="mt-1 flex flex-wrap gap-1.5">
          {['open', 'running', 'finished', 'broken'].map((s) => (
            <LegendItem key={s} state={s} />
          ))}
        </div>
      </div>

      {/* conflicting readings */}
      {conflicts.length ? (
        <div>
          <SectionTitle hint={`${conflicts.length} right now`}>Disagreeing readings</SectionTitle>
          <div className="space-y-2">
            {conflicts.map((m) => {
              const src = statusSource(m, now)
              const reporter = userById(src.reportedById)
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => dispatch({ type: 'OPEN_SHEET', machineId: m.id })}
                  data-testid={`conflict-${m.id}`}
                  className="flex w-full items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-left transition hover:bg-amber-100 active:scale-[0.99]"
                >
                  <span className="text-xl" aria-hidden="true">
                    ⚠
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-extrabold text-amber-950">{machineLabel(m)}</span>
                    <span className="block text-[11.5px] font-semibold leading-snug text-amber-800">
                      Rack still has it as <span className="line-through">{STATE_META[src.recordState].label.toLowerCase()}</span> ·{' '}
                      {displayName(reporter)} says {STATE_META[src.reportState].label.toLowerCase()}
                    </span>
                  </span>
                  <span className="text-[11px] font-extrabold text-amber-700">view →</span>
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      {/* loads waiting */}
      {waiting.length ? (
        <div>
          <SectionTitle hint={`${helpable.length} can be moved`}>Waiting for pickup</SectionTitle>
          <div className="space-y-2">
            {waiting
              .slice()
              .sort((a, b) => a.finishedAt - b.finishedAt)
              .map((m) => {
                const mins = minutesSince(m.finishedAt, now)
                const canHelp = needsHelp(m)
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => dispatch({ type: 'OPEN_SHEET', machineId: m.id })}
                    className={[
                      'flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition active:scale-[0.99]',
                      canHelp ? 'border-amber-300 bg-cream-50 hover:bg-amber-50' : 'border-cream-300 bg-cream-100/60',
                    ].join(' ')}
                  >
                    <span className="text-xl" aria-hidden="true">
                      {canHelp ? '🧺' : '🔒'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-extrabold text-clay-700">
                        {machineLabel(m)} · {mins} min
                      </span>
                      <span className="block truncate text-[11.5px] font-semibold text-clay-400">
                        {displayName(userById(m.ownerId))} ·{' '}
                        {canHelp ? 'open to a handoff' : 'asked that nobody move it'}
                      </span>
                    </span>
                    {canHelp ? (
                      <span className="shrink-0 rounded-full bg-amber-500 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-amber-950">
                        Help them out
                      </span>
                    ) : null}
                  </button>
                )
              })}
          </div>
        </div>
      ) : null}

      <p className="px-2 text-center text-[11px] font-semibold leading-relaxed text-clay-400">
        Rack is a coordination layer, not a surveillance one. No machine, load, or person is ever
        reported to the college.
      </p>
    </div>
  )
}
