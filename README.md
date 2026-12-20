<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.webp">
    <img src="docs/images/hero-light.webp" width="880" alt="Wrenchlog: the service book for vehicles you look after yourself. Three phone screens show a motorcycle's road ahead with two overdue tasks, an oil change procedure and the oil change task with the parts it needs.">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/orifer/wrenchlog/releases/latest"><img src="https://img.shields.io/github/v/release/orifer/wrenchlog?label=release&color=c2410c" alt="Latest release"></a>
  <a href="https://github.com/orifer/wrenchlog/actions/workflows/release.yml"><img src="https://github.com/orifer/wrenchlog/actions/workflows/release.yml/badge.svg" alt="Release workflow"></a>
  <a href="https://github.com/orifer/wrenchlog/pkgs/container/wrenchlog"><img src="https://img.shields.io/badge/image-ghcr.io-1c1a17" alt="Container image on ghcr.io"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-625b50" alt="MIT license"></a>
</p>

<p align="center">
  <b>Know what's due</b> · <b>Log it in seconds</b> · <b>Keep the manual in your pocket</b>
</p>

Wrenchlog is a self-hosted maintenance log for motorcycles and cars. It
replaces the spreadsheet you keep for your vehicles with something you can
use from a phone in the garage. It runs as one small container on your own
server. You need no account anywhere, and your data stays in plain files you
can read.

## Why not a spreadsheet?

| In the spreadsheet | In Wrenchlog |
|---|---|
| You work out the next due date yourself | Every task is due by km, by date or both, **whichever comes first**. The date is predicted from how much you actually ride |
| One row per job, copied for each task | **One job card** ticks off every task done that day |
| Torque values in another file, the manual in a drawer | A **notebook** of values, procedures and the manual's own pages, all searchable |
| Pinching and scrolling on a phone | Built for a **phone in the garage**: large numbers, big buttons, nothing behind a tiny icon |
| Mailing the file to the buyer | A **Wrenchlog file** they import, without the costs and notes you keep to yourself, and a **service history report** that opens in any browser |
| Receipts in a shoebox | **Photos and PDFs of receipts** kept on the service they belong to |

## A tour

All the screenshots use a made-up motorcycle, the *Kestrel*, and a made-up
family car.

### Know what's due before it's overdue

<p align="center"><img src="docs/images/tour-due.webp" width="880" alt="Three phone screens: the road ahead with overdue and due-soon tasks on a timeline, the systems view with engine, chassis, brakes and electrics, and the garage with two vehicles."></p>

- **The road ahead** puts what's overdue at the top, then every task on a
  timeline: in 5 days, in March, in 4,000 km. Tasks due around the same time
  are grouped, so one trip to the garage covers them.
- Status is always **in words**, never a coloured dot alone: "Overdue by 610
  km", "Due in 5 days".
- **A new vehicle** can start from a generic schedule for a motorcycle or a
  car: pick the tasks you want, then set their intervals from your manual.
- **Systems** shows the vehicle at a glance, and the next check on top.
- **The garage** lists every vehicle with what it needs next. Give each one a
  colour so they tell apart at a glance.
- The km a month comes from your odometer readings over the last year, so a
  winter in the garage doesn't throw the dates off.
- **Notifications** on the phone or computer you choose: once a day, when a
  task becomes due soon and again when it becomes overdue, and ahead of a
  cost you asked to be reminded of. No app store and no account: plain web
  push.

### Log a job in seconds

<p align="center"><img src="docs/images/tour-log.webp" width="880" alt="Three phone screens: the job card with three tasks ticked, the service history grouped by year, and a task showing km and time left with the parts and tools it needs."></p>

- The **job card** opens with today's date, the current odometer, and the
  overdue and due-soon tasks already ticked. Add a cost, who did it and a note, then save.
- The **history** lists services and odometer readings by year.
- Each **task** shows what's left by km and by time, and which comes first. It
  also lists the parts it needs, with part numbers and prices, and the tools,
  including the ones still on your wishlist.

### Your own workshop manual

<p align="center"><img src="docs/images/tour-notebook.webp" width="880" alt="Three phone screens: the notebook with a pinned torque value and a tyre pressure table, an oil change procedure whose steps show the torque and oil amount, and a page of a workshop manual PDF."></p>

- A notebook per vehicle, in your own sections: **values** (torques,
  capacities, clearances), **tables**, **step-by-step procedures**, notes,
  checklists, links, pictures and **manual pages**.
- **Steps show live values**: "tighten the drain plug to 32 Nm" updates when
  you change the value.
- **Garage mode** opens a procedure full screen with gloves on: one step at a
  time in large type, its values written out, the manual page a tap away, and
  the screen kept on.
- **Upload the PDF manual** once. Read it in the app with the printed page
  numbers, bookmark the pages you use, or crop part of a page into a picture.
- **One search box** looks through the notebook, tasks, the service log, parts
  and tools. Pinned blocks come first, and a task opens the blocks linked to it.
- **Packs** bring in ready-made content and tasks in one go. Make one from a
  vehicle to share with other owners of the model, or write one by hand: see
  [packs](docs/packs.md).

### Costs, tyres and battery

