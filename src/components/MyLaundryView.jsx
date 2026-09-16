import React, { useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import {
  DRYER_SETTINGS,
  HANDOFF_META,
  agoText,
  countdownText,
  isUrgent,
  machineLabel,
  minutesSince,
  secondsLeft,
} from '../data/derive.js'
import { PROMPT_PICKUP_WINDOW_MIN } from '../data/seed.js'
import { displayName } from '../data/aliases.js'
import { Card, EmptyState, GatedButton, Pill, SectionTitle } from './ui.jsx'
import HandoffEditor from './HandoffEditor.jsx'

function ProgressRing({ machine, now }) {
  const total = machine.cycleMin * 60
  const left = secondsLeft(machine, now)
  const pct = machine.state === 'running' ? Math.min(1, Math.max(0, 1 - left / total)) : 1
  const r = 30
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 72 72" className="h-[72px] w-[72px] shrink-0 -rotate-90">
      <circle cx="36" cy="36" r={r} fill="none" stroke="#EFE7D9" strokeWidth="7" />
      <circle
        cx="36"
        cy="36"
        r={r}
        fill="none"
        stroke={machine.state === 'running' ? '#00356B' : '#d97706'}
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        style={{ transition: 'stroke-dashoffset 400ms linear' }}
      />
    </svg>
  )
}

function ActiveLoad({ machine }) {
  const { now, dispatch } = useApp()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(machine.handoff || { mode: 'no_touch', dryerSetting: null, notes: '' })
  const urgent = isUrgent(machine, now)
  const h = machine.handoff
  const setting = h ? DRYER_SETTINGS.find((d) => d.id === h.dryerSetting) : null
  const waited = minutesSince(machine.finishedAt, now)

  return (
    <Card className={urgent ? 'border-amber-500 ring-2 ring-amber-200' : ''}>
      <div className="flex items-center gap-3.5 p-4">
        <div className="relative grid place-items-center">
          <ProgressRing machine={machine} now={now} />
          <span className="absolute text-[18px]" aria-hidden="true">
            {machine.state === 'running' ? '✻' : '🧺'}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.13em] text-clay-400">
            {machine.state === 'running' ? 'In progress' : 'Done — waiting on you'}
          </p>
          <p className="text-[19px] font-extrabold leading-tight text-clay-700">{machineLabel(machine)}</p>
          {machine.state === 'running' ? (
            <p className="font-mono text-[15px] font-extrabold tabular-nums text-yale" data-testid="my-countdown">
              {countdownText(machine, now)} <span className="font-sans text-[11px] uppercase tracking-wide text-clay-400">left</span>
            </p>
          ) : (
            <p className={`text-[14px] font-extrabold ${urgent ? 'text-amber-700' : 'text-amber-600'}`}>
              finished {waited} min ago
            </p>
          )}
        </div>
      </div>

      <div className="border-t border-cream-200 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-extrabold uppercase tracking-[0.13em] text-clay-400">Handoff preference</span>
          {h ? (
            <Pill
              className={
                h.mode === 'no_touch'
                  ? 'border-stone-300 bg-stone-100 text-stone-600'
                  : 'border-emerald-300 bg-emerald-100 text-emerald-800'
              }
            >
              <span aria-hidden="true">{HANDOFF_META[h.mode].glyph}</span>
              {HANDOFF_META[h.mode].short}
            </Pill>
          ) : null}
        </div>
        {h ? (
          <p className="mt-1 text-[13px] font-extrabold text-clay-700">{HANDOFF_META[h.mode].label}</p>
        ) : null}
        {setting ? <p className="text-[12.5px] font-extrabold text-clay-500">🔥 {setting.label}</p> : null}
        {h && h.notes ? (
          <p className="mt-1 text-[12.5px] font-semibold italic leading-relaxed text-clay-500">“{h.notes}”</p>
        ) : null}

        {editing ? (
          <div className="mt-3 rounded-2xl border border-cream-300 bg-cream-100/60 p-3.5">
            <HandoffEditor value={draft} onChange={setDraft} />
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="flex-1 rounded-xl border border-cream-300 bg-cream-50 px-3 py-2.5 text-[13.5px] font-extrabold text-clay-500"
              >
                Cancel
              </button>
              <GatedButton
                note={false}
                requireProximity={false}
                wrapperClassName="flex-[1.4]"
                onClick={() => {
                  dispatch({ type: 'UPDATE_HANDOFF', machineId: machine.id, handoff: draft })
                  setEditing(false)
                }}
              >
                Save
              </GatedButton>
            </div>
            <p className="mt-2 text-center text-[11px] font-semibold text-clay-400">
              Stating your preference doesn't touch the machine — this works from anywhere.
            </p>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            <GatedButton
              variant="quiet"
              note={false}
              requireProximity={false}
              data-testid="edit-handoff"
              onClick={() => {
                setDraft(machine.handoff || { mode: 'no_touch', dryerSetting: null, notes: '' })
                setEditing(true)
              }}
            >
              ✎ Edit handoff preference
            </GatedButton>
            {machine.state === 'finished' ? (
              <GatedButton onClick={() => dispatch({ type: 'PICKUP', machineId: machine.id })}>
                I picked it up{waited <= PROMPT_PICKUP_WINDOW_MIN ? ' · prompt bonus' : ''}
              </GatedButton>
            ) : null}
          </div>
        )}
      </div>
    </Card>
  )
}

