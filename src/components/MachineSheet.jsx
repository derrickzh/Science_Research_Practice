import React, { useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import {
  DRYER_SETTINGS,
  HANDOFF_META,
  STATE_META,
  agoText,
  countdownText,
  isUrgent,
  machineLabel,
  minutesSince,
} from '../data/derive.js'
import { displayName } from '../data/aliases.js'
import { PROMPT_PICKUP_WINDOW_MIN } from '../data/seed.js'
import { GatedButton, Pill, Sheet } from './ui.jsx'
import StatusSource from './StatusSource.jsx'
import HandoffEditor from './HandoffEditor.jsx'

const BROKEN_REASONS = [
  'Will not start / no power',
  'Drum does not spin',
  'Leaking water',
  'Door will not latch',
  'Still soaking wet after a full cycle',
]

export default function MachineSheet() {
  const { state, dispatch, machines, now, userById } = useApp()
  const machine = machines.find((m) => m.id === state.sheetMachineId)
  const [flagOpen, setFlagOpen] = useState(false)
  const [editingPref, setEditingPref] = useState(false)
  const [draft, setDraft] = useState(null)

  const close = () => {
    setFlagOpen(false)
    setEditingPref(false)
    dispatch({ type: 'CLOSE_SHEET' })
  }

  if (!machine) return null

  const meta = STATE_META[machine.state]
  const mine = machine.ownerId === state.currentUserId
  const owner = userById(machine.ownerId)
  const urgent = isUrgent(machine, now)
  const h = machine.handoff
  const setting = h ? DRYER_SETTINGS.find((d) => d.id === h.dryerSetting) : null

  const startEdit = () => {
    setDraft(h ? { ...h, notes: h.notes || '' } : { mode: 'no_touch', dryerSetting: null, notes: '' })
    setEditingPref(true)
  }

  const title = (
    <div className="min-w-0">
      <p className="text-[10.5px] font-extrabold uppercase tracking-[0.13em] text-clay-400">
        Bay {machine.col + 1} · {machine.kind === 'washer' ? 'bottom' : 'top'} of the stack
      </p>
      <h3 className="truncate text-[20px] font-extrabold leading-tight text-clay-700">{machineLabel(machine)}</h3>
    </div>
  )

  return (
    <Sheet open onClose={close} title={title}>
      {/* headline state */}
      <div
        className={[
          'mb-3 flex items-center gap-3 rounded-2xl border-2 p-3.5',
          urgent ? 'border-amber-600 bg-amber-100 animate-urgent-pulse' : meta.tile,
        ].join(' ')}
      >
        <span className={`text-3xl ${machine.state === 'running' ? 'inline-block animate-tumble' : ''}`} aria-hidden="true">
          {meta.glyph}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-extrabold leading-tight">{meta.label}</p>
          {machine.state === 'running' ? (
            <p className="font-mono text-[13px] font-extrabold tabular-nums opacity-80">
              {countdownText(machine, now)} remaining
            </p>
          ) : machine.state === 'finished' ? (
            <p className="text-[13px] font-extrabold opacity-80">
              done {minutesSince(machine.finishedAt, now)} min ago
              {urgent ? ' · someone is waiting on this machine' : ''}
            </p>
          ) : machine.state === 'broken' ? (
            <p className="text-[12.5px] font-semibold opacity-80">{machine.brokenReason}</p>
          ) : (
            <p className="text-[13px] font-extrabold opacity-80">Ready to claim</p>
          )}
        </div>
      </div>

      {/* owner + handoff instructions */}
      {machine.ownerId ? (
        <div className="mb-3 rounded-2xl border border-cream-300 bg-cream-100/70 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-extrabold text-clay-700">
              {mine ? 'Your load' : displayName(owner)}
            </p>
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

          {h && h.mode !== 'no_touch' ? (
            <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5">
              <p className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-amber-700">Stated instructions</p>
              <p className="mt-1 text-[13.5px] font-extrabold text-amber-950">{HANDOFF_META[h.mode].label}</p>
              {setting ? <p className="mt-0.5 text-[12.5px] font-extrabold text-amber-800">🔥 {setting.label}</p> : null}
              {h.notes ? (
                <p className="mt-1.5 text-[12.5px] font-semibold italic leading-relaxed text-clay-600">“{h.notes}”</p>
              ) : null}
            </div>
          ) : h ? (
            <p className="mt-1.5 text-[12px] font-semibold leading-relaxed text-clay-400">
              Marked “do not touch”. Leave it be — that is a complete answer.
            </p>
          ) : null}

          {machine.movedFromId ? (
            <p className="mt-2 text-[11.5px] font-semibold text-clay-400">
              🌀 Moved here from {machine.movedFromId} by a neighbor.
            </p>
          ) : null}
        </div>
      ) : null}

      {/* status provenance */}
      <div className="mb-3">
        <StatusSource machine={machine} />
      </div>

      {/* actions */}
      <div className="space-y-2.5">
        {machine.state === 'open' ? (
          <GatedButton onClick={() => dispatch({ type: 'START_FLOW', flowType: 'claim', machineId: machine.id })} data-testid="claim-action">
            Claim {machineLabel(machine)} · scan to start
          </GatedButton>
        ) : null}

        {machine.state === 'finished' && mine ? (
          <GatedButton onClick={() => dispatch({ type: 'PICKUP', machineId: machine.id })} data-testid="pickup-action">
            I picked it up
            {minutesSince(machine.finishedAt, now) <= PROMPT_PICKUP_WINDOW_MIN ? ' · prompt bonus' : ''}
          </GatedButton>
        ) : null}

        {machine.state === 'finished' && !mine && machine.handoffStatus === 'open' ? (
          <GatedButton
            variant="amber"
            data-testid="help-action"
            onClick={() => dispatch({ type: 'START_FLOW', flowType: 'help', machineId: machine.id })}
          >
            🤝 Help them out · scan to start
          </GatedButton>
        ) : null}

        {machine.state === 'finished' && !mine && machine.handoffStatus !== 'open' ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-stone-100/70 px-4 py-3 text-center">
            <p className="text-[13px] font-extrabold text-stone-600">🔒 {displayName(owner)} asked that nobody move this</p>
            <p className="mt-0.5 text-[11.5px] font-semibold text-stone-500">Rack will keep nudging them instead.</p>
          </div>
        ) : null}

        {mine && machine.state !== 'open' && machine.state !== 'broken' ? (
          editingPref ? (
            <div className="rounded-2xl border border-cream-300 bg-cream-100/60 p-3.5">
              <HandoffEditor value={draft} onChange={setDraft} />
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPref(false)}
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
                    setEditingPref(false)
                  }}
                >
                  Save preference
                </GatedButton>
              </div>
              <p className="mt-2 text-center text-[11px] font-semibold text-clay-400">
                Stating your preference doesn't touch the machine — this works from anywhere.
              </p>
            </div>
          ) : (
            <GatedButton variant="quiet" requireProximity={false} onClick={startEdit} note={false} data-testid="edit-pref">
              ✎ Change handoff preference
            </GatedButton>
          )
        ) : null}

        {machine.state !== 'broken' ? (
          flagOpen ? (
            <div className="animate-fade-in rounded-2xl border border-cream-300 bg-cream-100/60 p-3.5">
              <p className="mb-2 text-[12.5px] font-extrabold text-clay-700">What is wrong with it?</p>
              <div className="space-y-1.5">
                {BROKEN_REASONS.map((r) => (
                  <GatedButton
                    key={r}
                    variant="ghost"
                    note={false}
                    className="text-left text-[13px]"
                    onClick={() => {
                      dispatch({ type: 'FLAG_BROKEN', machineId: machine.id, reason: r })
                      setFlagOpen(false)
                      close()
                    }}
                  >
                    {r}
                  </GatedButton>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setFlagOpen(false)}
                className="mt-2 w-full rounded-xl px-3 py-2 text-[12.5px] font-extrabold text-clay-400"
              >
                Never mind
              </button>
            </div>
          ) : (
            <GatedButton variant="danger" note={false} onClick={() => setFlagOpen(true)} data-testid="flag-broken">
              ⚑ Flag as out of order
            </GatedButton>
          )
        ) : (
          <GatedButton variant="quiet" note={false} onClick={() => dispatch({ type: 'UNFLAG_BROKEN', machineId: machine.id })}>
            ✓ It works again
          </GatedButton>
        )}
      </div>

      <p className="mt-4 text-center text-[11px] font-semibold leading-relaxed text-clay-400">
        Rack last confirmed this {agoText(machine.appRecord.updatedAt, now)} — no sensors, just check-ins. Never
        reported to the college.
      </p>
    </Sheet>
  )
}
