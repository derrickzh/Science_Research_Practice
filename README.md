# Rack

An interactive prototype of **Rack** — a laundry coordination app for a Yale residential college.

Rack is a prototype of the layer nobody has built for a shared laundry room: the *social* one. The
abandoned load, the awkwardness of moving a stranger's clothes, and the norms that make it work.
None of the machines are wired up — there is no vendor sensor hardware in this prototype, on the
theory that the college isn't installing any. Every status in Rack comes from a cycle someone
started in the app, or from a student standing in the room reporting what they see.

> There are no punitive mechanics anywhere in Rack. No reporting to administrators, no "worst
> offender" boards, no public shaming. The only karma deduction in the entire app is a handoff the
> owner says was done wrong, and it is applied silently.

## Running it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production bundle into dist/
npm run preview
```

React 18 + Vite 5 + Tailwind 3, no backend. All state lives in memory with realistic seed data.
Designed for a 390 × 844 phone; on a wider screen it renders inside a device frame so a desktop
screen-recording reads as an intentional product shot.

## What is in it

| Screen | What it does |
| --- | --- |
| **Room** | The wall of 25 stacked washer/dryer pairs (50 machines) as a horizontally scrollable strip, plus a live status banner, a "disagreeing readings" section, and the pickup queue |
| **My Laundry** | Your active cycles with a live countdown and progress ring, the handoff preference editor, mocked lock-screen push notifications, and the owner-confirmation prompt |
| **Help Out** | The queue of loads whose owners have explicitly asked for help, with their written instructions, and the full scan-and-confirm helper flow |
| **Standings** | Karma balance, three positively framed leaderboards, class-year team standings, a live countdown to the monthly reset, and last month's Hall of Fame |
| **Buttery** | Karma redemption shop with affordable, unaffordable and redeemed states |

### The room

One straight wall, dryers stacked on washers. **25 bays**, each holding a washer with a dryer
stacked on top — **25 pairs, 50 machines**. Washers and dryers are numbered left to right within
their own row (W1–W25 on the bottom, D1–D25 on top).

### Machine states

Colour is never the only signal — every state carries a distinct glyph and a text label.

| State | Colour | Glyph | Shows |
| --- | --- | --- | --- |
| Open | green | `◌` open door | "Open / ready" |
| Running | red | `✻` tumbling drum | live countdown, ticking every second |
| Finished | amber | `🧺` full basket | "done X min ago"; past 15 minutes the tile deepens, pulses and gains an alert ring |
| Out of order | gray | `⚑` flag | the student-reported reason |

### Status provenance

Rack has no machines wired in. Every card shows **where its status came from**: Rack's own record
(built from a cycle started in the app, or from an earlier report, with a last-confirmed timestamp)
or `Reported by <Alias> '<year>, X min ago`. A student standing in the room can correct Rack's
record for display — but the disagreement is never resolved silently. Conflicting machines carry a
`⚠ ?` badge in the strip, a dedicated "Disagreeing readings" section on the Room tab, and a detail
sheet showing Rack's own record struck through beside the highlighted student report. A record
nobody has confirmed in over ten minutes is marked unconfirmed even when nothing contradicts it.

### The handoff system

When you claim a washer you set a handoff preference: **Do not touch**, **OK to move to a dryer**
(with a dryer setting and optional free-text notes), or **OK to unload onto the folding table**.

A finished machine with an open preference gets a "Help them out" affordance in the strip and in the
Help Out queue. A helper reads the owner's stated instructions, scans the machine, picks the
destination dryer and ticks off what they actually did. The owner is notified and confirms; a
confirmed handoff awards the helper karma, and a handoff flagged as done wrong costs the helper
karma and nothing else — no callout, no owner-facing "reported" language.

A load moved on the owner's behalf starts its new cycle set to "do not touch": permission was given
for one move, not for the rest of the night.

### Proximity lock

Viewing works from anywhere. Every action that touches a machine — claiming, helping, confirming a
handoff, flagging one broken — requires being in the room and scanning the machine's QR sticker (a
pure UI simulation; no camera is ever accessed). Toggle the header between **In laundry room** and
**Remote**: remote does not hide the buttons, it disables them with a dashed border and an inline
explanation. The one exception is your own handoff preference: editing what you're asking for is
just a statement of intent, not a physical action, so it stays editable — from My Laundry or a
machine's detail sheet — whether you're in the room or not.

### Identity

Everyone is `[Adjective Animal] '<year>` drawn from a curated pool of twenty handles — never free
text. Settings offers one **Reroll handle** button; the handle then persists for the rest of the
month so karma and handoff history stay attributable to one person without naming them.

### Demo mode

The app runs on a virtual clock rather than reading `Date.now()` directly, which makes the header's
**Demo mode** button possible: it fast-forwards that clock to 60× and re-arms a chosen washer so a
recording can capture a complete lifecycle unattended in about fifteen seconds —

1. `t+0s` Washer 3 is running with four virtual minutes left, highlighted and scrolled into view.
2. `t+4s` it finishes and turns amber with an open handoff request.
3. `t+10s` a seeded NPC neighbor moves the load into an open dryer on the owner's stated setting;
   Washer 3 turns green, the dryer starts, and a toast narrates it.
4. `t+~18s` your own washer finishes and a neighbor helps with it, so the owner-confirmation prompt
   appears on My Laundry.

Toggling demo mode off returns the clock to real time with no further effect.

## Layout of the source

```
src/
  data/       seed data, the alias pool, and pure derivation helpers
  context/    one reducer holding machines, users, karma, handoffs, notifications and the clock
  components/ one file per screen plus the shared sheet, modal, flow and UI primitives
```
