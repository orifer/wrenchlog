# Wrenchlog

Self-hosted maintenance tracker for motorcycles and cars, built to replace a
maintenance spreadsheet with something faster to use from a phone in the garage.

> **Status: planning.** No application code yet. This repository currently holds
> the project's decisions and roadmap. See [`docs/`](docs/).

## What it will do

- **Know what's due.** Every maintenance task has a km interval, a time interval,
  or both. Whichever comes first decides when it's due. The dashboard sorts tasks
  into *overdue*, *due soon* and *OK*, and predicts the due date from how much you
  actually ride.
- **Log work quickly.** One entry records the date, odometer and every task done
  at once, and updates each task's "last done".
- **Answer "how do I…" fast.** A per-vehicle notebook of your own sections and
  blocks: values (torque, pressures, clearances), tables, step-by-step
  procedures, notes, links and manual pages. Content can be typed in or
  added from the workshop manual's pages, and it's all searchable.
- **Track costs, parts and tools.** Recurring costs (tax, insurance), one-off
  costs, part numbers and links, and a tool wishlist.
- **Hand it over when you sell.** Export a vehicle as one portable file plus a
  self-contained service history report the buyer can open in any browser.
  Vehicles you no longer have can be archived or deleted.

## How it runs

- One Docker container on a home server (built for Unraid), reached from
  anywhere through a Cloudflare tunnel.
- Installable on the phone's home screen, and usable from a PC browser.
- Light theme by default, dark theme optional.
- Single user. You log in once per device and the session lasts 90 days,
  renewed every time you use it.
- Data is stored as plain JSON files in the container's appdata folder. No
  database, and the server's own backup covers it.
- New versions are published automatically to the GitHub container registry
  when a release is tagged.

## Documentation

| Document | Contents |
|---|---|
| [Decisions](docs/decisions.md) | What was decided and why |
| [Roadmap](docs/roadmap.md) | Milestones and the feature backlog |
| [Design](docs/design.md) | Visual direction, themes, typography and screens |
| [Data model](docs/data-model.md) | Entities, fields and how files are stored |
| [Notebook and manuals](docs/notebook.md) | Sections and blocks, and how manuals are used |
| [Migration](docs/migration.md) | One-off migration of the original spreadsheet |
| [Install](docs/install.md) | Installing on Unraid, updates and releases |

## Development

Needs Node.js 22.12 or later and pnpm 10.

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
| `pnpm test:e2e` | End-to-end tests on phone and desktop sizes (Playwright) |
| `pnpm build` | Production build into `build/`, run with `pnpm start` |

The components page at `/design` shows the base components in both themes.

## Privacy

This repository is meant to be public. It contains no vehicle data, manuals or
personal details. Real data only ever lives in the server's appdata folder, and
tests use made-up data.

## License

[MIT](LICENSE)
