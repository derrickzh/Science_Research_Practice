import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react'
import {
  BUTTERY_ITEMS,
  CURRENT_USER_ID,
  DRYER_CYCLE_MIN,
  KARMA,
  MIN,
  PROMPT_PICKUP_WINDOW_MIN,
  SPARE_ALIASES,
  USERS,
  WASHER_CYCLE_MIN,
  buildKarmaLog,
  buildMachines,
  buildNotifications,
} from '../data/seed.js'
import { HANDOFF_META, machineLabel, minutesSince } from '../data/derive.js'
import { displayName } from '../data/aliases.js'

export const DEMO_SPEED = 60
const TOAST_LIFE_REAL_MS = 6000
const NPC_CONFIRM_DELAY_REAL_MS = 7000

let uid = 0
const nextId = (p) => `${p}_${++uid}`

// ---------------------------------------------------------------------------
// Initial state
// ---------------------------------------------------------------------------
function makeInitialState() {
  const t0 = Date.now()
  return {
    virtualNow: t0,
    realNow: t0,
    clockSpeed: 1,
    bootAt: t0,

    inRoom: true,
    tab: 'room',
    settingsOpen: false,
    sheetMachineId: null,
    focusMachineId: null,

    users: USERS.map((u) => ({ ...u })),
    currentUserId: CURRENT_USER_ID,

    machines: buildMachines(t0),
    handoffs: [],
    notifications: buildNotifications(t0),
    karmaLog: buildKarmaLog(t0),
    toasts: [],

    redeemed: {},

    // Multi-step modal flow (claim / help), including the simulated QR scan.
    flow: null,

    demo: { active: false, targetId: null, stage: 'idle', helpAt: null, userHelped: false },
  }
}

// ---------------------------------------------------------------------------
// Small pure helpers used by the reducer
// ---------------------------------------------------------------------------
function withMachine(state, id, patch) {
  return {
    ...state,
    machines: state.machines.map((m) => (m.id === id ? { ...m, ...(typeof patch === 'function' ? patch(m) : patch) } : m)),
  }
}

function bumpUser(users, userId, fn) {
  return users.map((u) => (u.id === userId ? { ...u, ...fn(u) } : u))
}

function pushToast(state, toast) {
  return {
    ...state,
    toasts: [
      ...state.toasts,
      { id: nextId('t'), tone: 'info', ...toast, expiresReal: state.realNow + TOAST_LIFE_REAL_MS },
    ].slice(-4),
  }
}

function pushNotification(state, note) {
  return {
    ...state,
    notifications: [{ id: nextId('n'), at: state.virtualNow, resolved: false, actionable: false, ...note }, ...state.notifications].slice(0, 12),
  }
}

function logKarma(state, delta, label) {
  return {
    ...state,
    karmaLog: [{ id: nextId('k'), at: state.virtualNow, delta, label }, ...state.karmaLog].slice(0, 20),
  }
}

function userById(state, id) {
  return state.users.find((u) => u.id === id)
}

function firstOpenDryer(state, excludeId) {
  return state.machines.find((m) => m.kind === 'dryer' && m.state === 'open' && m.id !== excludeId)
}

function freshRecord(state, machineState) {
  return { state: machineState, updatedAt: state.virtualNow, frozen: false }
}

/**
 * Shared by the player-driven help flow and the demo-mode NPC helper: empties
 * the source machine, optionally starts the destination dryer on the owner's
 * stated setting, and files a handoff record awaiting the owner's confirmation.
 */
