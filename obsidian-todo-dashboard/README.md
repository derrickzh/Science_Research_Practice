# Todo Dashboard (Obsidian plugin)

Consolidates every `- [ ]` to-do scattered across your vault into one
**Todo Dashboard** view, grouped by due date (Overdue / Due today / Upcoming /
Later / No date), with a quick-add box for capturing new to-dos without
leaving the dashboard. It's a normal Obsidian plugin, so it runs everywhere
Obsidian runs — desktop **and** the iOS/iPadOS app — and stays in sync the
same way the rest of your vault does (Obsidian Sync, iCloud Drive, etc.).

No separate server, database, or account. The vault itself is the "memory" —
this plugin just reads and renders it. Checking a box in the dashboard edits
the original checkbox in the original note, and vice versa.

## What it recognizes

Plain Markdown checkboxes:

```markdown
- [ ] Draft the intro section
- [x] Send the reminder email
```

Optionally, [Tasks plugin](https://publish.obsidian.md/tasks/)-style emoji
metadata on the same line:

- `📅 2026-08-10` — due date (drives the grouping)
- `🔺 ⏫ 🔼 🔽 ⏬` — priority (highest → lowest)
- `#tags` — shown as badges

```markdown
- [ ] Submit IRB amendment 📅 2026-08-10 ⏫ #research
```

Tasks with no `📅` date land in **No date**; tasks with a past date land in
**Overdue** automatically.

## Install (manual — no Obsidian account/store needed)

1. In your vault, create the folder `.obsidian/plugins/todo-dashboard/`.
2. Copy these three files from this folder into it:
   - `manifest.json`
   - `main.js`
   - `styles.css`
3. In Obsidian: **Settings → Community plugins** → turn off Restricted mode
   if needed → find **Todo Dashboard** in the list → enable it.
4. Open the dashboard via the checkmark icon in the left ribbon, or the
   command palette → "Open Todo Dashboard".

Because the plugin files live inside `.obsidian/plugins/` in the vault
itself, once you copy them in they sync to every device the vault syncs to —
including your iPhone.

## Get it on your iPhone

You said your vault already syncs via Obsidian Sync or iCloud, so:

1. Do the manual install above **once**, on whichever device you edit the
   vault's files on (desktop is easiest for copying files into
   `.obsidian/plugins/`).
2. Let sync catch up.
3. On iPhone, open the Obsidian app → **Settings → Community plugins** →
   enable **Todo Dashboard** (community plugins are supported on mobile, but
   each device needs the plugin turned on individually the first time).
4. Tap the checkmark ribbon icon (or use the command palette) to open the
   dashboard.

From then on, edits on any device — including checking things off on your
phone — sync back through the normal vault sync, no extra step.

## Settings

**Settings → Todo Dashboard**:

| Setting | Purpose |
|---|---|
| Group by | `Due date` groups Overdue/Due today/Upcoming/Later/No date. `Tag / category` groups by each task's top-level tag instead — e.g. `#yale/academics/courses` groups under "Yale", `#hockey` under "Hockey"; untagged tasks land in Uncategorized. |
| Included folders | Comma-separated folders to scan. Empty = whole vault. |
| Excluded folders | Comma-separated folders to skip (defaults to `Templates`). |
| Inbox file | Where quick-add entries get appended. Default `Inbox.md`. |
| Show completed tasks | In Due date mode, adds a Completed group at the bottom. In Tag mode, completed tasks show inline (struck through) within their category. |
| Upcoming window (days) | How many days out counts as "Upcoming" vs "Later". Only used in Due date mode. |

## Development

```bash
npm install
npm run dev    # watch mode, rebuilds main.js on change
npm run build  # type-checks and produces a production main.js
```

Source lives in `src/`:

- `src/parser.ts` — scans the vault, extracts tasks, toggles checkboxes,
  appends new tasks to the inbox file.
- `src/view.ts` — the dashboard `ItemView`: grouping, rendering, quick-add.
- `src/main.ts` — plugin lifecycle, ribbon icon/command, settings tab,
  auto-refresh on vault changes.
