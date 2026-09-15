import React, { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { DRYER_SETTINGS, HANDOFF_META, machineLabel, minutesSince } from '../data/derive.js'
import { displayName } from '../data/aliases.js'
import { Modal } from './ui.jsx'
import HandoffEditor from './HandoffEditor.jsx'

function StepDots({ total, index }) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          className={[
            'h-1.5 rounded-full transition-all duration-300',
            i === index ? 'w-5 bg-yale' : i < index ? 'w-1.5 bg-yale/45' : 'w-1.5 bg-cream-300',
          ].join(' ')}
        />
      ))}
    </div>
  )
}

function ScanStep({ machine, onDone }) {
  const [phase, setPhase] = useState('scanning')
  const doneRef = useRef(onDone)
  doneRef.current = onDone

  // Timers are armed once per mount — the app re-renders four times a second,
  // so the callback identity must not restart the fake scan.
  useEffect(() => {
    const a = setTimeout(() => setPhase('success'), 1050)
    const b = setTimeout(() => doneRef.current(), 1950)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [])

  return (
    <div className="px-5 pb-6 pt-2 text-center" data-testid="scan-step">
      <p className="mb-4 text-[12.5px] font-semibold leading-relaxed text-clay-400">
        Point your camera at the sticker on {machineLabel(machine)}. Rack only unlocks actions for the
        machine you are standing at.
      </p>

      <div
        className={[
          'relative mx-auto h-44 w-44 overflow-hidden rounded-2xl border-4 transition-all duration-500',
          phase === 'success' ? 'border-emerald-500 bg-emerald-50' : 'border-yale/30 bg-clay-700/90',
        ].join(' ')}
      >
        {phase === 'scanning' ? (
          <>
            <div className="absolute inset-0 grid place-items-center">
              <div className="grid grid-cols-4 grid-rows-4 gap-1 opacity-70">
                {Array.from({ length: 16 }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-5 w-5 rounded-[3px] ${[0, 1, 4, 5, 2, 7, 8, 11, 13, 14].includes(i) ? 'bg-cream-100' : 'bg-cream-100/20'}`}
                  />
                ))}
              </div>
            </div>
            <div className="absolute inset-x-0 top-0 h-1.5 animate-scan-sweep bg-emerald-300 shadow-[0_0_18px_4px_rgba(110,231,183,0.75)]" />
            <div className="absolute inset-2 rounded-xl border-2 border-dashed border-cream-100/40" />
          </>
        ) : (
          <div className="absolute inset-0 grid animate-pop-in place-items-center">
            <div className="text-center">
              <div className="text-5xl" aria-hidden="true">
                ✅
              </div>
              <p className="mt-2 text-[13px] font-extrabold text-emerald-800">{machineLabel(machine)} verified</p>
            </div>
          </div>
        )}
      </div>

      <p className="mt-4 text-[13px] font-extrabold text-clay-600" data-testid="scan-status">
        {phase === 'scanning' ? 'Scanning machine QR…' : 'Proximity confirmed'}
      </p>
      <p className="mt-1 text-[11px] font-semibold text-clay-400">
        {phase === 'scanning' ? 'Hold steady' : 'Unlocking the next step…'}
      </p>
    </div>
  )
}

function InstructionsStep({ machine, onNext, onCancel }) {
  const { now, userById } = useApp()
  const owner = userById(machine.ownerId)
  const h = machine.handoff || { mode: 'table', notes: '' }
  const setting = DRYER_SETTINGS.find((d) => d.id === h.dryerSetting)

  return (
    <div className="px-5 pb-6 pt-1">
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-amber-700">
          {displayName(owner)} asked for this
        </p>
        <p className="mt-1.5 flex items-center gap-2 text-[16px] font-extrabold text-amber-950">
          <span aria-hidden="true">{HANDOFF_META[h.mode].glyph}</span>
          {HANDOFF_META[h.mode].label}
        </p>
        {h.mode === 'dryer' && setting ? (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-100 px-2.5 py-1 text-[12px] font-extrabold text-amber-900">
            🔥 {setting.label}
          </p>
        ) : null}
        {h.notes ? (
          <p className="mt-2.5 rounded-xl border border-amber-300/70 bg-cream-50 px-3 py-2 text-[13px] font-semibold italic leading-relaxed text-clay-700">
            “{h.notes}”
          </p>
        ) : null}
        <p className="mt-2.5 text-[11.5px] font-semibold text-amber-800">
          Finished {minutesSince(machine.finishedAt, now)} minutes ago · {machineLabel(machine)}
        </p>
      </div>

      <p className="mt-3.5 text-[12px] font-semibold leading-relaxed text-clay-400">
        Do only what they asked for. If anything looks off — a delicate you are unsure about, a note
        you cannot follow — back out. Nobody is penalized for leaving a load alone.
      </p>

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-xl border border-cream-300 bg-cream-100 px-4 py-3 text-[14px] font-extrabold text-clay-500 transition hover:bg-cream-200"
        >
          Not right now
        </button>
        <button
          type="button"
          onClick={onNext}
          data-testid="help-accept"
          className="flex-[1.4] rounded-xl bg-yale px-4 py-3 text-[14px] font-extrabold text-white shadow-soft transition hover:bg-yale-700 active:scale-[0.985]"
        >
          I'll do it →
        </button>
      </div>
    </div>
  )
}

function ChecklistStep({ machine, flow, onSet, onConfirm }) {
  const { machines } = useApp()
  const h = machine.handoff || { mode: 'table' }
  const setting = DRYER_SETTINGS.find((d) => d.id === h.dryerSetting)
  const openDryers = machines.filter((m) => m.kind === 'dryer' && m.state === 'open')

  const items =
    h.mode === 'dryer'
      ? [
          { id: 'moved', label: `Everything moved out of ${machineLabel(machine)}` },
          { id: 'setting', label: `Dryer set to ${setting ? setting.label.toLowerCase() : 'the stated setting'}` },
          ...(h.notes ? [{ id: 'note', label: 'Followed their note' }] : []),
        ]
      : [
          { id: 'table', label: 'Load is stacked on the folding table' },
          { id: 'empty', label: `Drum of ${machineLabel(machine)} is empty` },
          ...(h.notes ? [{ id: 'note', label: 'Followed their note' }] : []),
        ]

  const needsDryer = h.mode === 'dryer'
  const allChecked = items.every((i) => flow.checks[i.id])
  const ready = allChecked && (!needsDryer || !!flow.targetDryerId || openDryers.length === 0)

  return (
    <div className="px-5 pb-6 pt-1">
      {needsDryer ? (
        <div className="mb-3">
          <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-clay-400">
            Which dryer did you use?
          </p>
          {openDryers.length ? (
            <div className="flex flex-wrap gap-1.5">
              {openDryers.map((d) => {
                const active = flow.targetDryerId === d.id
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onSet({ targetDryerId: d.id })}
                    className={[
                      'rounded-lg border px-3 py-1.5 text-[12.5px] font-extrabold transition',
                      active ? 'border-yale bg-yale text-white' : 'border-cream-300 bg-cream-100 text-clay-600 hover:bg-cream-200',
                    ].join(' ')}
                  >
                    Dryer {d.num}
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-cream-300 bg-cream-100 px-3 py-2 text-[12px] font-semibold text-clay-400">
              No dryers free right now — the load goes to the folding table instead.
            </p>
          )}
        </div>
      ) : null}

      {h.notes ? (
        <p className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[12.5px] font-semibold italic leading-relaxed text-amber-900">
          “{h.notes}”
        </p>
      ) : null}

      <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-clay-400">Confirm what you did</p>
      <div className="space-y-1.5">
        {items.map((i) => {
          const on = !!flow.checks[i.id]
          return (
            <button
              key={i.id}
              type="button"
              data-testid={`check-${i.id}`}
              onClick={() => onSet({ checks: { ...flow.checks, [i.id]: !on } })}
              className={[
                'flex w-full items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left transition-all duration-200',
                on ? 'border-emerald-400 bg-emerald-50' : 'border-cream-300 bg-cream-100/60',
              ].join(' ')}
            >
              <span
                className={[
                  'grid h-[20px] w-[20px] shrink-0 place-items-center rounded-md border-2 text-[12px] font-extrabold transition',
                  on ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-clay-400/50 bg-cream-50 text-transparent',
                ].join(' ')}
                aria-hidden="true"
              >
                ✓
              </span>
              <span className={`text-[13px] font-extrabold ${on ? 'text-emerald-900' : 'text-clay-600'}`}>{i.label}</span>
            </button>
          )
        })}
      </div>

      <button
        type="button"
        disabled={!ready}
        onClick={ready ? onConfirm : undefined}
        data-testid="help-confirm"
        className={[
          'mt-4 w-full rounded-xl px-4 py-3 text-[15px] font-extrabold transition-all duration-200',
          ready
            ? 'bg-yale text-white shadow-soft hover:bg-yale-700 active:scale-[0.985]'
            : 'cursor-not-allowed border border-dashed border-clay-400/50 bg-cream-200 text-clay-400',
        ].join(' ')}
      >
        Done — tell them
      </button>
      {!ready ? (
        <p className="mt-1.5 text-center text-[11px] font-semibold text-clay-400">
          Tick everything you actually did. Honesty is the whole system.
        </p>
      ) : null}
    </div>
  )
}

function DoneStep({ title, body, onClose }) {
  return (
    <div className="px-5 pb-6 pt-2 text-center" data-testid="flow-done">
      <div className="mx-auto grid h-16 w-16 animate-pop-in place-items-center rounded-full bg-emerald-100 text-4xl">
        <span aria-hidden="true">🎉</span>
      </div>
      <p className="mt-3 text-[17px] font-extrabold text-clay-700">{title}</p>
      <p className="mx-auto mt-1.5 max-w-[17rem] text-[12.5px] font-semibold leading-relaxed text-clay-400">{body}</p>
      <button
        type="button"
        onClick={onClose}
        className="mt-4 w-full rounded-xl bg-yale px-4 py-3 text-[15px] font-extrabold text-white shadow-soft transition hover:bg-yale-700"
      >
        Done
      </button>
    </div>
  )
}

export default function FlowModal() {
  const { state, dispatch, machines, userById } = useApp()
  const flow = state.flow
  const [prefs, setPrefs] = useState({ mode: 'no_touch', dryerSetting: null, notes: '' })
  const [result, setResult] = useState(null)

  const machine = flow ? machines.find((m) => m.id === flow.machineId) : null

  useEffect(() => {
    if (flow && flow.step === 'scan') setResult(null)
    if (flow && flow.type === 'claim' && flow.step === 'scan') {
      setPrefs({ mode: 'no_touch', dryerSetting: null, notes: '' })
    }
  }, [flow && flow.step, flow && flow.machineId])

  if (!flow || !machine) return null

  const close = () => dispatch({ type: 'FLOW_CANCEL' })
  const setFlow = (patch) => dispatch({ type: 'FLOW_SET', patch })

  const isClaim = flow.type === 'claim'
  const stepOrder = isClaim ? ['scan', 'prefs', 'done'] : ['instructions', 'scan', 'checklist', 'done']
  const stepIndex = Math.max(0, stepOrder.indexOf(flow.step))

  const headings = {
    scan: 'Scan the machine',
    prefs: 'Set your handoff preference',
    instructions: 'What they asked for',
    checklist: 'Confirm the handoff',
    done: 'All set',
  }

  const handleClaim = () => {
    dispatch({ type: 'CLAIM', machineId: machine.id, handoff: prefs })
    setResult({
      title: `${machineLabel(machine)} started`,
      body:
        prefs.mode === 'no_touch'
          ? 'Locked to you. We will nudge you the moment it finishes.'
          : `Neighbours can help once it finishes: ${HANDOFF_META[prefs.mode].label.toLowerCase()}.`,
    })
    setFlow({ step: 'done' })
  }

  const handleHelp = () => {
    const owner = userById(machine.ownerId)
    const target = flow.targetDryerId ? machines.find((m) => m.id === flow.targetDryerId) : null
    dispatch({ type: 'COMPLETE_HELP', machineId: machine.id, targetDryerId: flow.targetDryerId })
    setResult({
      title: 'Thank you for that',
      body: target
        ? `${machineLabel(machine)} is free and ${machineLabel(target)} is running. ${displayName(owner)} gets a nudge to confirm — karma lands then.`
        : `${machineLabel(machine)} is free again. ${displayName(owner)} gets a nudge to confirm — karma lands then.`,
    })
    setFlow({ step: 'done' })
  }

  return (
    <Modal open onClose={flow.step === 'scan' ? undefined : close} labelledBy="flow-title">
      <div className="flex items-center justify-between gap-3 border-b border-cream-200 px-5 py-3.5">
        <div className="min-w-0">
          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.13em] text-clay-400">
            {isClaim ? 'Claim a machine' : 'Help a neighbor'}
          </p>
          <h3 id="flow-title" className="truncate text-[16px] font-extrabold text-clay-700">
            {headings[flow.step]}
          </h3>
        </div>
        <StepDots total={stepOrder.length} index={stepIndex} />
      </div>

      {flow.step === 'scan' ? (
        <ScanStep machine={machine} onDone={() => setFlow({ step: isClaim ? 'prefs' : 'checklist' })} />
      ) : null}

      {flow.step === 'instructions' ? (
        <InstructionsStep machine={machine} onCancel={close} onNext={() => setFlow({ step: 'scan' })} />
      ) : null}

      {flow.step === 'prefs' ? (
        <div className="px-5 pb-6 pt-3">
          <HandoffEditor value={prefs} onChange={setPrefs} />
          <button
            type="button"
            onClick={handleClaim}
            data-testid="claim-start"
            className="mt-4 w-full rounded-xl bg-yale px-4 py-3 text-[15px] font-extrabold text-white shadow-soft transition hover:bg-yale-700 active:scale-[0.985]"
          >
            Start the load
          </button>
        </div>
      ) : null}

      {flow.step === 'checklist' ? (
        <ChecklistStep machine={machine} flow={flow} onSet={setFlow} onConfirm={handleHelp} />
      ) : null}

      {flow.step === 'done' && result ? <DoneStep title={result.title} body={result.body} onClose={close} /> : null}
    </Modal>
  )
}
