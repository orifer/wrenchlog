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

## Backlog

| Idea | Notes |
|---|---|
| AI drafts inside the app | Select manual pages, get draft blocks in the import preview. Needs your own AI provider key ([D18](decisions.md#d18-manuals-kept-whole-content-added-in-generic-ways)) |
| Search inside documents | Use the PDF's text layer to find manual pages by word |
| Offline mode | Low priority, only if needed once the app is in use |
| ntfy | Alternative to Web push, if it turns out to be unreliable on a phone |
