import React from 'react'
import { DRYER_SETTINGS, HANDOFF_META } from '../data/derive.js'

const MODES = [
  {
    id: 'no_touch',
    blurb: 'Nobody else may move this load. It waits for you.',
  },
  {
    id: 'dryer',
    blurb: 'A neighbor may transfer it for you — tell them the setting.',
  },
  {
    id: 'table',
    blurb: 'A neighbor may empty it onto the folding table.',
  },
]

export default function HandoffEditor({ value, onChange }) {
  const set = (patch) => onChange({ ...value, ...patch })

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1 text-[13px] font-extrabold text-clay-700">If your load finishes while you are away…</p>
        <p className="mb-2.5 text-[11.5px] font-semibold leading-relaxed text-clay-400">
          This is the whole point of Rack. Say it once, up front, and nobody has to guess whether
          touching your clothes is rude.
        </p>
      </div>

      <div className="space-y-2">
        {MODES.map((m) => {
          const active = value.mode === m.id
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => set({ mode: m.id, dryerSetting: m.id === 'dryer' ? value.dryerSetting || 'low' : null })}
              className={[
                'w-full rounded-xl border-2 px-3 py-2.5 text-left transition-all duration-200',
                active
                  ? 'border-yale bg-yale-50 shadow-soft'
                  : 'border-cream-300 bg-cream-100/60 hover:border-clay-400/50',
              ].join(' ')}
            >
              <span className="flex items-center gap-2">
                <span
                  className={[
                    'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 transition',
                    active ? 'border-yale bg-yale' : 'border-clay-400/50 bg-cream-50',
                  ].join(' ')}
                  aria-hidden="true"
                >
                  {active ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                </span>
                <span aria-hidden="true">{HANDOFF_META[m.id].glyph}</span>
                <span className={`text-[13.5px] font-extrabold ${active ? 'text-yale' : 'text-clay-700'}`}>
                  {HANDOFF_META[m.id].label}
                </span>
              </span>
              <span className="mt-1 block pl-[26px] text-[11.5px] font-semibold leading-snug text-clay-400">
                {m.blurb}
              </span>
            </button>
          )
        })}
      </div>

      {value.mode === 'dryer' ? (
        <div className="animate-fade-in rounded-xl border border-cream-300 bg-cream-100/70 p-3">
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-clay-400">Dryer setting</p>
          <div className="grid grid-cols-2 gap-2">
            {DRYER_SETTINGS.map((d) => {
              const active = value.dryerSetting === d.id
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => set({ dryerSetting: d.id })}
                  className={[
                    'rounded-lg border px-2 py-2 text-[12.5px] font-extrabold transition-all duration-200',
                    active
                      ? 'border-yale bg-yale text-white shadow-soft'
                      : 'border-cream-300 bg-cream-50 text-clay-600 hover:bg-cream-200',
                  ].join(' ')}
                >
                  {d.label}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      {value.mode !== 'no_touch' ? (
        <div className="animate-fade-in">
          <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-clay-400" htmlFor="handoff-notes">
            Notes for whoever helps (optional)
          </label>
          <textarea
            id="handoff-notes"
            rows={2}
            value={value.notes}
            maxLength={160}
            onChange={(e) => set({ notes: e.target.value })}
            placeholder="e.g. no heat on the black hoodie — hang it on the rack"
            className="w-full resize-none rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-[13px] font-semibold text-clay-700 shadow-inset outline-none transition placeholder:text-clay-400/70 focus:border-yale"
          />
          <p className="mt-1 text-right text-[10.5px] font-bold text-clay-400">{value.notes.length}/160</p>
        </div>
      ) : null}
    </div>
  )
}
