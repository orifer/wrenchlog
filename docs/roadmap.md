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
- [ ] Migration of the original spreadsheet, first pass: vehicle, schedule,
      history and odometer ([migration](migration.md))

## M2 — Notebook and manuals
- [x] Sections and blocks: value, table, steps, note, checklist, link
- [ ] Image blocks (upload, kept in the vehicle's folder and in its Wrenchlog file)
- [x] Pinning, and blocks linked to tasks
- [x] Search across blocks, tasks and the service log
- [ ] Documents: upload PDFs, in-app viewer, open at a page, optional printed page labels,
      manual page blocks
- [ ] "Add to notebook" from the viewer: bookmark a page, crop part of it, or
      type a value, table or steps with the source page filled in
- [ ] Pack import into a vehicle: preview, pick items, update by stable ID,
      show differences for edited blocks and for tasks' intervals
- [ ] Pack format documented with a made-up example
- [ ] First real pack for the motorcycle's manual: wheel removal and oil
      change, then torque tables, specifications and schedule (kept out of
      the repository)

See [notebook and manuals](notebook.md).

## M3 — Costs, parts and tools
- [ ] Recurring and one-off costs
- [ ] Yearly totals, cost per km, spending by category, yearly budget
- [ ] Parts with part numbers, prices and links, linked to tasks
- [ ] Tools and wishlist
- [ ] DIY vs workshop comparison

- [ ] Migration, second pass: costs, parts, tools and links

After M3, everything the spreadsheet did is covered.

## M4 — Alerts, units and hand-over
- [ ] Push notifications via ntfy: due soon and overdue, sent once each ([D14](decisions.md#d14-notifications-in-app-alerts-first-push-later))
- [ ] Unit settings: km or miles, bar or psi, Nm or lb-ft, currency
- [ ] Service history report for a buyer (self-contained HTML, printable to PDF)

## M5 — Component tracking
- [ ] Tyres: brand, model, size, fitted date and km, DOT date and age warning, wear notes
- [ ] Battery: model, fitted date, measured voltages over time

## Backlog

| Idea | Notes |
|---|---|
| AI drafts inside the app | Select manual pages, get draft blocks in the import preview. Needs your own AI provider key ([D18](decisions.md#d18-manuals-kept-whole-content-added-in-generic-ways)) |
| Search inside documents | Use the PDF's text layer to find manual pages by word |
| Offline mode | Low priority, only if needed once the app is in use |
| Web push | Alternative to ntfy, if needed |
| Cloudflare Access | Extra protection in front of the app ([D5](decisions.md#d5-single-user-login-once-per-device-90-day-session)) |
| Multiple users | Probably unnecessary. Would need a different login design |
