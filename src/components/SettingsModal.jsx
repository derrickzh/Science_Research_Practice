import React from 'react'
import { DEMO_SPEED, useApp } from '../context/AppContext.jsx'
import { displayName } from '../data/aliases.js'
import { KARMA, PROMPT_PICKUP_WINDOW_MIN } from '../data/seed.js'
import { monthName } from '../data/derive.js'
import { Modal } from './ui.jsx'

export default function SettingsModal() {
  const { state, dispatch, me, now } = useApp()
  if (!state.settingsOpen) return null

  const close = () => dispatch({ type: 'CLOSE_SETTINGS' })

  return (
    <Modal open onClose={close} labelledBy="settings-title">
      <div className="flex items-center justify-between border-b border-cream-200 px-5 py-3.5">
        <h3 id="settings-title" className="text-[16px] font-extrabold text-clay-700">
          Settings
        </h3>
        <button
          type="button"
          onClick={close}
          aria-label="Close settings"
          className="rounded-full bg-cream-200 px-2.5 py-1 text-[13px] font-extrabold text-clay-500 transition hover:bg-cream-300"
        >
          ✕
        </button>
      </div>

      <div className="max-h-[70vh] space-y-4 overflow-y-auto px-5 py-4 no-scrollbar">
        <div className="rounded-2xl border border-cream-300 bg-cream-100/70 p-3.5">
          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-clay-400">Your handle</p>
          <p className="mt-1 text-[21px] font-extrabold leading-tight text-yale" data-testid="settings-alias">
            {displayName(me)}
          </p>
          <p className="mt-1.5 text-[11.5px] font-semibold leading-relaxed text-clay-400">
            Handles are assigned from a fixed pool — never typed. Yours stays put for all of{' '}
            {monthName(now)} so karma, handoffs and standings remain attributable to one person
            without naming them. It rerolls automatically on the 1st.
          </p>
          <button
            type="button"
            data-testid="reroll-alias"
            onClick={() => dispatch({ type: 'REROLL_ALIAS' })}
            className="mt-3 w-full rounded-xl border border-yale/25 bg-yale-50 px-4 py-2.5 text-[13.5px] font-extrabold text-yale transition hover:bg-yale-100 active:scale-[0.985]"
          >
            🎲 Reroll handle (once per month)
          </button>
        </div>

        <div className="rounded-2xl border border-cream-300 bg-cream-100/70 p-3.5">
          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-clay-400">Proximity</p>
          <p className="mt-1 text-[13px] font-extrabold text-clay-700">
            {state.inRoom ? '📍 In the laundry room' : '🛏 Viewing remotely'}
          </p>
          <p className="mt-1 text-[11.5px] font-semibold leading-relaxed text-clay-400">
            Anyone can look at the room from anywhere. Claiming a machine, setting a handoff, helping
            someone, confirming a handoff or flagging a machine broken all require scanning the QR
            sticker on the machine itself.
          </p>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_PROXIMITY', inRoom: !state.inRoom })}
            className="mt-3 w-full rounded-xl border border-cream-300 bg-cream-50 px-4 py-2.5 text-[13.5px] font-extrabold text-clay-600 transition hover:bg-cream-200"
          >
            Switch to {state.inRoom ? 'Remote' : 'In laundry room'}
          </button>
        </div>

        <div className="rounded-2xl border border-cream-300 bg-cream-100/70 p-3.5">
          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-clay-400">How karma works</p>
          <ul className="mt-2 space-y-1.5">
            {[
              [`+${KARMA.PROMPT_PICKUP}`, `Picking your own load up within ${PROMPT_PICKUP_WINDOW_MIN} minutes`],
              [`+${KARMA.PICKUP}`, 'Picking your own load up at all'],
              [`+${KARMA.HELP_CONFIRMED}`, 'A handoff the owner confirms was done right'],
              [`+${KARMA.FLAG_BROKEN}`, 'Flagging a machine that is out of order'],
            ].map(([d, l]) => (
              <li key={l} className="flex items-start gap-2">
                <span className="shrink-0 rounded-md bg-emerald-100 px-1.5 py-[2px] font-mono text-[11px] font-extrabold text-emerald-800">
                  {d}
                </span>
                <span className="text-[12px] font-semibold leading-snug text-clay-500">{l}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2.5 border-t border-dashed border-cream-300 pt-2 text-[11.5px] font-semibold leading-relaxed text-clay-400">
            Points are never deducted for a late pickup, and there is no board for it. The single
            deduction in Rack is a handoff the owner says was done wrong — applied quietly, never
            shown to anyone, never sent to the college.
          </p>
        </div>

        <div className="rounded-2xl border border-cream-300 bg-cream-100/70 p-3.5">
          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-clay-400">Demo mode</p>
          <p className="mt-1 text-[11.5px] font-semibold leading-relaxed text-clay-400">
            Runs Rack's internal clock at {DEMO_SPEED}× so a full cycle — running, finished, handed
            off by a neighbor — plays out in about fifteen seconds. Toggle it off to return to real
            time.
          </p>
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'TOGGLE_DEMO' })
              close()
            }}
            className="mt-3 w-full rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-[13.5px] font-extrabold text-amber-900 transition hover:bg-amber-100"
          >
            {state.demo.active ? 'Turn demo mode off' : 'Turn demo mode on'}
          </button>
        </div>

        <p className="pb-1 text-center text-[10.5px] font-semibold leading-relaxed text-clay-400">
          Prototype · no backend, no camera, no data leaves this device.
        </p>
      </div>
    </Modal>
  )
}
