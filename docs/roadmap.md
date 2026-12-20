# Roadmap

Milestones are in build order, most important first. Each milestone ends in a
release. Ideas in the backlog are not planned yet.

## M0 — Foundations
- [x] Repository, license, decisions and roadmap
- [x] Tech stack ([D11](decisions.md#d11-tech-stack))
- [x] Design direction: themes, typography, main screens ([design](design.md))
- [x] Project skeleton: SvelteKit app, shared types, lint, formatting, tests
- [x] Design tokens and base components for both themes
- [x] CI: lint, type check, tests and Docker build on every push and pull request
- [x] Release workflow: a dated version tag (`v2027.1.0`) publishes the image
- [x] Unraid template and install guide (port, appdata path, Cloudflare tunnel) ([install](install.md))
- [x] First release, `vYEAR.MONTH.0`: pushed when the maintainer decides

## M1 — Usable every day
Goal: the spreadsheet can be retired for the motorcycle.

- [x] Storage: JSON files, safe writes, schema versions and conversions
- [x] First start: set the password, create the first vehicle (with a rough km per year)
- [x] Login: 90-day renewing session, rate limiting, log out all devices
- [x] Garage: create (empty or from a Wrenchlog file), edit, archive, restore and delete vehicles
- [x] Tasks and groups: create and edit, km and/or months intervals
- [x] Odometer: quick "update km", list of readings
- [x] Log service (job card): due tasks pre-ticked, updates each task's "last done"
- [x] History: service records and odometer readings
- [x] Dashboard, road ahead: "Behind you" strip, upcoming tasks in the order
      you'll reach them, spaced by distance and labelled with km and predicted
      date (from average km per day), bundles of nearby tasks. A true km scale
      with tick marks is not built
- [x] Dashboard, systems view
- [x] Task detail: km and time limits side by side, "comes first" highlighted
- [x] In-app alerts: overdue count badge
- [x] Light theme (Paper) by default; dark (Workshop) and auto in settings
- [x] Vehicle export and import (Wrenchlog file)
- [x] Installable on the phone's home screen
- [x] Migration of the original spreadsheet, first pass: vehicle, schedule,
      history and odometer ([migration](migration.md))

## M2 — Notebook and manuals
- [x] Sections and blocks: value, table, steps, note, checklist, link
- [x] Image blocks (upload, kept in the vehicle's folder and in its Wrenchlog file)
- [x] Pinning, and blocks linked to tasks
- [x] Search across blocks, tasks and the service log
- [x] Documents: upload PDFs, in-app viewer, open at a page, optional printed page labels,
      manual page blocks, carried in the Wrenchlog file
- [x] "Add to notebook" from the viewer: bookmark a page, crop part of it, or
      type a value, table or steps with the source page filled in
- [x] Pack import into a vehicle: preview, pick items, update by stable ID,
      show differences for edited blocks and for tasks' intervals
- [x] Pack format documented with a made-up example ([packs](packs.md))
- [x] First real pack for the motorcycle's manual: wheel removal and oil
      change, then torque tables, specifications and schedule (kept out of
      the repository)

See [notebook and manuals](notebook.md).

## M3 — Costs, parts and tools
- [x] Recurring and one-off costs
- [x] Yearly totals, cost per km, spending by category, yearly budget
- [x] Parts with part numbers, prices and links, linked to tasks
- [x] Tools and wishlist

- [x] Migration, second pass: parts, tools and links through a private pack; costs entered by hand ([migration](migration.md#second-pass))

After M3, everything the spreadsheet did is covered.

## M4 — Alerts, units and hand-over
- [x] Push notifications via Web push: due soon and overdue, sent once each ([D14](decisions.md#d14-notifications-in-app-alerts-first-push-later))
- [x] Unit settings: km or miles, bar or psi, Nm or lb-ft, currency ([D19](decisions.md#d19-units-stored-metric-shown-your-way))
- [x] Service history report for a buyer: one self-contained HTML page, printable to PDF

## M5 — Component tracking
- [x] Tyres: brand, model, size, fitted date and km, DOT date and age warning, wear notes
- [x] Battery: model, fitted date, measured voltages over time

## Proposed after the audit

**Not agreed yet.** These come from the [audit of v2026.12.14](audit.md); the
IDs point to its tables, which hold the evidence and the proposed fix for each.
Items move into a milestone above, or out, once decided.

### M6 — Fix what the audit found
Goal: no wrong value is saved without a word, and no page crashes.

- [x] Numbers typed the Spanish way, decimals in whole-number fields, emptied settings (B3, B4, B9)
- [x] Vehicles that hardly move: the crash, tasks piled at "now", old readings, the averaging window (B1, B7, B13, B14)
- [x] Miles: the job card's odometer, small torque values (B2, B17)
- [x] One save per tap, on every form (B5)
- [x] Costs: future dates, cost per km on partial readings (B6, B15)
- [x] Odometer typos: confirm, and a way back (B10)
- [x] Notebook tables and search by task (B8, B20)
- [x] Imported services keep their workshop (B11)
- [x] Tyre checks (B16)
- [x] Phone overflow, date formats, wording, the component page (B12, B18, B19, B21)

### M7 — A sturdier server
- [x] Login and visitors who aren't logged in (S1, S2, S3)
- [x] Errors that explain themselves: logging, refused saves as field messages (S4, S5)
- [x] Damaged login and notification files (S6)
- [x] Security headers (S7)
- [x] Time zone made visible (S8)
- [x] Export and import of large files, piece by piece (S9)
- [x] Notification check retries (S10)
- [x] Start the image in CI before release (S11)
- [x] Small things (S13)

### M8 — Easier every day
- [x] Starter schedules for a motorcycle and a car (E1)
- [x] Tyre and battery warnings on Status and in the garage, in two colours (E2, E7)
- [x] Tyres for four wheels, and fitting a set (E3)
- [x] Pack import recognises near matches (E4)
- [x] Search from every tab (E5, with U16)
- [x] Larger tap targets (E6)

### M9 — Hand-over and safety net
- [x] A fuller buyer's report: tasks per service, schedule with last done, tyres, battery (H1)
- [x] Export without private things (H2)
- [x] Download everything (H3)
- [x] Daily copies of the data files (S12)
- [x] Receipts and photos on a service (H4)

### M10 — More from what's recorded
- [x] Laid up: no distance expected until a date (F1)
- [x] Shopping list for the next job (F2)
- [x] Reminders for dated costs (F3)
- [x] Trend lines for battery voltage and tyre tread (F4)
- [x] Make a pack from a vehicle (F5)
- [x] Battery type sets the voltage limits (F6)
- [x] Number and date format setting (F7)

### M11 — Bigger ideas
- [x] Desktop layout (D1)
- [x] Garage mode for procedures (D2)
- [x] A year in review (D3)
- [x] Home-screen shortcuts (D4)

### M12 — One consistent interface
Slips against the design, fixed without new mockups. Numbered last, but not
last in priority: most of it is small.

- [x] One look for Save and for adding (U1)
- [x] One section label, one "selected" style, sizes from the tokens (U2, U3, U4)
- [x] One style for detail page titles (U5)
- [x] A neutral notice, the app's own file button, select and checkboxes (U7, U9)
- [x] The road ahead: one date style, a wider rail label (U19)
- [x] The job card's tasks under their groups (U20)
- [x] Sub-page headers on a desktop (U21)
- [x] Update km as a sheet (U22)
- [x] Spacing and wrapping slips (U24)
- [x] Design document up to date (U25)

### M13 — Screens redrawn
Changes to designs that were agreed, and screens that never had one. Each
was drawn as a mockup first, and the choices are in
[D27](decisions.md#d27-screens-redrawn).

- [x] Accent colour for actions only (U11)
- [x] The floating button says what it does (U12)
- [x] Line icons for block types (U6)
- [x] Stronger field borders (U8)
- [x] Pressed, hover and busy states, one confirmation after saving (U10)
- [x] More as a vehicle card and places to go (U13)
- [x] Settings in cards (U14)
- [x] History as the road behind (U15)
- [x] A shorter top for the Notebook, with search (U16, E5): done in M8
- [x] A block's page and the viewer's header (U17, U18)
- [x] The road ahead: a largest gap (U19, C2): option A, the longest empty stretch drawn dotted
- [x] A colour per vehicle (U23): six muted colours; no photo

## Backlog

| Idea | Notes |
|---|---|
| AI drafts inside the app | Select manual pages, get draft blocks in the import preview. Needs your own AI provider key ([D18](decisions.md#d18-manuals-kept-whole-content-added-in-generic-ways)) |
| Search inside documents | Use the PDF's text layer to find manual pages by word |
| Offline mode | Low priority, only if needed once the app is in use |
| ntfy | Alternative to Web push, if it turns out to be unreliable on a phone |
