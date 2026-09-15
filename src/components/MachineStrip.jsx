import React, { useEffect, useRef } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { WASHER_COLUMNS } from '../data/seed.js'
import { STATE_META, countdownText, isUrgent, minutesSince, needsHelp, statusSource } from '../data/derive.js'

function MachineTile({ machine, onOpen, isFocus }) {
  const { now, state } = useApp()
  const meta = STATE_META[machine.state]
  const src = statusSource(machine, now)
  const urgent = isUrgent(machine, now)
  const help = needsHelp(machine)
  const mine = machine.ownerId === state.currentUserId

  const base =
    'relative flex h-[112px] w-full flex-col items-center justify-start gap-0.5 overflow-hidden rounded-xl border-2 px-1.5 pt-2 pb-1.5 text-center transition-all duration-300 active:scale-[0.97]'

  const tone = urgent ? 'bg-amber-100 border-amber-600 text-amber-950' : meta.tile

  return (
    <div className="relative">
      {/* badges live outside the clipped tile so they can overhang the edge */}
      {src.conflict || mine ? (
        <div className="pointer-events-none absolute -top-2 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1">
          {src.conflict ? (
            <span
              title="Sensor and student report disagree"
              className="animate-urgent-pulse whitespace-nowrap rounded-full border border-amber-500 bg-cream-50 px-1.5 py-[1px] text-[9px] font-extrabold text-amber-800 shadow-soft"
            >
              ⚠ ?
            </span>
          ) : null}
          {mine ? (
            <span className="whitespace-nowrap rounded-full border border-yale bg-yale px-1.5 py-[1px] text-[9px] font-extrabold uppercase tracking-wide text-white shadow-soft">
              Yours
            </span>
          ) : null}
        </div>
      ) : null}

      <button
        type="button"
        onClick={onOpen}
        aria-label={`${machine.kind === 'washer' ? 'Washer' : 'Dryer'} ${machine.num}, ${meta.label}`}
        data-testid={`machine-${machine.id}`}
        data-state={machine.state}
        className={[
          base,
          tone,
          urgent ? 'animate-urgent-pulse' : '',
          isFocus ? 'ring-4 ring-yale/35 ring-offset-2 ring-offset-cream-100' : '',
          machine.state === 'broken' ? 'opacity-80' : '',
        ].join(' ')}
      >
        <div className="flex w-full items-center justify-between">
          <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-70">
            {machine.kind === 'washer' ? 'W' : 'D'}
            {machine.num}
          </span>
          <span className={`h-2 w-2 rounded-full ${meta.dot}`} aria-hidden="true" />
        </div>

        <span className={`text-[20px] leading-none ${machine.state === 'running' ? 'inline-block animate-tumble' : ''}`} aria-hidden="true">
          {meta.glyph}
        </span>

        {machine.state === 'running' ? (
          <>
            <span className="whitespace-nowrap font-mono text-[13px] font-extrabold leading-tight tabular-nums">
              {countdownText(machine, now)}
            </span>
            <span className="text-[8.5px] font-bold uppercase tracking-wide opacity-70">left</span>
          </>
        ) : machine.state === 'finished' ? (
          <>
            <span className="whitespace-nowrap text-[12.5px] font-extrabold leading-tight">
              {minutesSince(machine.finishedAt, now)}m ago
            </span>
            {help ? (
              <span className="mt-[1px] whitespace-nowrap rounded-full bg-amber-600 px-1.5 py-[1px] text-[8px] font-extrabold uppercase tracking-wide text-white">
                🤝 Help
              </span>
            ) : (
              <span className="text-[8.5px] font-bold uppercase tracking-wide opacity-70">do not touch</span>
            )}
          </>
        ) : machine.state === 'open' ? (
          <>
            <span className="text-[12.5px] font-extrabold leading-tight">Open</span>
            <span className="text-[8.5px] font-bold uppercase tracking-wide opacity-70">ready</span>
          </>
        ) : (
          <>
            <span className="whitespace-nowrap text-[11.5px] font-extrabold leading-tight">Out of order</span>
            <span className="text-[8.5px] font-bold uppercase tracking-wide opacity-70">reported</span>
          </>
        )}

        <span
          className={[
            'mt-auto w-full truncate whitespace-nowrap text-[8.5px] font-bold leading-tight',
            src.hasReport ? 'text-yale/80' : src.sensorStale ? 'italic opacity-50' : 'opacity-55',
          ].join(' ')}
        >
          {src.hasReport
            ? '● student'
            : src.sensorStale
              ? 'sensor · stale'
              : `sensor · ${src.sensorAge < 1 ? 'now' : `${src.sensorAge}m`}`}
          </span>
      </button>
    </div>
  )
}

function ShelfSlot() {
  return (
    <div className="flex h-[112px] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-cream-300 bg-cream-100/50 px-2 text-center">
      <span className="text-[17px] opacity-45" aria-hidden="true">
        🧺
      </span>
      <span className="mt-1 text-[9px] font-extrabold uppercase leading-tight tracking-wider text-clay-400">
        Folding
        <br />
        table
      </span>
    </div>
  )
}

export default function MachineStrip() {
  const { state, dispatch, machines } = useApp()
  const scrollerRef = useRef(null)
  const tileRefs = useRef({})

  const washers = machines.filter((m) => m.kind === 'washer').sort((a, b) => a.num - b.num)
  const dryers = machines.filter((m) => m.kind === 'dryer').sort((a, b) => a.num - b.num)
  const dryerByCol = new Map(dryers.map((d) => [d.col, d]))

  const focusId = state.focusMachineId
  useEffect(() => {
    if (!focusId) return
    const el = tileRefs.current[focusId]
    if (el && el.scrollIntoView) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
    }
  }, [focusId])

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between px-0.5">
        <span className="text-[10.5px] font-extrabold uppercase tracking-[0.13em] text-clay-400">
          The wall · 25 machines
        </span>
        <span className="text-[10.5px] font-bold text-clay-400">scroll →</span>
      </div>

      <div
        ref={scrollerRef}
        className="thin-scrollbar -mx-4 overflow-x-auto overflow-y-visible px-4 pb-2 pt-3"
        data-testid="machine-strip"
      >
        <div className="flex w-max items-stretch gap-2">
          {Array.from({ length: WASHER_COLUMNS }).map((_, col) => {
            const washer = washers.find((w) => w.col === col)
            const dryer = dryerByCol.get(col)
            return (
              <div key={col} className="flex w-[78px] shrink-0 flex-col gap-2">
                <div ref={(el) => dryer && (tileRefs.current[dryer.id] = el)}>
                  {dryer ? (
                    <MachineTile
                      machine={dryer}
                      isFocus={focusId === dryer.id}
                      onOpen={() => dispatch({ type: 'OPEN_SHEET', machineId: dryer.id })}
                    />
                  ) : (
                    <ShelfSlot />
                  )}
                </div>
                <div ref={(el) => washer && (tileRefs.current[washer.id] = el)}>
                  {washer ? (
                    <MachineTile
                      machine={washer}
                      isFocus={focusId === washer.id}
                      onOpen={() => dispatch({ type: 'OPEN_SHEET', machineId: washer.id })}
                    />
                  ) : null}
                </div>
                <div className="pb-1 text-center text-[9.5px] font-extrabold uppercase tracking-wider text-clay-400">
                  Bay {col + 1}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
