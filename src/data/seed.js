import { ALIAS_POOL } from './aliases.js'

export const MIN = 60 * 1000

// ---------------------------------------------------------------------------
// Room layout
// ---------------------------------------------------------------------------
// The room is one straight wall: 25 bays, each a washer with a dryer stacked
// on top. 25 pairs = 50 machines total.
export const WASHER_COLUMNS = 25
export const DRYER_COLUMNS = 25

export const WASHER_CYCLE_MIN = 32
export const DRYER_CYCLE_MIN = 45

export const KARMA = {
  PROMPT_PICKUP: 10,
  PICKUP: 4,
  HELP_CONFIRMED: 15,
  FLAG_BROKEN: 5,
  HANDOFF_MISHANDLED: -10,
}

export const PROMPT_PICKUP_WINDOW_MIN = 10
export const URGENT_AFTER_MIN = 15
// Rack has no machines wired in. Every status either comes from a cycle
// someone started in the app, or from a student's report — if nobody has
// confirmed a machine in a while, Rack says so instead of guessing.
export const RECORD_STALE_AFTER_MIN = 10

// ---------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------
const people = [
  ['u_me', 'Nervous Heron', '29', { karma: 340, avgTurnaroundMin: 11, confirmedHandoffs: 4, loads: 7 }],
  ['u_otter', 'Tactical Otter', '27', { karma: 610, avgTurnaroundMin: 6, confirmedHandoffs: 9, loads: 12 }],
  ['u_capybara', 'Damp Capybara', '28', { karma: 285, avgTurnaroundMin: 34, confirmedHandoffs: 2, loads: 9 }],
  ['u_badger', 'Punctual Badger', '28', { karma: 540, avgTurnaroundMin: 4, confirmedHandoffs: 6, loads: 11 }],
  ['u_pelican', 'Sleepy Pelican', '27', { karma: 195, avgTurnaroundMin: 27, confirmedHandoffs: 1, loads: 6 }],
  ['u_marmot', 'Civic Marmot', '29', { karma: 505, avgTurnaroundMin: 9, confirmedHandoffs: 11, loads: 8 }],
  ['u_ferret', 'Gallant Ferret', '27', { karma: 430, avgTurnaroundMin: 13, confirmedHandoffs: 7, loads: 10 }],
  ['u_ibis', 'Anxious Ibis', '29', { karma: 260, avgTurnaroundMin: 8, confirmedHandoffs: 3, loads: 5 }],
  ['u_hedgehog', 'Steady Hedgehog', '28', { karma: 470, avgTurnaroundMin: 7, confirmedHandoffs: 8, loads: 13 }],
  ['u_lemur', 'Mild Lemur', '27', { karma: 150, avgTurnaroundMin: 22, confirmedHandoffs: 0, loads: 4 }],
  ['u_wombat', 'Furtive Wombat', '29', { karma: 315, avgTurnaroundMin: 16, confirmedHandoffs: 5, loads: 9 }],
  ['u_puffin', 'Earnest Puffin', '28', { karma: 380, avgTurnaroundMin: 12, confirmedHandoffs: 6, loads: 7 }],
  ['u_quokka', 'Humble Quokka', '27', { karma: 225, avgTurnaroundMin: 19, confirmedHandoffs: 2, loads: 6 }],
  ['u_narwhal', 'Wistful Narwhal', '28', { karma: 340, avgTurnaroundMin: 15, confirmedHandoffs: 4, loads: 8 }],
  ['u_meerkat', 'Prompt Meerkat', '29', { karma: 495, avgTurnaroundMin: 5, confirmedHandoffs: 10, loads: 10 }],
]

export const USERS = people.map(([id, alias, year, stats]) => ({
  id,
  alias,
  year,
  karma: stats.karma,
  avgTurnaroundMin: stats.avgTurnaroundMin,
  confirmedHandoffs: stats.confirmedHandoffs,
  loadsThisMonth: stats.loads,
}))

export const CURRENT_USER_ID = 'u_me'

export const TAKEN_ALIASES = USERS.map((u) => u.alias)
export const SPARE_ALIASES = ALIAS_POOL.filter((a) => !TAKEN_ALIASES.includes(a))

