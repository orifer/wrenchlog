# Roadmap

Milestones are in build order, most important first. Each milestone ends in a
release. Ideas in the backlog are not planned yet.

## M0 — Foundations
- [x] Repository, license, decisions and roadmap
- [x] Tech stack ([D11](decisions.md#d11-tech-stack))
- [x] Design direction: themes, typography, main screens ([design](design.md))
- [ ] Project skeleton: SvelteKit app, shared types, lint, formatting, tests
- [ ] Design tokens and base components for both themes
- [ ] CI: lint, type check, tests and Docker build on every push and pull request
- [ ] Release workflow: a dated version tag (`v2027.01.0`) publishes the image
- [ ] Unraid template and install guide (port, appdata path, Cloudflare tunnel)

## M1 — Usable every day
Goal: the spreadsheet can be retired for the motorcycle.

- [ ] Storage: JSON files, safe writes, schema versions and conversions
- [ ] First start: set the password, create the first vehicle
- [ ] Login: 90-day renewing session, rate limiting, log out all devices
- [ ] Garage: create, edit, archive, restore and delete vehicles
- [ ] Tasks and groups: create and edit, km and/or months intervals
- [ ] Odometer: quick "update km", list of readings
- [ ] Log service (job card): due tasks pre-ticked, updates each task's "last done"
- [ ] History: service records and odometer readings
- [ ] Dashboard, road ahead: "Behind you" strip, upcoming tasks on a km scale,
      predicted dates from average km per day, bundles of nearby tasks
- [ ] Dashboard, systems view
- [ ] Task detail: km and time limits side by side, "comes first" highlighted
- [ ] In-app alerts: overdue count badge
- [ ] Light (Paper) and dark (Workshop) themes, following the device
- [ ] Vehicle export and import (Wrenchlog file)
- [ ] Installable on the phone's home screen
- [ ] One-off migration of the original spreadsheet ([migration](migration.md))

## M2 — Notebook and manuals
- [ ] Sections and blocks: value, table, steps, note, checklist, link, manual page, image
- [ ] Pinning, and blocks linked to tasks
- [ ] Search across blocks, tasks and the service log
- [ ] Documents: upload PDFs, in-app viewer, open at a page, printed page labels
- [ ] Pack import: blocks, images and a maintenance schedule, with preview and
      a comparison against the vehicle's current tasks
- [ ] First pack: the Speed Triple service manual (kept out of the repository)

See [notebook and manuals](notebook.md).

## M3 — Costs, parts and tools
- [ ] Recurring and one-off costs
- [ ] Yearly totals, cost per km, spending by category, yearly budget
- [ ] Parts with part numbers, prices and links, linked to tasks
- [ ] Tools and wishlist
- [ ] DIY vs workshop comparison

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
| Search inside documents | Use the PDF's text layer to find manual pages by word |
| Offline mode | Low priority, only if needed once the app is in use |
| Web push | Alternative to ntfy, if needed |
| Cloudflare Access | Extra protection in front of the app ([D5](decisions.md#d5-single-user-login-once-per-device-90-day-session)) |
| Multiple users | Probably unnecessary. Would need a different login design |
| Hosted version | Idea for the future: free app, paid cloud sync and backup across devices, for vehicles and other things that need maintenance. The market is crowded; revisit once the app has proven itself |
