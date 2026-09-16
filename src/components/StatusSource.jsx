import React from 'react'
import { useApp } from '../context/AppContext.jsx'
import { STATE_META, agoText, statusSource } from '../data/derive.js'
import { displayName } from '../data/aliases.js'
import { Pill } from './ui.jsx'

const stateWord = (s) => (STATE_META[s] ? STATE_META[s].label : s)

/**
 * The credibility block: Rack never hides where a status came from. There is
 * no hardware in these machines — Rack's own record (built from app activity)
 * and student reports are shown side by side, and when they disagree the
 * disagreement itself is the headline.
 */
export default function StatusSource({ machine, compact = false }) {
  const { now, userById } = useApp()
  const src = statusSource(machine, now)
  const reporter = src.reportedById ? userById(src.reportedById) : null

  if (compact) {
    return (
      <p className="text-[11px] font-semibold leading-tight text-clay-400">
        {src.hasReport ? (
          <span className="text-yale">
            Reported by {displayName(reporter)}, {agoText(machine.report.at, now)}
          </span>
        ) : (
          <span className={src.recordStale ? 'italic text-clay-400/80' : ''}>
            Rack's record · {agoText(machine.appRecord.updatedAt, now)}
            {src.recordStale ? ' · unconfirmed' : ''}
          </span>
        )}
      </p>
    )
  }

  return (
    <div className="rounded-xl border border-cream-300 bg-cream-100/70 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[10.5px] font-extrabold uppercase tracking-[0.13em] text-clay-400">Status source</span>
        {src.conflict ? (
          <Pill className="animate-urgent-pulse border-amber-400 bg-amber-100 text-amber-900">
            <span aria-hidden="true">⚠</span> Conflicting reports
          </Pill>
        ) : null}
      </div>

      {/* Rack's own record */}
      <div className="flex items-start gap-2.5 py-1.5">
        <span className="mt-[1px] text-[13px]" aria-hidden="true">
          📋
        </span>
        <div className="min-w-0 flex-1">
          <p
            className={[
              'text-[13px] font-extrabold leading-tight',
              src.conflict ? 'text-clay-400 line-through decoration-clay-400/60' : 'text-clay-600',
            ].join(' ')}
          >
            Rack has on file: {stateWord(src.recordState)}
          </p>
          <p
            className={[
              'text-[11px] font-semibold leading-tight',
              src.recordStale ? 'text-amber-700' : 'text-clay-400',
            ].join(' ')}
          >
            last confirmed {agoText(machine.appRecord.updatedAt, now)}
            {src.recordStale ? ' · nobody has confirmed this in a while' : ''}
          </p>
        </div>
      </div>

      {/* Student report */}
      {src.hasReport ? (
        <div className="mt-1 flex items-start gap-2.5 rounded-lg border border-yale/25 bg-yale-50/70 px-2.5 py-2">
          <span className="mt-[1px] text-[13px]" aria-hidden="true">
            🙋
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-extrabold leading-tight text-yale">
              {stateWord(src.reportState)} — reported in the room
            </p>
            <p className="text-[11px] font-semibold leading-tight text-yale/70">
              by {displayName(reporter)}, {agoText(machine.report.at, now)} · shown as current
            </p>
          </div>
        </div>
      ) : (
        <p className="mt-1 text-[11px] font-semibold leading-tight text-clay-400">
          No student reports yet. Anyone standing in the room can correct this.
        </p>
      )}

      {src.conflict ? (
        <p className="mt-2 border-t border-dashed border-cream-300 pt-2 text-[11.5px] font-semibold leading-relaxed text-clay-500">
          Rack has no machines wired in — every status comes from the app or from a person. Here, a
          student's report is more recent than what Rack already had on file, so both stay visible
          rather than picking one quietly.
        </p>
      ) : null}
    </div>
  )
}