// ---------------------------------------------------------------------------
// Machines
// ---------------------------------------------------------------------------
// Each entry is expressed as minute offsets from "now" at load time so the
// seeded room always looks like the same Sunday-night snapshot.
//
// Rack has no sensors in the machines. Everything below is either a cycle
// started through the app (`owner` + `endsIn`/`doneAgo`), or what Rack still
// has on file from before anyone corrected it (`recordAgo`/`recordSays`),
// contrasted against a fresher human `report`.
//
// `endsIn`      minutes until the cycle finishes (running machines)
// `doneAgo`     minutes since the cycle finished (finished machines)
// `recordAgo`   minutes since Rack's own record was last set
// `recordSays`  what Rack's own record still claims (only when it disagrees)
// `report`      a student standing in the room, correcting Rack's record
const washerPlan = [
  { num: 1, state: 'running', owner: 'u_otter', endsIn: 18 },
  { num: 2, state: 'open' },
  { num: 3, state: 'running', owner: 'u_narwhal', endsIn: 6, demoTarget: true,
    handoff: { mode: 'dryer', dryerSetting: 'medium', notes: 'Anything cotton on medium is great. Thank you!' } },
  {
    num: 4,
    state: 'finished',
    owner: 'u_capybara',
    doneAgo: 40,
    handoff: {
      mode: 'dryer',
      dryerSetting: 'low',
      notes: 'No heat on the black hoodie please — hang it on the rack. Everything else is fine on low.',
    },
    // Conflict #1: Rack's own record never heard that the cycle ended.
    recordAgo: 47,
    recordSays: 'running',
    report: { state: 'finished', by: 'u_marmot', ago: 22 },
  },
  { num: 5, state: 'open' },
  { num: 6, state: 'running', owner: 'u_me', endsIn: 12, mine: true,
    handoff: { mode: 'table', dryerSetting: null, notes: 'Pile it on the folding table, I will refold. Thanks!' } },
  { num: 7, state: 'running', owner: 'u_marmot', endsIn: 25 },
  { num: 8, state: 'open' },
  { num: 9, state: 'finished', owner: 'u_badger', doneAgo: 4, handoff: { mode: 'no_touch', dryerSetting: null, notes: '' } },
  { num: 10, state: 'running', owner: 'u_ferret', endsIn: 9 },
  {
    num: 11,
    state: 'running',
    owner: 'u_ibis',
    endsIn: 21,
    // Conflict #3: Rack's record still thinks it's free, a student in the
    // room says it's mid-cycle — someone loaded it without checking in.
    recordAgo: 18,
    recordSays: 'open',
    report: { state: 'running', by: 'u_hedgehog', ago: 3 },
  },
  { num: 12, state: 'open' },
  { num: 13, state: 'running', owner: 'u_lemur', endsIn: 2 },
  { num: 14, state: 'running', owner: 'u_ibis', endsIn: 30 },
  { num: 15, state: 'open' },
  { num: 16, state: 'running', owner: 'u_puffin', endsIn: 3 },
  { num: 17, state: 'running', owner: 'u_quokka', endsIn: 22 },
  { num: 18, state: 'open' },
  {
    num: 19,
    state: 'finished',
    owner: 'u_narwhal',
    doneAgo: 6,
    handoff: { mode: 'dryer', dryerSetting: 'high', notes: 'Sheets and towels — high heat is fine.' },
  },
  { num: 20, state: 'running', owner: 'u_meerkat', endsIn: 15 },
  { num: 21, state: 'open' },
  { num: 22, state: 'running', owner: 'u_wombat', endsIn: 28 },
  { num: 23, state: 'running', owner: 'u_pelican', endsIn: 10 },
  { num: 24, state: 'open' },
  { num: 25, state: 'finished', owner: 'u_hedgehog', doneAgo: 3, handoff: { mode: 'no_touch', dryerSetting: null, notes: '' } },
]

