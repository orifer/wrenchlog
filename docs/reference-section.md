# Reference section

Design for the per-vehicle reference: the place to check a torque value, a tyre
pressure or the steps of a job without opening a 300-page PDF on a phone.

## Use cases

- "I'm removing the rear wheel. What's the axle nut torque?"
- "What pressure do the tyres need in winter?"
- "Which oil, how much, and what's the filter part number?"
- "How do I check the valve clearances, and what are the limits?"
- "Which page of the manual covers the chain adjustment?"

## Content types

### Quick specs
Short facts: a name, a value and a unit, grouped by category. For example:

| Category | Spec | Value |
|---|---|---|
| Wheels | Rear wheel spindle nut | 110 Nm *(example value)* |
| Tyres | Pressure, front, solo | 2.4 bar *(example value)* |
| Engine | Oil grade | 10W-40 |
| Engine | Valve clearance, intake | 0.10–0.20 mm |

A spec can hold **several values, one per condition**. For example:

| Tyre pressure, front | Solo | With passenger |
|---|---|---|
| Summer | 2.3 bar | 2.5 bar |
| Winter | 2.4 bar | 2.6 bar |

*(example values)*

Each spec can also have:
- **notes** and **tags**,
- a **source** (document and page),
- a **pinned** flag to show it on the vehicle's home screen.

### Procedures
How to do a job, step by step. A procedure has:
- a title and a summary,
- the **tools** and **parts** needed,
- **steps**, each with text and optional images,
- the **specs** it uses, linked rather than copied (change a torque value once
  and every procedure using it shows the new value),
- difficulty, estimated time, video links,
- a **source** (document and page range).

### Documents
Uploaded PDFs (the owner's or workshop manual). The app opens a document at a
chosen page, so specs and procedures can link straight to the original.

## Finding things fast

- **Search from anywhere:** one search box looks through specs, procedures,
  tasks and the service log at once. Typing "axle" or "pressure" shows the
  answer straight away, often without opening anything.
- **Pinned specs** on the vehicle's home screen, for things like tyre
  pressures.
- **Linked from tasks:** a maintenance task shows its related specs and
  procedure. Opening "Tyre pressures – check" shows the pressures right there.
- **Phone-friendly layout:** large text and values easy to read with dirty hands.

## Adding content

Everything can be added later, at any time, like maintenance tasks.

1. **In the app:** add or edit specs, procedures and documents through forms.
2. **Upload the manual PDF:** stored with the vehicle, viewable in the app.
3. **Import a reference pack:** a JSON file with specs and procedures (and
   optional image files), merged into the vehicle's reference. Items keep stable
   IDs, so re-importing an updated pack updates them instead of duplicating.

### Getting content out of a manual
The manual is a PDF with steps and images, so extracting the useful parts is a
one-off job per vehicle:
- Upload the manual (or the relevant chapters) to a Claude session.
- Claude extracts the specs and procedures into a reference pack. Pages are
  cropped into images where a diagram matters.
- Review the pack, then import it from the app. Anything can be corrected later
  in the app.

The extraction happens outside this repository, so no manual content is ever
committed. It ends up only in the appdata folder.

## Storage

See [data model](data-model.md). In short:
- specs and procedures live in the vehicle's JSON file,
- images live in the vehicle's `assets/` folder,
- documents live in the vehicle's `documents/` folder.

## Settled questions

- **Several values per spec:** yes. One spec holds a value per condition, for
  example tyre pressure for solo / with passenger and summer / winter.
- **Sources:** content comes mostly from the manual, but your own additions
  (e.g. winter pressures) are just as welcome. The source is optional.
- **Per vehicle only:** nothing is shared between vehicles
  ([D13](decisions.md#d13-every-vehicle-is-fully-independent)).
- **Offline:** not in the first version. Part of the offline mode in the
  backlog.
