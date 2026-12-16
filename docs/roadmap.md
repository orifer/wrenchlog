# Roadmap

Milestones are in build order. Items in the backlog are not decided yet: they
get promoted into a milestone, or dropped, as planning continues.

## M0 — Foundations
- [x] Repository, license, decisions and roadmap
- [ ] Confirm the tech stack ([D11](decisions.md#d11-proposed-tech-stack-not-final))
- [ ] Project skeleton: server, web app, shared types, lint, tests
- [ ] CI: lint, type check, tests and Docker build on every push and pull request
- [ ] Release workflow: a version tag publishes the image to the GitHub container registry
- [ ] Unraid template and install guide (port, appdata path, Cloudflare tunnel)

## M1 — Core
- [ ] Storage: JSON files, safe writes, schema versions and conversions
- [ ] Login: first-start password, 90-day renewing session, rate limiting, log out all devices
- [ ] Vehicles: create, edit, mark as sold
- [ ] Odometer: quick "update km", reading list, chart
- [ ] Maintenance tasks and groups, with km and/or months intervals
- [ ] Service log: one entry for several tasks, updates their "last done"
- [ ] Dashboard: overdue / due soon / OK, whichever comes first, predicted due dates
- [ ] Installable on the phone's home screen, layout designed for phone first

## M2 — Import and export
- [ ] Excel import with preview and review of flagged rows ([details](excel-import.md))
- [ ] Vehicle export and import (vehicle folder as a zip)
- [ ] Service history report for a buyer (self-contained HTML, printable to PDF)

## M3 — Reference
- [ ] Quick specs: categories, conditions, pinned specs
- [ ] Procedures: steps, images, linked specs, tools and parts
- [ ] Documents: upload PDFs, open at a page
- [ ] Search across specs, procedures, tasks and the service log
- [ ] Specs and procedures shown on their linked tasks
- [ ] Reference pack import (JSON plus images)

See [Reference section](reference-section.md) for the design.

## M4 — Costs, parts and tools
- [ ] Recurring and one-off costs
- [ ] Yearly totals, cost per km, spending by category
- [ ] Parts with part numbers, prices and links, linked to tasks
- [ ] Tools and wishlist
- [ ] DIY vs workshop comparison

After M4, everything the spreadsheet does is covered.

## Backlog (to discuss)

| Idea | Notes |
|---|---|
| Offline mode | Cached data on the phone, with new entries queued until the server is reachable. At least the reference section is worth having offline |
| Calendar feed | A calendar URL the phone subscribes to, showing upcoming due dates |
| Task templates | Save a vehicle's schedule and reuse it for another vehicle |
| Shared reference | Specs or procedures used by several vehicles |
| Tyre tracking | Brand, size, fitted date and km, DOT age, wear notes |
| Battery tracking | Model, fitted date, measured voltages |
| Due-soon notifications | Push or email reminders. Needs more setup than a calendar feed |
| Dark mode | |
| Multiple users | Probably unnecessary. Would need a different login design |
| Other units | Miles, psi, lb-ft, other currencies |
| Cloudflare Access | Extra protection in front of the app ([D5](decisions.md#d5-single-user-login-once-per-device-90-day-session)) |
