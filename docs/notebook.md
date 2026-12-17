# Notebook and manuals

The per-vehicle notebook: the place to check a torque value, a tyre pressure or
the steps of a job without paging through a 400-page PDF on a phone.

## Use cases

- "I'm removing the rear wheel. What's the torque on refit?"
- "What pressure do the tyres need in winter?"
- "Which oil, and what's the filter part number?"
- "How do I check the valve clearances, and what are the limits?"
- "Which page of the manual covers the chain adjustment?"

## Sections and blocks

The notebook is generic: you decide how it's organised.

- **Sections** are your own groups, e.g. Wheels, Engine, Brakes, My notes.
- **Blocks** are the content. Each block has a type:

| Block | Holds | Example |
|---|---|---|
| **Value** | A name, one or more values with a unit, optional conditions | Valve clearance: intake 0.10–0.20 mm, exhaust 0.20–0.30 mm |
| **Table** | Rows and columns | Tyre pressure by season, front and rear |
| **Steps** | A procedure: numbered steps with optional images, tools, parts, and values linked from Value blocks | Rear wheel: remove and refit |
| **Note** | Free text | "Check the sealed bearing by the sprocket at the next service" |
| **Checklist** | Items to tick | What to bring for a tyre change |
| **Link or video** | A URL with a title | A how-to video, a shop page |
| **Manual page** | A document and a page | Service manual, page 15.6 |
| **Image** | A diagram or photo | Fuse box layout |

Every block can also have tags, a **source** (document and page, optional) and
a **pinned** flag. Blocks can be linked to maintenance tasks, so a task shows
its values and how-to right where you need them.

A Steps block links values instead of copying them: fix a torque value once and
every procedure using it shows the new value.

## Finding things fast

- **One search box** looks through blocks, tasks and the service log.
- **Pinned blocks** show first, e.g. tyre pressures.
- **Linked from tasks:** opening "Tyre pressures – check" shows the pressures.

## Manuals

Workshop manuals are long scanned PDFs. They're used in two ways: kept whole in
the app so any page is one tap away, and mined once for the parts you look up
often.

### 1. The PDF stays in the app
- Upload the PDF to the vehicle. It's stored in the vehicle's `documents/`
  folder.
- The app shows pages with its own PDF viewer (PDF.js), so "open at page" works
  the same on iPhone, Android and desktop. Browser PDF viewers don't reliably
  jump to a page on phones.
- **Printed page numbers vs PDF pages:** a manual's printed numbers (e.g.
  "15.6") don't match the PDF's page index (e.g. 338). The app stores the PDF
  index and shows the printed label.
- Many manuals carry a text layer from scanning. A later version can search
  inside documents (backlog).

### 2. The useful parts become blocks
Extracting content is a one-off job per manual, done with Claude outside the
app. It produces a **pack**: a JSON file (plus cropped images) that the app
imports.

A pack can hold:
- **Maintenance schedule:** the manual's maintenance chart as tasks with km and
  time intervals. When imported into a vehicle that already has tasks, the app
  shows the differences and you choose what to keep.
- **Torque tables:** one Table block per area (wheels, final drive, brakes…),
  plus Value blocks for the ones you need most.
- **Specifications:** capacities, clearances, pressures, fluids.
- **Procedures:** only the jobs you actually do yourself (wheel removal, oil
  change, chain adjustment, brake bleeding, valve clearances…), as Steps
  blocks with page references and cropped figures. Not the whole manual.

Every extracted block keeps its source page, so a value can always be checked
against the original with one tap.

**Accuracy:** scanned text often has recognition errors, so values are read
from the page images and every pack is reviewed before import. Anything can be
corrected later in the app.

**Importing:** the app shows a preview first. Items have stable IDs, so
importing an updated pack updates them instead of duplicating.

### Copyright
Manuals and anything extracted from them are copyrighted. They're stored only
in the appdata folder and never committed to this repository. The pack format
is documented with made-up examples only.

## First test: the Speed Triple service manual

The uploaded manual (379 scanned pages, English, with a text layer) has
everything above in a form that extracts well:

| Content | Where (printed page) | What it becomes |
|---|---|---|
| Specifications | 1.10–1.22 | Value and Table blocks |
| Torque wrench settings | 1.23–1.26, by area | One Table block per area |
| Scheduled maintenance chart | 2.3 | Schedule: about 40 tasks with km and time intervals, whichever comes first |
| Procedures, e.g. front wheel removal | 15.6 onwards | Steps blocks for selected jobs |

**Check the edition first.** A workshop manual covers specific model years and
VIN ranges, stated on its cover. Torque values and intervals can change between
generations, so the edition must match the vehicle before anything is
extracted.

The schedule comparison matters too: intervals you've chosen yourself (for
example a shorter oil interval) may differ from the manual on purpose. The
import shows the differences and never overwrites them silently.

## Storage

See [data model](data-model.md). In short:
- sections and blocks live in the vehicle's JSON file,
- images live in the vehicle's `assets/` folder,
- documents live in the vehicle's `documents/` folder.