<p align="center"><img src="docs/images/tour-money.webp" width="880" alt="Two phone screens: the costs for the year with cost per km and the budget left, and the tyres and battery page with tyre ages and battery voltage readings."></p>

- **Costs** count insurance, tax and parking every month or year on their own,
  and add services from the log. You see the cost per km and what's left of
  your yearly maintenance budget.
- **A year in review** puts each year on one page: the distance per month, the
  money per category and per km, the work done and what the next year holds.
- **Tyres** with their age from the DOT code and the km on them, a car's four
  wheels and spare, fitted one at a time or as a set. The **battery** with its
  resting-voltage readings. An old tyre or a low battery shows on Status and in
  the garage.
- Kilometres or miles, bar or psi, Nm or lb-ft, your currency, and numbers and
  dates written your way (41.250,50 or 2026-12-19). Values are stored metric
  and shown your way.

### Hand it over when you sell

<table>
  <tr>
    <td width="50%"><img src="docs/images/tour-report.webp" alt="The service history report in a browser: vehicle details, overdue and upcoming tasks, and the list of services."></td>
    <td width="50%"><img src="docs/images/tour-manual.webp" alt="A workshop manual page with a table of tightening torques, open in the app's PDF viewer."></td>
  </tr>
  <tr>
    <td>A <b>service history report</b> for the buyer: one page that opens in any browser and prints to PDF.</td>
    <td>The <b>Wrenchlog file</b> carries everything, manuals and pictures included. The new owner imports it into their own Wrenchlog. Leave the manuals out for a smaller file.</td>
  </tr>
</table>

Vehicles you no longer have can be archived or deleted.

### Paper or Workshop

<p align="center"><img src="docs/images/tour-themes.webp" width="880" alt="The same systems screen in the light Paper theme and the dark Workshop theme."></p>

**Paper**, the light default, is warm and calm, like a printed service
booklet. **Workshop** is dark, with amber for the one thing to do next. Pick
one per device, or let the device decide. Add the app to the home screen and
it opens full screen, like an app; on Android a long press on its icon goes
straight to Update km or Log service. On a computer the tabs move to the side,
and the road ahead and the systems sit side by side.

## Run it

Wrenchlog is built for **Unraid behind a Cloudflare tunnel**, but any Docker
host will do. The [install guide](docs/install.md) covers the Unraid template,
the tunnel, updates and every setting.

On any Docker host:

```bash
mkdir -p /srv/wrenchlog && chown 99:100 /srv/wrenchlog
```

```bash
docker run -d --name wrenchlog --restart unless-stopped \
  -p 3000:3000 \
  -v /srv/wrenchlog:/data \
  -e ORIGIN=https://wrenchlog.example.com \
  -e TZ=Europe/Madrid \
  ghcr.io/orifer/wrenchlog:latest
```

```bash
docker logs wrenchlog
```

Behind a Cloudflare tunnel, also pass `-e CLIENT_ADDRESS_HEADER=cf-connecting-ip`
so the login limit can tell visitors apart.

The log shows a one-time **setup code**. Open the app, enter the code and
choose a password. You log in once per device, and the login lasts 90 days,
renewed every time you use it.

- **One container** using around 100 MB of memory, with no database.
- **Plain JSON files** in the data folder, written atomically. Your server's
  usual backup covers them, and the app keeps a daily copy of them for 14 days.
- **Releases come out automatically** on every merge, numbered by month
  (`2026.12.16`). Unraid shows them as container updates.

## Your data

Everything lives in the data folder as readable JSON, plus the PDFs and
pictures you upload. Nothing is sent anywhere, apart from notifications you
turn on. Export a vehicle at any time as a single file, leaving out what is
yours alone, or download everything at once from Settings.

This repository is public and holds no real vehicle data, manuals or
personal details. Every example, test and screenshot uses made-up data.

## Documentation

| Document | What's in it |
|---|---|
| [Install](docs/install.md) | Unraid, the Cloudflare tunnel, updates, releases and settings |
| [Notebook and manuals](docs/notebook.md) | Sections and blocks, and how manuals are used |
| [Packs](docs/packs.md) | Ready-made notebook content and tasks, and how to write one |
| [Design](docs/design.md) | Principles, themes, typography, components and screens |
| [Data model](docs/data-model.md) | Entities, fields and how files are stored |
| [Decisions](docs/decisions.md) | What was decided and why |
| [Roadmap](docs/roadmap.md) | Milestones done and coming |
| [Audit](docs/audit.md) | A review of the finished app, and what to improve |
| [Migration](docs/migration.md) | The one-off move from the original spreadsheet |

## Development

SvelteKit with Svelte 5 and TypeScript, served by Node. It needs Node.js 22.12
or later and pnpm 10.

```bash
pnpm install
```

```bash
pnpm dev
```

| Command | What it does |
|---|---|
| `pnpm dev` | Development server with hot reload |
| `pnpm lint` | Prettier and ESLint |
| `pnpm check` | Type check |
| `pnpm test:unit` | Unit tests (Vitest) |
| `pnpm test:e2e` | End-to-end tests at phone and desktop sizes (Playwright) |
| `pnpm build` | Production build into `build/`, run with `pnpm start` |

The components page at `/design` shows the base components in both themes.

## License

[MIT](LICENSE)
