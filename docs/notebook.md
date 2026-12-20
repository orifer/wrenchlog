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

**Garage mode**, from a Steps block's page, shows the procedure one step at a
time for working at the vehicle: the step in large type with big Back and Next
buttons, every value it uses written out in full (each condition, and the other
unit), its pictures, and the manual page the block comes from, which opens in
the viewer and comes back to the same step. The step is in the address, so a
reload or the back button keeps your place. Where the browser allows, the
screen stays on while it's open; otherwise the page says it may dim. The arrow
keys move between steps on a keyboard, and Escape closes it.

## Finding things fast

- **One search box** looks through blocks, tasks, parts, tools and the
  service log. The search button in the vehicle header opens it from any tab.
- **Pinned blocks** show first, e.g. tyre pressures.
- **Linked from tasks:** opening "Tyre pressures – check" shows the pressures.

## Manuals

A manual is just a document attached to a vehicle. The app knows nothing about
any particular manual, brand or model: everything taken from a manual ends up
as ordinary notebook blocks (and, optionally, tasks) with a link back to the
page it came from.

### The PDF stays in the app
- Upload the PDF to the vehicle. It's stored in the vehicle's `documents/`
  folder.
- The app shows pages with its own PDF viewer (PDF.js), so "open at page" works
  the same on iPhone, Android and desktop. Browser PDF viewers don't reliably
  jump to a page on phones.
- **Printed page numbers:** a manual's printed numbers (e.g. "15.6") rarely
  match the PDF's page index (e.g. 338). Page labels are optional: without
  them the app shows PDF page numbers. They can be set by hand per range
  ("PDF pages 9–44 are section 1, starting at 1.1") or come with a pack.
- Many manuals carry a text layer from scanning. A later version can search
  inside documents (backlog).

### Three ways to add content
All three produce the same blocks, can be used at any time, and can be mixed.
Nothing has to be done "once": you add what you need, when you need it.

**1. By hand, from the viewer (the main way).** While looking at a page, tap
**Add to notebook**. The usual add-block sheet opens with the source (document
and page) already filled in. From there:
- **Bookmark the page:** a Manual page block, one tap. Good enough for most
  procedures you only read.
- **Crop part of the page:** an Image block of a figure, a table or a whole
  procedure, kept as a picture. No typing, nothing to get wrong.
- **Type a value, table or steps:** for things you look up often (a torque
  value, a pressure), so they're searchable, linkable to tasks and reusable in
  steps.
- The new block can be linked to a task straight away, e.g. the oil-change
  steps to the "Engine oil and filter" task.
- After saving, the viewer comes back at the same page with a short "Added"
  note, so several things can be taken from one page in a row.
- The Notebook tab lists the vehicle's manuals first in the row of section
  chips, so they open in one tap without bookmarking anything first.

**2. Import a pack.** A pack is a small file that holds notebook content
(sections, blocks, images) and, optionally, maintenance tasks. Its items use
the notebook's own fields and refer to each other by ids of their own, so it's
easy to write by hand or with a tool. See [packs](packs.md) for the format.
- Anyone can make one: by hand, with a script, or with an AI assistant reading
  the manual's page images. The format is documented in the repository with
  made-up examples; real content never is.
- Packs are small and incremental. A pack with only the oil change is fine;
  a later pack with the torque tables adds to it.
- **Import into a vehicle** shows a preview, lets you pick what to take, and
  never overwrites silently:
  - items have stable IDs, so importing an updated pack updates them instead
    of duplicating;
  - a block you've edited since it was imported shows both versions and you
    choose;
  - imported tasks are compared with the vehicle's current tasks, and
    intervals you've set yourself are kept unless you pick the pack's.
- **Linking to the PDF:** a pack refers to its document by the PDF's
  fingerprint (a hash of the file). If that PDF is uploaded, page links open
  it; if not, you can pick the right document, or the link shows as text
  ("Service manual, p. 15.6").

**3. Draft with AI inside the app (backlog, optional).** Select pages in the
viewer and ask for draft blocks, using your own AI provider key. Drafts land in
the same preview as a pack import. Not planned yet: it needs an API key, and
the first two ways cover everything without one.

### Accuracy
Scanned text often has recognition errors. Values typed or extracted from a
manual should be read from the page image, and every pack is reviewed in the
import preview. Every block keeps its source page, so it can be checked
against the original with one tap, and anything can be corrected later.

### Copyright
Manuals and anything taken from them are copyrighted. They're stored only in
the appdata folder and never committed to this repository. The pack format is
documented with made-up examples only.

## First real use: a motorcycle service manual

The first manual used with the app is a 379-page scanned service manual. It
will be used once the notebook and viewer exist (M2), not before:

| Content | What it becomes | How |
|---|---|---|
| Procedures: wheel removal and oil change first | Steps blocks, linked to their tasks | Pack, then more by hand as needed |
| Torque wrench settings, by area | One Table block per area, Value blocks for the common ones | Pack |
| Specifications | Value and Table blocks | Pack |
| Scheduled maintenance chart | Tasks with km and time intervals, compared with the current ones | Pack |
| Everything else | Manual page bookmarks and crops | By hand, from the viewer |

Before extracting, check the manual's edition (model years, VIN range) against
the vehicle: values and intervals change between generations.

## Storage

See [data model](data-model.md). In short:
- sections and blocks live in the vehicle's JSON file,
- images live in the vehicle's `assets/` folder,
- documents live in the vehicle's `documents/` folder.
