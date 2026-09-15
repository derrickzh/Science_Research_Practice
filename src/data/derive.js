import { MIN, SENSOR_STALE_AFTER_MIN, URGENT_AFTER_MIN } from './seed.js'

export const STATE_META = {
  open: {
    label: 'Open',
    short: 'Open',
    glyph: '◌', // open door
    glyphName: 'open door',
    dot: 'bg-emerald-500',
    chip: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    tile: 'bg-emerald-50 border-emerald-300 text-emerald-900',
    strong: 'text-emerald-700',
  },
  running: {
    label: 'Running',
    short: 'Running',
    glyph: '✻', // tumbling drum
    glyphName: 'spinning drum',
    dot: 'bg-rose-500',
    chip: 'bg-rose-100 text-rose-800 border-rose-300',
    tile: 'bg-rose-50 border-rose-300 text-rose-900',
    strong: 'text-rose-700',
  },
  finished: {
    label: 'Done — clothes inside',
    short: 'Done',
    glyph: '🧺', // full basket
    glyphName: 'full basket',
    dot: 'bg-amber-500',
    chip: 'bg-amber-100 text-amber-900 border-amber-300',
    tile: 'bg-amber-50 border-amber-400 text-amber-900',
    strong: 'text-amber-700',
  },
  broken: {
    label: 'Out of order',
    short: 'Broken',
    glyph: '⚑', // flagged / wrench
    glyphName: 'flag',
    dot: 'bg-stone-400',
    chip: 'bg-stone-200 text-stone-700 border-stone-300',
    tile: 'bg-stone-100 border-stone-300 text-stone-600',
    strong: 'text-stone-600',
  },
}

export const HANDOFF_META = {
  no_touch: { label: 'Do not touch', short: 'Locked', glyph: '🔒' },
  dryer: { label: 'OK to move to a dryer', short: 'Move to dryer', glyph: '🌀' },
  table: { label: 'OK to unload onto the folding table', short: 'To the table', glyph: '🧾' },
}

export const DRYER_SETTINGS = [
  { id: 'low', label: 'Low heat' },
  { id: 'medium', label: 'Medium heat' },
  { id: 'high', label: 'High heat' },
  { id: 'air', label: 'Air fluff (no heat)' },
]

export function machineLabel(m) {
  return `${m.kind === 'washer' ? 'Washer' : 'Dryer'} ${m.num}`
}

export function minutesLeft(m, now) {
  if (!m.endsAt) return 0
  return Math.max(0, Math.ceil((m.endsAt - now) / MIN))
}

export function secondsLeft(m, now) {
  if (!m.endsAt) return 0
  return Math.max(0, Math.ceil((m.endsAt - now) / 1000))
}

export function minutesSince(ts, now) {
  if (ts == null) return 0
  return Math.max(0, Math.floor((now - ts) / MIN))
}

/** "12:04" style countdown for running machines. */
export function countdownText(m, now) {
  const s = secondsLeft(m, now)
  const mm = Math.floor(s / 60)
  const ss = s % 60
  return `${mm}:${String(ss).padStart(2, '0')}`
}

export function agoText(ts, now) {
  if (ts == null) return '—'
  const secs = Math.max(0, Math.floor((now - ts) / 1000))
  if (secs < 60) return `${secs}s ago`
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`
  return `${Math.floor(hrs / 24)}d ago`
}

/**
 * Where this machine's status came from, and whether the vendor sensor and the
 * student standing in the room disagree. Student reports win for display, but
 * the disagreement is always surfaced rather than quietly resolved.
 */
export function statusSource(m, now) {
  const sensorAge = minutesSince(m.sensor.updatedAt, now)
  const sensorStale = sensorAge >= SENSOR_STALE_AFTER_MIN
  const hasReport = !!m.report
  const sensorState = m.sensor.state
  const reportState = hasReport ? m.report.state : null
  const conflict = hasReport && sensorState !== reportState
  return {
    sensorState,
    sensorAge,
    sensorStale,
    hasReport,
    reportState,
    reportedById: hasReport ? m.report.byId : null,
    reportAge: hasReport ? minutesSince(m.report.at, now) : null,
    conflict,
    primary: hasReport ? 'student' : 'sensor',
  }
}

export function isUrgent(m, now) {
  return m.state === 'finished' && minutesSince(m.finishedAt, now) >= URGENT_AFTER_MIN
}

export function needsHelp(m) {
  return m.state === 'finished' && m.handoffStatus === 'open'
}

export function nextResetDate(now) {
  const d = new Date(now)
  return new Date(d.getFullYear(), d.getMonth() + 1, 1, 0, 0, 0, 0).getTime()
}

export function resetCountdown(now) {
  const target = nextResetDate(now)
  let s = Math.max(0, Math.floor((target - now) / 1000))
  const days = Math.floor(s / 86400)
  s -= days * 86400
  const hours = Math.floor(s / 3600)
  s -= hours * 3600
  const mins = Math.floor(s / 60)
  const secs = s % 60
  return { days, hours, mins, secs }
}

export function monthName(now) {
  return new Date(now).toLocaleString('en-US', { month: 'long' })
}
