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
- **Answer "how do I…" fast.** A per-vehicle reference with quick specs (torque
  values, tyre pressures, fluids, capacities) and step-by-step procedures taken
  from the workshop manual. All of it is searchable from anywhere in the app.
- **Track costs, parts and tools.** Recurring costs (tax, insurance), one-off
  costs, part numbers and links, and a tool wishlist.
- **Hand it over when you sell.** Export a vehicle as one portable file plus a
  self-contained service history report the buyer can open in any browser.

## How it runs

- One Docker container on a home server (built for Unraid), reached from
  anywhere through a Cloudflare tunnel.
- Installable on the phone's home screen, and usable from a PC browser.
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
| [Data model](docs/data-model.md) | Entities, fields and how files are stored |
| [Reference section](docs/reference-section.md) | Design of the specs, procedures and manual feature |
| [Excel import](docs/excel-import.md) | How the existing spreadsheet will be imported |

## Privacy

This repository is meant to be public. It contains no vehicle data, manuals or
personal details. Real data only ever lives in the server's appdata folder, and
tests use made-up data.

## License

[MIT](LICENSE)