function performHandoff(state, { machineId, helperId, targetDryerId }) {
  const m = state.machines.find((x) => x.id === machineId)
  if (!m || m.state !== 'finished' || !m.handoff) return state

  const mode = m.handoff.mode
  const ownerId = m.ownerId
  const label = machineLabel(m)
  const target = mode === 'dryer' && targetDryerId ? state.machines.find((x) => x.id === targetDryerId) : null

  let next = withMachine(state, machineId, {
    state: 'open',
    ownerId: null,
    startedAt: null,
    endsAt: null,
    finishedAt: null,
    handoff: null,
    handoffStatus: 'none',
    appRecord: freshRecord(state, 'open'),
    // The helper's action is itself a student report — the freshest data there is.
    report: { state: 'open', byId: helperId, at: state.virtualNow },
  })

  if (target) {
    next = withMachine(next, target.id, {
      state: 'running',
      ownerId,
      startedAt: state.virtualNow,
      endsAt: state.virtualNow + DRYER_CYCLE_MIN * MIN,
      finishedAt: null,
      cycleMin: DRYER_CYCLE_MIN,
      movedFromId: machineId,
      // Permission was granted for one move only — the new load starts locked
      // until its owner says otherwise.
      handoff: { mode: 'no_touch', dryerSetting: null, notes: '' },
      handoffStatus: 'none',
      appRecord: freshRecord(state, 'running'),
      report: { state: 'running', byId: helperId, at: state.virtualNow },
    })
  }

  const handoff = {
    id: nextId('h'),
    machineId,
    machineLabel: label,
    targetId: target ? target.id : null,
    targetLabel: target ? machineLabel(target) : null,
    ownerId,
    helperId,
    mode,
    dryerSetting: m.handoff.dryerSetting,
    notes: m.handoff.notes,
    at: state.virtualNow,
    atReal: state.realNow,
    status: 'awaiting_confirm',
    autoConfirmAtReal: ownerId === state.currentUserId ? null : state.realNow + NPC_CONFIRM_DELAY_REAL_MS,
  }

  next = { ...next, handoffs: [handoff, ...next.handoffs] }

  const helper = userById(next, helperId)
  const owner = userById(next, ownerId)

  if (ownerId === state.currentUserId) {
    next = pushNotification(next, {
      kind: 'handoff',
      title: `${displayName(helper)} helped with your load`,
      body: target
        ? `Moved ${label} into ${machineLabel(target)} on ${m.handoff.dryerSetting || 'the stated'} setting. Confirm it was done right.`
        : `Unloaded ${label} onto the folding table. Confirm it was done right.`,
      handoffId: handoff.id,
      actionable: true,
    })
  }

  if (helperId === state.currentUserId) {
    next = pushToast(next, {
      tone: 'good',
      title: 'Handoff logged',
      body: `${displayName(owner)} will confirm. Karma lands once they do.`,
    })
  } else {
    next = pushToast(next, {
      tone: 'good',
      title: `${displayName(helper)} helped out`,
      body: target
        ? `${label} → ${machineLabel(target)} on ${m.handoff.dryerSetting}. ${label} is free again.`
        : `${label} unloaded to the folding table. It is free again.`,
    })
  }

  return next
}

