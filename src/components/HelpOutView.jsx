import React from 'react'
import { useApp } from '../context/AppContext.jsx'
import {
  DRYER_SETTINGS,
  HANDOFF_META,
  isUrgent,
  machineLabel,
  minutesSince,
  needsHelp,
} from '../data/derive.js'
import { KARMA } from '../data/seed.js'
import { displayName } from '../data/aliases.js'
import { Card, EmptyState, GatedButton, Pill, SectionTitle } from './ui.jsx'
import StatusSource from './StatusSource.jsx'

function QueueCard({ machine }) {
  const { now, dispatch, userById, state } = useApp()
  const owner = userById(machine.ownerId)
  const h = machine.handoff
  const setting = DRYER_SETTINGS.find((d) => d.id === h.dryerSetting)
  const mins = minutesSince(machine.finishedAt, now)
  const urgent = isUrgent(machine, now)

  return (
    <Card className={urgent ? 'border-amber-500 ring-2 ring-amber-200' : 'border-amber-300'}>
      <div className="flex items-start gap-3 px-4 pb-2 pt-3.5">
        <span className={`text-2xl ${urgent ? 'animate-pulse' : ''}`} aria-hidden="true">
          🧺
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-[16px] font-extrabold leading-tight text-clay-700">{machineLabel(machine)}</p>
            <Pill
              className={
                urgent ? 'border-amber-500 bg-amber-100 text-amber-900' : 'border-cream-300 bg-cream-100 text-clay-500'
              }
            >
              {mins} min
            </Pill>
          </div>
          <p className="text-[12px] font-semibold text-clay-400">{displayName(owner)}</p>
        </div>
      </div>

      <div className="mx-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5">
        <p className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-amber-700">Their instructions</p>
        <p className="mt-1 flex items-center gap-1.5 text-[14px] font-extrabold text-amber-950">
          <span aria-hidden="true">{HANDOFF_META[h.mode].glyph}</span>
          {HANDOFF_META[h.mode].label}
        </p>
        {setting ? (
          <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-100 px-2.5 py-[3px] text-[12px] font-extrabold text-amber-900">
            🔥 {setting.label}
          </p>
        ) : null}
        {h.notes ? (
          <p className="mt-2 rounded-lg border border-amber-300/70 bg-cream-50 px-2.5 py-1.5 text-[12.5px] font-semibold italic leading-relaxed text-clay-700">
            “{h.notes}”
          </p>
        ) : null}
      </div>

      <div className="px-4 pb-1 pt-2.5">
        <StatusSource machine={machine} compact />
      </div>

      <div className="px-4 pb-4 pt-1.5">
        <GatedButton
          variant="amber"
          data-testid={`help-${machine.id}`}
          onClick={() => dispatch({ type: 'START_FLOW', flowType: 'help', machineId: machine.id })}
        >
          🤝 Help them out · +{KARMA.HELP_CONFIRMED} karma
        </GatedButton>
        {state.inRoom ? (
          <p className="mt-1.5 text-center text-[11px] font-semibold text-clay-400">
            You will scan {machineLabel(machine)} first, then confirm what you did.
          </p>
        ) : null}
      </div>
    </Card>
  )
}

export default function HelpOutView() {
  const { machines, now, state } = useApp()

  const queue = machines
    .filter((m) => needsHelp(m) && m.ownerId !== state.currentUserId)
    .sort((a, b) => a.finishedAt - b.finishedAt)

  const locked = machines.filter((m) => m.state === 'finished' && m.handoffStatus !== 'open')

  return (
    <div className="space-y-5 px-4 pb-6 pt-3">
      <Card className="bg-yale-50/70 px-4 py-3.5">
        <p className="text-[14px] font-extrabold leading-snug text-yale">
          Moving a stranger's clothes is only awkward when you are guessing.
        </p>
        <p className="mt-1 text-[12px] font-semibold leading-relaxed text-clay-500">
          Everything in this queue has explicit permission and written instructions from its owner.
          If it is not listed here, leave it alone.
        </p>
      </Card>

      <div>
        <SectionTitle hint={queue.length ? `${queue.length} waiting` : null}>Open handoffs</SectionTitle>
        {queue.length ? (
          <div className="space-y-3">
            {queue.map((m) => (
              <QueueCard key={m.id} machine={m} />
            ))}
          </div>
        ) : (
          <EmptyState
            glyph="🌤"
            title="Nobody needs a hand"
            body="Every finished load either has its owner on the way or is marked do-not-touch. Check back in a bit."
          />
        )}
      </div>

      {locked.length ? (
        <div>
          <SectionTitle>Hands off</SectionTitle>
          <div className="space-y-2">
            {locked.map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-3 rounded-2xl border border-dashed border-stone-300 bg-stone-100/60 px-3.5 py-2.5"
              >
                <span className="text-[15px]" aria-hidden="true">
                  🔒
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-extrabold text-stone-600">{machineLabel(m)}</p>
                  <p className="text-[11.5px] font-semibold text-stone-500">
                    Owner asked that nobody move it · {minutesSince(m.finishedAt, now)} min
                  </p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-2 px-1 text-[11px] font-semibold leading-relaxed text-clay-400">
            “Do not touch” is a valid answer and carries no penalty. Rack nudges the owner instead.
          </p>
        </div>
      ) : null}
    </div>
  )
}
