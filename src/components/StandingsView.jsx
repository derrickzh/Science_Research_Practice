import React, { useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { agoText, monthName, resetCountdown } from '../data/derive.js'
import { CLASS_YEARS, displayName } from '../data/aliases.js'
import { HALL_OF_FAME } from '../data/seed.js'
import { Card, SectionTitle } from './ui.jsx'

const CATEGORIES = [
  {
    key: 'turnaround',
    label: 'Fastest turnaround',
    blurb: 'Average minutes between the buzzer and the pickup',
    sort: (a, b) => a.avgTurnaroundMin - b.avgTurnaroundMin,
    value: (u) => `${u.avgTurnaroundMin} min`,
  },
  {
    key: 'helpful',
    label: 'Most helpful neighbor',
    blurb: 'Handoffs the owner confirmed were done right',
    sort: (a, b) => b.confirmedHandoffs - a.confirmedHandoffs,
    value: (u) => `${u.confirmedHandoffs}`,
  },
  {
    key: 'loads',
    label: 'Most loads this month',
    blurb: 'Because somebody has to be doing the laundry',
    sort: (a, b) => b.loadsThisMonth - a.loadsThisMonth,
    value: (u) => `${u.loadsThisMonth}`,
  },
]

const MEDALS = ['🥇', '🥈', '🥉']

function Countdown() {
  const { now } = useApp()
  const { days, hours, mins, secs } = resetCountdown(now)
  const parts = [
    [days, 'days'],
    [hours, 'hrs'],
    [mins, 'min'],
    [secs, 'sec'],
  ]
  return (
    <div className="flex items-stretch gap-1.5" data-testid="reset-countdown">
      {parts.map(([v, l]) => (
        <div key={l} className="flex-1 rounded-xl bg-white/15 py-1.5 text-center">
          <p className="font-mono text-[17px] font-extrabold leading-none tabular-nums text-white">
            {String(v).padStart(2, '0')}
          </p>
          <p className="mt-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white/55">{l}</p>
        </div>
      ))}
    </div>
  )
}

function Board({ category }) {
  const { state } = useApp()
  const rows = state.users.slice().sort(category.sort).slice(0, 5)
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-cream-200 px-4 py-2.5">
        <p className="text-[13.5px] font-extrabold text-clay-700">{category.label}</p>
        <p className="text-[11px] font-semibold text-clay-400">{category.blurb}</p>
      </div>
      <ol>
        {rows.map((u, i) => {
          const isMe = u.id === state.currentUserId
          return (
            <li
              key={u.id}
              className={[
                'flex items-center gap-2.5 px-4 py-2 transition-colors',
                i ? 'border-t border-cream-200/70' : '',
                isMe ? 'bg-yale-50' : '',
              ].join(' ')}
            >
              <span className="w-5 text-center text-[13px]" aria-hidden="true">
                {MEDALS[i] || <span className="text-[11px] font-extrabold text-clay-400">{i + 1}</span>}
              </span>
              <span className={`min-w-0 flex-1 truncate text-[13px] font-extrabold ${isMe ? 'text-yale' : 'text-clay-600'}`}>
                {displayName(u)}
                {isMe ? <span className="ml-1 text-[10px] uppercase tracking-wide text-yale/60">you</span> : null}
              </span>
              <span className="shrink-0 font-mono text-[13px] font-extrabold tabular-nums text-clay-700">
                {category.value(u)}
              </span>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

function TeamStandings() {
  const { state } = useApp()
  const teams = CLASS_YEARS.map((year) => {
    const members = state.users.filter((u) => u.year === year)
    const points = members.reduce((s, u) => s + u.karma, 0)
    const handoffs = members.reduce((s, u) => s + u.confirmedHandoffs, 0)
    return { year, points, handoffs, size: members.length }
  }).sort((a, b) => b.points - a.points)
  const max = Math.max(...teams.map((t) => t.points), 1)

  const tones = {
    27: 'bg-yale',
    28: 'bg-amber-500',
    29: 'bg-emerald-600',
  }

  return (
    <Card className="p-4">
      <div className="space-y-3">
        {teams.map((t, i) => (
          <div key={t.year}>
            <div className="mb-1 flex items-baseline justify-between">
              <p className="text-[14px] font-extrabold text-clay-700">
                {i === 0 ? '👑 ' : ''}Class of '{t.year}
                <span className="ml-1.5 text-[11px] font-bold text-clay-400">{t.size} residents</span>
              </p>
              <p className="font-mono text-[13px] font-extrabold tabular-nums text-clay-600">{t.points}</p>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-cream-200">
              <div
                className={`h-full rounded-full ${tones[t.year]} transition-[width] duration-700`}
                style={{ width: `${Math.round((t.points / max) * 100)}%` }}
              />
            </div>
            <p className="mt-0.5 text-[10.5px] font-semibold text-clay-400">{t.handoffs} confirmed handoffs</p>
          </div>
        ))}
      </div>
      <p className="mt-3 border-t border-dashed border-cream-300 pt-2.5 text-[11px] font-semibold leading-relaxed text-clay-400">
        Team points are the sum of every member's karma this month. Same monthly cycle as the
        individual boards — everything zeroes on the 1st.
      </p>
    </Card>
  )
}

function HallOfFame() {
  const [open, setOpen] = useState(true)
  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 border-b border-cream-200 px-4 py-3 text-left"
      >
        <span className="text-[17px]" aria-hidden="true">
          🏛
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-extrabold text-clay-700">Hall of Fame</span>
          <span className="block text-[11px] font-semibold text-clay-400">
            {HALL_OF_FAME.month} · preserved after the reset
          </span>
        </span>
        <span className={`text-[12px] font-extrabold text-clay-400 transition-transform duration-300 ${open ? 'rotate-180' : ''}`}>
          ▾
        </span>
      </button>
      {open ? (
        <div className="animate-fade-in space-y-3 px-4 py-3">
          {HALL_OF_FAME.categories.map((c) => (
            <div key={c.key}>
              <p className="mb-1 text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-clay-400">
                {c.label} · {c.unit}
              </p>
              <div className="space-y-1">
                {c.podium.map((p, i) => (
                  <div key={p.alias} className="flex items-center gap-2 rounded-lg bg-cream-100/70 px-2.5 py-1.5">
                    <span className="text-[13px]" aria-hidden="true">
                      {MEDALS[i]}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-extrabold text-clay-600">
                      {p.alias} '{p.year}
                    </span>
                    <span className="font-mono text-[12px] font-extrabold tabular-nums text-clay-500">{p.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="rounded-xl border border-yale/20 bg-yale-50 px-3 py-2">
            <p className="text-[12px] font-extrabold text-yale">
              🏆 {HALL_OF_FAME.month} team cup: Class of '{HALL_OF_FAME.teamWinner.year} ·{' '}
              {HALL_OF_FAME.teamWinner.points} pts
            </p>
          </div>
        </div>
      ) : null}
    </Card>
  )
}

export default function StandingsView() {
  const { state, me, now } = useApp()

  return (
    <div className="space-y-5 px-4 pb-6 pt-3">
      <Card className="overflow-hidden">
        <div className="bg-yale px-4 py-4 text-white">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <p className="text-[10.5px] font-extrabold uppercase tracking-[0.15em] text-white/55">Your karma</p>
              <p className="text-[34px] font-extrabold leading-none" data-testid="karma-balance">
                {me.karma}
              </p>
              <p className="mt-1 text-[11.5px] font-semibold text-white/70">{displayName(me)}</p>
            </div>
            <div className="text-right">
              <p className="text-[10.5px] font-extrabold uppercase tracking-[0.15em] text-white/55">
                {monthName(now)} board
              </p>
              <p className="text-[12px] font-semibold text-white/70">resets in</p>
            </div>
          </div>
          <Countdown />
        </div>
        <p className="px-4 py-2.5 text-[11px] font-semibold leading-relaxed text-clay-400">
          Karma comes from picking your own load up promptly, helping a neighbor when they have
          asked for it, and flagging a broken machine. Nothing here ranks people by how long they
          leave their laundry.
        </p>
      </Card>

      <div>
        <SectionTitle hint="top 5">Leaderboards</SectionTitle>
        <div className="space-y-3">
          {CATEGORIES.map((c) => (
            <Board key={c.key} category={c} />
          ))}
        </div>
      </div>

      <div>
        <SectionTitle hint="monthly cup">Class-year standings</SectionTitle>
        <TeamStandings />
      </div>

      <div>
        <SectionTitle>Last month</SectionTitle>
        <HallOfFame />
      </div>

      <div>
        <SectionTitle>Your karma activity</SectionTitle>
        <Card className="divide-y divide-cream-200">
          {state.karmaLog.slice(0, 6).map((k) => (
            <div key={k.id} className="flex items-center gap-3 px-4 py-2.5">
              <span
                className={`shrink-0 rounded-lg px-2 py-1 font-mono text-[12px] font-extrabold tabular-nums ${
                  k.delta >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-cream-200 text-clay-500'
                }`}
              >
                {k.delta >= 0 ? '+' : ''}
                {k.delta}
              </span>
              <p className="min-w-0 flex-1 text-[12.5px] font-extrabold leading-snug text-clay-600">{k.label}</p>
              <span className="shrink-0 text-[10.5px] font-bold text-clay-400">{agoText(k.at, now)}</span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}