/** Mocked lock-screen push, so the notification design is reviewable in-app. */
function PushPreview({ note, children }) {
  const { now } = useApp()
  return (
    <div className="rounded-2xl border border-clay-400/20 bg-white/80 p-3 shadow-soft backdrop-blur">
      <div className="mb-1.5 flex items-center gap-2">
        <span className="grid h-5 w-5 place-items-center rounded-[6px] bg-yale text-[10px] font-extrabold text-white">R</span>
        <span className="text-[10.5px] font-extrabold uppercase tracking-[0.13em] text-clay-400">Rack</span>
        <span className="ml-auto text-[10.5px] font-bold text-clay-400">{agoText(note.at, now)}</span>
      </div>
      <p className="text-[13.5px] font-extrabold leading-tight text-clay-700">{note.title}</p>
      <p className="mt-0.5 text-[12.5px] font-semibold leading-snug text-clay-500">{note.body}</p>
      {children}
    </div>
  )
}

export default function MyLaundryView() {
  const { state, dispatch, machines, me, userById } = useApp()

  const mine = machines.filter((m) => m.ownerId === state.currentUserId)
  const actionable = state.notifications.filter((n) => n.actionable && !n.resolved)
  const recent = state.notifications.filter((n) => !n.actionable).slice(0, 4)

  return (
    <div className="space-y-5 px-4 pb-6 pt-3">
      <div>
        <SectionTitle hint={`${displayName(me)}`}>My laundry</SectionTitle>
        {mine.length ? (
          <div className="space-y-3">
            {mine.map((m) => (
              <ActiveLoad key={m.id} machine={m} />
            ))}
          </div>
        ) : (
          <EmptyState
            glyph="🧺"
            title="Nothing in the wash"
            body="Claim an open machine from the Room tab and set a handoff preference while you are at it."
          >
            <GatedButton variant="quiet" note onClick={() => dispatch({ type: 'SET_TAB', tab: 'room' })}>
              Find an open machine
            </GatedButton>
          </EmptyState>
        )}
      </div>

      {actionable.length ? (
        <div>
          <SectionTitle>Needs your answer</SectionTitle>
          <div className="space-y-2.5">
            {actionable.map((n) => {
              const h = state.handoffs.find((x) => x.id === n.handoffId)
              const helper = h ? userById(h.helperId) : null
              return (
                <PushPreview key={n.id} note={n}>
                  <div className="mt-2.5 flex gap-2">
                    <GatedButton
                      note={false}
                      wrapperClassName="flex-[1.3]"
                      data-testid="confirm-good"
                      onClick={() => dispatch({ type: 'RESOLVE_HANDOFF', handoffId: n.handoffId, ok: true })}
                    >
                      ✓ Done right
                    </GatedButton>
                    <GatedButton
                      variant="quiet"
                      note={false}
                      wrapperClassName="flex-1"
                      onClick={() => dispatch({ type: 'RESOLVE_HANDOFF', handoffId: n.handoffId, ok: false })}
                    >
                      Not quite
                    </GatedButton>
                  </div>
                  <p className="mt-1.5 text-[10.5px] font-semibold leading-snug text-clay-400">
                    {helper ? `${displayName(helper)} followed your stated instructions.` : ''} “Not quite” only adjusts
                    karma quietly — nothing is shown to them.
                  </p>
                </PushPreview>
              )
            })}
          </div>
        </div>
      ) : null}

      <div>
        <SectionTitle hint="how it looks on your phone">Push preview</SectionTitle>
        <div className="rounded-2xl bg-gradient-to-b from-clay-700 via-clay-600 to-clay-500 p-3 shadow-inset">
          <p className="mb-2 text-center font-mono text-[11px] font-extrabold tracking-widest text-white/45">
            LOCK SCREEN
          </p>
          <div className="space-y-2.5">
            {recent.length ? (
              recent.map((n) => <PushPreview key={n.id} note={n} />)
            ) : (
              <p className="py-4 text-center text-[12px] font-semibold text-white/60">No notifications yet tonight.</p>
            )}
          </div>
        </div>
      </div>

      <div>
        <SectionTitle hint="given and received">Recent handoffs</SectionTitle>
        {state.handoffs.length ? (
          <div className="space-y-2">
            {state.handoffs.slice(0, 5).map((h) => {
              const helper = userById(h.helperId)
              const owner = userById(h.ownerId)
              const iHelped = h.helperId === state.currentUserId
              return (
                <Card key={h.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="text-[16px]" aria-hidden="true">
                    {h.status === 'awaiting_confirm' ? '⏳' : '🤝'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-extrabold text-clay-700">
                      {iHelped ? `You helped ${displayName(owner)}` : `${displayName(helper)} helped you`}
                    </p>
                    <p className="truncate text-[11.5px] font-semibold text-clay-400">
                      {h.machineLabel}
                      {h.targetLabel ? ` → ${h.targetLabel}` : ' → folding table'} ·{' '}
                      {h.status === 'awaiting_confirm' ? 'awaiting confirmation' : 'settled'}
                    </p>
                  </div>
                </Card>
              )
            })}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-cream-300 bg-cream-100/60 px-4 py-4 text-center text-[12px] font-semibold text-clay-400">
            Nothing yet this month.
          </p>
        )}
      </div>
    </div>
  )
}