function resolveHandoff(state, handoffId, ok) {
  const h = state.handoffs.find((x) => x.id === handoffId)
  if (!h || h.status !== 'awaiting_confirm') return state

  let next = {
    ...state,
    handoffs: state.handoffs.map((x) => (x.id === handoffId ? { ...x, status: ok ? 'confirmed' : 'mishandled' } : x)),
    notifications: state.notifications.map((n) => (n.handoffId === handoffId ? { ...n, resolved: true, actionable: false } : n)),
  }

  const delta = ok ? KARMA.HELP_CONFIRMED : KARMA.HANDOFF_MISHANDLED
  next = { ...next, users: bumpUser(next.users, h.helperId, (u) => ({ karma: Math.max(0, u.karma + delta), confirmedHandoffs: ok ? u.confirmedHandoffs + 1 : u.confirmedHandoffs })) }

  const helper = userById(next, h.helperId)
  const owner = userById(next, h.ownerId)

  if (h.helperId === state.currentUserId) {
    if (ok) {
      next = logKarma(next, KARMA.HELP_CONFIRMED, `Moved ${displayName(owner)}'s load — confirmed`)
      next = pushToast(next, {
        tone: 'good',
        title: `+${KARMA.HELP_CONFIRMED} karma`,
        body: `${displayName(owner)} confirmed your handoff.`,
      })
    } else {
      // Quiet correction: karma adjusts, nothing is announced or displayed.
      next = logKarma(next, KARMA.HANDOFF_MISHANDLED, 'Handoff adjustment')
    }
  } else if (h.ownerId === state.currentUserId) {
    next = pushToast(
      next,
      ok
        ? { tone: 'good', title: 'Thanks for confirming', body: `${displayName(helper)} earned ${KARMA.HELP_CONFIRMED} karma.` }
        : { tone: 'info', title: 'Noted — thanks', body: 'We will surface your instructions more prominently next time.' },
    )
  }

  return next
}

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------
function reducer(state, action) {
  switch (action.type) {
    case 'TICK': {
      const realDelta = action.realDelta
      const realNow = state.realNow + realDelta
      let next = {
        ...state,
        realNow,
        virtualNow: state.virtualNow + realDelta * state.clockSpeed,
      }
      const now = next.virtualNow

      // 1. Cycles that have reached their end time.
      let anyFinished = []
      next = {
        ...next,
        machines: next.machines.map((m) => {
          if (m.state !== 'running' || !m.endsAt || now < m.endsAt) return m
          anyFinished.push(m)
          const hasOpenPref = m.handoff && m.handoff.mode !== 'no_touch'
          return {
            ...m,
            state: 'finished',
            finishedAt: m.endsAt,
            handoffStatus: hasOpenPref ? 'open' : 'locked',
            appRecord: { state: 'finished', updatedAt: now, frozen: false },
            report: null,
          }
        }),
      }

      for (const m of anyFinished) {
        if (m.ownerId === next.currentUserId) {
          next = pushNotification(next, {
            kind: 'cycle',
            title: `Your ${m.kind} is done`,
            body: `${machineLabel(m)} finished. Grab it within ${PROMPT_PICKUP_WINDOW_MIN} minutes for bonus karma.`,
            machineId: m.id,
          })
          next = pushToast(next, { tone: 'warn', title: `${machineLabel(m)} is done`, body: 'Your load is waiting for pickup.' })
        }
      }

      // 2. Keep Rack's own record in sync with reality as students interact
      //    with the app; the frozen ones are the point of the credibility
      //    problem and are deliberately left stale for the demo.
      next = {
        ...next,
        machines: next.machines.map((m) => {
          if (m.appRecord.frozen) return m
          if (m.appRecord.state === m.state && now - m.appRecord.updatedAt < 2 * MIN) return m
          return { ...m, appRecord: { state: m.state, updatedAt: now, frozen: false } }
        }),
      }

      // 3. Neighbours confirming handoffs you performed for them.
      for (const h of next.handoffs) {
        if (h.status === 'awaiting_confirm' && h.autoConfirmAtReal != null && realNow >= h.autoConfirmAtReal) {
          next = resolveHandoff(next, h.id, true)
        }
      }

      // 4. Demo-mode choreography.
      if (next.demo.active) {
        const target = next.machines.find((m) => m.id === next.demo.targetId)
        if (target) {
          if (next.demo.stage === 'waiting_finish' && target.state === 'finished') {
            next = {
              ...next,
              demo: { ...next.demo, stage: 'waiting_help', helpAt: target.finishedAt + 6 * MIN },
            }
            next = pushToast(next, {
              tone: 'warn',
              title: `${machineLabel(target)} just finished`,
              body: 'Clothes still inside — the owner said it is OK to move them to a dryer.',
            })
          } else if (next.demo.stage === 'waiting_help' && now >= next.demo.helpAt) {
            const dryer = firstOpenDryer(next, target.id)
            next = performHandoff(next, {
              machineId: target.id,
              helperId: 'u_meerkat',
              targetDryerId: dryer ? dryer.id : null,
            })
            next = { ...next, demo: { ...next.demo, stage: 'done' } }
          }
        }

        // Second demo beat: once your own load finishes with an open handoff
        // preference, a neighbor picks it up and you get the confirmation
        // prompt — the other half of the handoff loop, unattended.
        if (!next.demo.userHelped) {
          const ours = next.machines.find(
            (m) =>
              m.ownerId === next.currentUserId &&
              m.state === 'finished' &&
              m.handoffStatus === 'open' &&
              now >= m.finishedAt + 5 * MIN,
          )
          if (ours) {
            const dryer = ours.handoff.mode === 'dryer' ? firstOpenDryer(next, ours.id) : null
            next = performHandoff(next, {
              machineId: ours.id,
              helperId: 'u_marmot',
              targetDryerId: dryer ? dryer.id : null,
            })
            next = { ...next, demo: { ...next.demo, userHelped: true } }
          }
        }
      }

      // 5. Expire toasts on real time so demo speed does not blink them away.
      const live = next.toasts.filter((t) => realNow < t.expiresReal)
      if (live.length !== next.toasts.length) next = { ...next, toasts: live }

      return next
    }

    case 'SET_TAB':
      return { ...state, tab: action.tab, sheetMachineId: null }

    case 'SET_PROXIMITY': {
      const next = { ...state, inRoom: action.inRoom, flow: action.inRoom ? state.flow : null }
      return pushToast(next, {
        tone: action.inRoom ? 'good' : 'info',
        title: action.inRoom ? 'You are in the laundry room' : 'Viewing remotely',
        body: action.inRoom
          ? 'Actions unlocked — scan a machine to claim or help.'
          : 'You can look around, but actions need you on site.',
      })
    }

    case 'OPEN_SHEET':
      return { ...state, sheetMachineId: action.machineId }

    case 'CLOSE_SHEET':
      return { ...state, sheetMachineId: null }

    case 'OPEN_SETTINGS':
      return { ...state, settingsOpen: true }

    case 'CLOSE_SETTINGS':
      return { ...state, settingsOpen: false }

    case 'SET_FOCUS':
      return { ...state, focusMachineId: action.machineId }

    // ---- flows -------------------------------------------------------------
    case 'START_FLOW': {
      if (!state.inRoom) return state
      return {
        ...state,
        sheetMachineId: null,
        flow: {
          type: action.flowType,
          machineId: action.machineId,
          step: action.flowType === 'help' ? 'instructions' : 'scan',
          scanStatus: 'scanning',
          targetDryerId: null,
          checks: {},
        },
      }
    }

    case 'FLOW_SET':
      return state.flow ? { ...state, flow: { ...state.flow, ...action.patch } } : state

    case 'FLOW_CANCEL':
      return { ...state, flow: null }

    // ---- state-changing actions (all proximity gated) ----------------------
    case 'CLAIM': {
      const m = state.machines.find((x) => x.id === action.machineId)
      if (!m || m.state !== 'open' || !state.inRoom) return state
      const cycleMin = m.kind === 'washer' ? WASHER_CYCLE_MIN : DRYER_CYCLE_MIN
      let next = withMachine(state, m.id, {
        state: 'running',
        ownerId: state.currentUserId,
        startedAt: state.virtualNow,
        endsAt: state.virtualNow + cycleMin * MIN,
        finishedAt: null,
        cycleMin,
        handoff: action.handoff,
        handoffStatus: 'none',
        appRecord: freshRecord(state, 'running'),
        report: { state: 'running', byId: state.currentUserId, at: state.virtualNow },
      })
      next = { ...next, users: bumpUser(next.users, next.currentUserId, (u) => ({ loadsThisMonth: u.loadsThisMonth + 1 })) }
      next = pushNotification(next, {
        kind: 'cycle',
        title: `Load started on ${machineLabel(m)}`,
        body: `${cycleMin} minutes · handoff set to "${HANDOFF_META[action.handoff.mode].label}".`,
        machineId: m.id,
      })
      next = pushToast(next, { tone: 'good', title: `${machineLabel(m)} is yours`, body: `${cycleMin} minutes on the clock.` })
      return next
    }

    case 'UPDATE_HANDOFF': {
      // Setting your own handoff preference is just stating your wishes — it
      // doesn't touch a machine, so it works from anywhere, unlike claiming,
      // helping, or flagging one.
      const m = state.machines.find((x) => x.id === action.machineId)
      if (!m || m.ownerId !== state.currentUserId) return state
      const openPref = action.handoff.mode !== 'no_touch'
      let next = withMachine(state, m.id, {
        handoff: action.handoff,
        handoffStatus: m.state === 'finished' ? (openPref ? 'open' : 'locked') : 'none',
      })
      next = pushToast(next, {
        tone: 'good',
        title: 'Handoff preference saved',
        body: HANDOFF_META[action.handoff.mode].label,
      })
      return next
    }

    case 'PICKUP': {
      if (!state.inRoom) return state
      const m = state.machines.find((x) => x.id === action.machineId)
      if (!m || m.state !== 'finished' || m.ownerId !== state.currentUserId) return state
      const waited = minutesSince(m.finishedAt, state.virtualNow)
      const prompt = waited <= PROMPT_PICKUP_WINDOW_MIN
      const delta = prompt ? KARMA.PROMPT_PICKUP : KARMA.PICKUP
      let next = withMachine(state, m.id, {
        state: 'open',
        ownerId: null,
        startedAt: null,
        endsAt: null,
        finishedAt: null,
        handoff: null,
        handoffStatus: 'none',
        appRecord: freshRecord(state, 'open'),
        report: { state: 'open', byId: state.currentUserId, at: state.virtualNow },
      })
      next = { ...next, users: bumpUser(next.users, next.currentUserId, (u) => ({ karma: u.karma + delta })) }
      next = logKarma(next, delta, prompt ? `Prompt pickup on ${machineLabel(m)} (${waited} min)` : `Picked up ${machineLabel(m)}`)
      next = {
        ...next,
        notifications: next.notifications.map((n) => (n.machineId === m.id && n.kind === 'cycle' ? { ...n, resolved: true } : n)),
      }
      next = pushToast(next, {
        tone: 'good',
        title: `+${delta} karma`,
        body: prompt ? `Picked up ${waited} min after the buzzer. Machine freed.` : `${machineLabel(m)} is free again.`,
      })
      return next
    }

    case 'FLAG_BROKEN': {
      if (!state.inRoom) return state
      const m = state.machines.find((x) => x.id === action.machineId)
      if (!m || m.state === 'broken') return state
      let next = withMachine(state, m.id, {
        state: 'broken',
        brokenReason: action.reason,
        ownerId: null,
        endsAt: null,
        finishedAt: null,
        handoff: null,
        handoffStatus: 'none',
        appRecord: freshRecord(state, 'broken'),
        report: { state: 'broken', byId: state.currentUserId, at: state.virtualNow },
      })
      next = { ...next, users: bumpUser(next.users, next.currentUserId, (u) => ({ karma: u.karma + KARMA.FLAG_BROKEN })) }
      next = logKarma(next, KARMA.FLAG_BROKEN, `Flagged ${machineLabel(m)} as out of order`)
      next = pushToast(next, {
        tone: 'good',
        title: `+${KARMA.FLAG_BROKEN} karma`,
        body: `${machineLabel(m)} marked out of order for everyone.`,
      })
      return next
    }

    case 'UNFLAG_BROKEN': {
      if (!state.inRoom) return state
      const next = withMachine(state, action.machineId, {
        state: 'open',
        brokenReason: null,
        appRecord: freshRecord(state, 'open'),
        report: { state: 'open', byId: state.currentUserId, at: state.virtualNow },
      })
      return pushToast(next, { tone: 'good', title: 'Back in service', body: 'Thanks for keeping the room current.' })
    }

    case 'COMPLETE_HELP': {
      if (!state.inRoom) return state
      let next = performHandoff(state, {
        machineId: action.machineId,
        helperId: state.currentUserId,
        targetDryerId: action.targetDryerId,
      })
      return next
    }

    case 'RESOLVE_HANDOFF':
      if (!state.inRoom) return state
      return resolveHandoff(state, action.handoffId, action.ok)

    case 'DISMISS_NOTIFICATION':
      return { ...state, notifications: state.notifications.map((n) => (n.id === action.id ? { ...n, resolved: true, actionable: false } : n)) }

    case 'REDEEM': {
      const item = BUTTERY_ITEMS.find((i) => i.id === action.itemId)
      const me = userById(state, state.currentUserId)
      if (!item || !me || me.karma < item.cost || state.redeemed[item.id]) return state
      let next = {
        ...state,
        users: bumpUser(state.users, state.currentUserId, (u) => ({ karma: u.karma - item.cost })),
        redeemed: { ...state.redeemed, [item.id]: { at: state.virtualNow, code: `RACK-${Math.floor(1000 + ((uid + item.cost) * 7919) % 9000)}` } },
      }
      next = logKarma(next, -item.cost, `Redeemed ${item.name} at the buttery`)
      next = pushToast(next, { tone: 'good', title: 'Redeemed', body: `Show the code at the buttery window for your ${item.name.toLowerCase()}.` })
      return next
    }

    case 'REROLL_ALIAS': {
      const me = userById(state, state.currentUserId)
      const taken = state.users.map((u) => u.alias)
      const pool = SPARE_ALIASES.filter((a) => !taken.includes(a))
      const options = pool.length ? pool : SPARE_ALIASES
      const pick = options[Math.floor(Math.random() * options.length)] || me.alias
      let next = { ...state, users: bumpUser(state.users, state.currentUserId, () => ({ alias: pick })) }
      return pushToast(next, { tone: 'good', title: `You are now ${pick} '${me.year}`, body: 'This handle sticks until the 1st of next month.' })
    }

    case 'TOGGLE_DEMO': {
      if (state.demo.active) {
        let next = { ...state, clockSpeed: 1, demo: { active: false, targetId: null, stage: 'idle', helpAt: null, userHelped: false } }
        return pushToast(next, { tone: 'info', title: 'Demo mode off', body: 'Back to real time.' })
      }
      const target = state.machines.find((m) => m.isDemoTarget)
      if (!target) return state
      let next = withMachine(state, target.id, {
        state: 'running',
        ownerId: 'u_narwhal',
        startedAt: state.virtualNow - (WASHER_CYCLE_MIN - 4) * MIN,
        endsAt: state.virtualNow + 4 * MIN,
        finishedAt: null,
        cycleMin: WASHER_CYCLE_MIN,
        handoff: { mode: 'dryer', dryerSetting: 'medium', notes: 'Anything cotton on medium is great. Thank you!' },
        handoffStatus: 'none',
        appRecord: freshRecord(state, 'running'),
        report: null,
      })
      next = {
        ...next,
        clockSpeed: DEMO_SPEED,
        tab: 'room',
        sheetMachineId: null,
        flow: null,
        focusMachineId: target.id,
        demo: { active: true, targetId: target.id, stage: 'waiting_finish', helpAt: null, userHelped: false },
      }
      return pushToast(next, {
        tone: 'info',
        title: `Demo mode · ${DEMO_SPEED}× clock`,
        body: `Watch ${machineLabel(target)}: running → done → a neighbor moves it.`,
      })
    }

    case 'DISMISS_TOAST':
      return { ...state, toasts: state.toasts.filter((t) => t.id !== action.id) }

    default:
      return state
  }
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------
const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, makeInitialState)
  const lastRef = useRef(Date.now())

  useEffect(() => {
    lastRef.current = Date.now()
    const id = setInterval(() => {
      const t = Date.now()
      const realDelta = Math.min(2000, t - lastRef.current)
      lastRef.current = t
      if (realDelta > 0) dispatch({ type: 'TICK', realDelta })
    }, 250)
    return () => clearInterval(id)
  }, [])

  const value = useMemo(() => {
    const me = state.users.find((u) => u.id === state.currentUserId)
    return {
      state,
      dispatch,
      me,
      machines: state.machines,
      now: state.virtualNow,
      userById: (id) => state.users.find((u) => u.id === id),
    }
  }, [state])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>')
  return ctx
}

export { BUTTERY_ITEMS }