const dryerPlan = [
  { num: 1, state: 'running', owner: 'u_otter', endsIn: 27 },
  { num: 2, state: 'open' },
  {
    num: 3,
    state: 'finished',
    owner: 'u_pelican',
    doneAgo: 11,
    handoff: { mode: 'table', dryerSetting: null, notes: 'Folding table is fine — I am two minutes out.' },
  },
  { num: 4, state: 'running', owner: 'u_wombat', endsIn: 14 },
  { num: 5, state: 'running', owner: 'u_puffin', endsIn: 33 },
  { num: 6, state: 'running', owner: 'u_badger', endsIn: 5 },
  {
    num: 7,
    state: 'broken',
    brokenReason: 'Drum screeches and will not spin dry — vent is packed with lint.',
    report: { state: 'broken', by: 'u_marmot', ago: 96 },
    // Nobody claimed this one through the app, so Rack's record still just
    // assumes it's open — stuck that way since nobody corrected it before.
    recordAgo: 120,
    recordSays: 'open',
  },
  { num: 8, state: 'running', owner: 'u_capybara', endsIn: 38 },
  { num: 9, state: 'open' },
  {
    num: 10,
    state: 'open',
    // Conflict #2: Rack's record is stuck on a cycle that ended half an hour
    // ago — nobody tapped "picked up," so it never caught up with reality.
    recordAgo: 31,
    recordSays: 'running',
    report: { state: 'open', by: 'u_ferret', ago: 6 },
  },
  { num: 11, state: 'running', owner: 'u_hedgehog', endsIn: 19 },
  { num: 12, state: 'running', owner: 'u_quokka', endsIn: 8 },
  { num: 13, state: 'running', owner: 'u_ferret', endsIn: 20 },
  { num: 14, state: 'open' },
  { num: 15, state: 'running', owner: 'u_lemur', endsIn: 7 },
  { num: 16, state: 'running', owner: 'u_meerkat', endsIn: 33 },
  { num: 17, state: 'open' },
  {
    num: 18,
    state: 'finished',
    owner: 'u_quokka',
    doneAgo: 9,
    handoff: { mode: 'table', dryerSetting: null, notes: "Table's fine, thanks!" },
  },
  { num: 19, state: 'running', owner: 'u_narwhal', endsIn: 16 },
  { num: 20, state: 'running', owner: 'u_ibis', endsIn: 4 },
  { num: 21, state: 'open' },
  { num: 22, state: 'running', owner: 'u_puffin', endsIn: 24 },
  { num: 23, state: 'finished', owner: 'u_wombat', doneAgo: 5, handoff: { mode: 'no_touch', dryerSetting: null, notes: '' } },
  { num: 24, state: 'running', owner: 'u_badger', endsIn: 12 },
  {
    num: 25,
    state: 'broken',
    brokenReason: "Won't start — the outlet's reset button keeps tripping.",
    report: { state: 'broken', by: 'u_capybara', ago: 60 },
    recordAgo: 75,
    recordSays: 'open',
  },
]

function buildMachine(plan, kind, t0) {
  const cycleMin = kind === 'washer' ? WASHER_CYCLE_MIN : DRYER_CYCLE_MIN
  const id = `${kind === 'washer' ? 'W' : 'D'}${plan.num}`

  let startedAt = null
  let endsAt = null
  let finishedAt = null

  if (plan.state === 'running') {
    endsAt = t0 + plan.endsIn * MIN
    startedAt = endsAt - cycleMin * MIN
  } else if (plan.state === 'finished') {
    finishedAt = t0 - plan.doneAgo * MIN
    endsAt = finishedAt
    startedAt = finishedAt - cycleMin * MIN
  }

  const handoff = plan.handoff ? { ...plan.handoff } : null
  let handoffStatus = 'none'
  if (plan.state === 'finished' && handoff && handoff.mode !== 'no_touch') handoffStatus = 'open'
  else if (plan.state === 'finished') handoffStatus = 'locked'

  return {
    id,
    kind,
    num: plan.num,
    col: plan.num - 1,
    state: plan.state,
    ownerId: plan.owner || null,
    cycleMin,
    startedAt,
    endsAt,
    finishedAt,
    handoff,
    handoffStatus,
    helperId: null,
    helpedAt: null,
    movedToId: null,
    movedFromId: null,
    brokenReason: plan.brokenReason || null,
    isDemoTarget: !!plan.demoTarget,
    // Status provenance — what Rack itself has on file, no hardware involved.
    appRecord: {
      state: plan.recordSays || plan.state,
      updatedAt: t0 - (plan.recordAgo != null ? plan.recordAgo : 1 + ((plan.num * 37) % 4)) * MIN,
      frozen: plan.recordSays != null || plan.recordAgo != null,
    },
    report: plan.report
      ? { state: plan.report.state, byId: plan.report.by, at: t0 - plan.report.ago * MIN }
      : null,
  }
}

export function buildMachines(t0) {
  const washers = washerPlan.map((p) => buildMachine(p, 'washer', t0))
  const dryers = dryerPlan.map((p) => buildMachine(p, 'dryer', t0))
  return [...washers, ...dryers]
}

// ---------------------------------------------------------------------------
// Buttery shop
// ---------------------------------------------------------------------------
export const BUTTERY_ITEMS = [
  { id: 'b_cookie', name: 'Fresh-Baked Cookie', emoji: '🍪', cost: 15, blurb: 'Still warm if you time it right' },
  { id: 'b_sheets', name: 'Dryer Sheet Bundle', emoji: '🧻', cost: 10, blurb: 'Six sheets, from the front desk' },
  { id: 'b_bagel', name: 'Bagel + Cream Cheese', emoji: '🥯', cost: 25, blurb: 'Toasted, scallion or plain' },
  { id: 'b_coffee', name: 'Iced Coffee', emoji: '🧋', cost: 30, blurb: 'Large, with the good oat milk' },
  { id: 'b_pods', name: 'Detergent Pods (3)', emoji: '🧼', cost: 35, blurb: 'For the night you forget yours' },
  { id: 'b_sticks', name: 'Mozzarella Sticks', emoji: '🧀', cost: 40, blurb: 'Four, with marinara' },
  { id: 'b_quesadilla', name: 'Buttery Quesadilla', emoji: '🫓', cost: 45, blurb: 'The reason the buttery exists' },
  { id: 'b_mac', name: 'Mac & Cheese Bites', emoji: '🍝', cost: 55, blurb: 'Six-piece basket' },
  { id: 'b_shake', name: 'Cookies & Cream Shake', emoji: '🥤', cost: 70, blurb: 'Thick enough to stand a spoon in' },
  { id: 'b_pizza', name: 'Late-Night Pizza Slice', emoji: '🍕', cost: 90, blurb: 'Redeemable after 10pm only' },
  { id: 'b_topup', name: 'Laundry Card · $10', emoji: '💳', cost: 250, blurb: 'Straight onto your account' },
  { id: 'b_patch', name: 'Embroidered Rack Patch', emoji: '🧵', cost: 360, blurb: 'Sewn on at the front desk' },
  { id: 'b_feast', name: 'Buttery Feast for Four', emoji: '🍽', cost: 420, blurb: 'Order in for the whole suite' },
]

// ---------------------------------------------------------------------------
// Hall of Fame — last month's podium, preserved after the monthly reset
// ---------------------------------------------------------------------------
export const HALL_OF_FAME = {
  month: 'August',
  categories: [
    {
      key: 'turnaround',
      label: 'Fastest Turnaround',
      unit: 'avg pickup',
      podium: [
        { alias: 'Punctual Badger', year: '28', value: '3 min' },
        { alias: 'Prompt Meerkat', year: '29', value: '5 min' },
        { alias: 'Tactical Otter', year: '27', value: '7 min' },
      ],
    },
    {
      key: 'helpful',
      label: 'Most Helpful Neighbor',
      unit: 'confirmed handoffs',
      podium: [
        { alias: 'Civic Marmot', year: '29', value: '18' },
        { alias: 'Steady Hedgehog', year: '28', value: '14' },
        { alias: 'Gallant Ferret', year: '27', value: '12' },
      ],
    },
    {
      key: 'loads',
      label: 'Most Loads',
      unit: 'loads',
      podium: [
        { alias: 'Steady Hedgehog', year: '28', value: '21' },
        { alias: 'Damp Capybara', year: '28', value: '19' },
        { alias: 'Tactical Otter', year: '27', value: '17' },
      ],
    },
  ],
  teamWinner: { year: '28', points: 1840 },
}

// ---------------------------------------------------------------------------
// Seeded activity feed (karma log)
// ---------------------------------------------------------------------------
export function buildKarmaLog(t0) {
  return [
    { id: 'k1', at: t0 - 52 * MIN, delta: KARMA.PROMPT_PICKUP, label: 'Picked up your dryer load in 4 minutes' },
    { id: 'k2', at: t0 - 3 * 60 * MIN, delta: KARMA.HELP_CONFIRMED, label: "Moved Earnest Puffin '28 to a dryer — confirmed" },
    { id: 'k3', at: t0 - 26 * 60 * MIN, delta: KARMA.FLAG_BROKEN, label: 'Flagged Dryer 7 as out of order' },
    { id: 'k4', at: t0 - 50 * 60 * MIN, delta: KARMA.HELP_CONFIRMED, label: "Unloaded Mild Lemur '27 to the folding table — confirmed" },
  ]
}

export function buildNotifications(t0) {
  return [
    {
      id: 'n_seed_1',
      kind: 'cycle',
      at: t0 - 20 * MIN,
      title: 'Load started on Washer 6',
      body: 'Normal wash · 32 minutes · handoff set to "OK to unload onto the folding table".',
      machineId: 'W6',
      actionable: false,
      resolved: true,
    },
  ]
}
