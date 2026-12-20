# Packs

A pack adds ready-made notebook content and maintenance tasks to a vehicle:
torque values, capacities, procedures, tables, manual pages, pictures. Anyone
can make one: from a vehicle in Wrenchlog, by hand, with a script, or with an
AI assistant reading a manual's pages. It's imported from **Notebook → Import a pack**, through a
preview where you choose what to take.

The example in [examples/example.wrenchlog-pack.json](examples/example.wrenchlog-pack.json)
is made up, like every example in this repository. Real packs are made from
copyrighted manuals and are never committed here.

## The file

A JSON file, usually named `<something>.wrenchlog-pack.json`:

```json
{
  "format": "wrenchlog-pack",
  "formatVersion": 2,
  "pack": { "id": "example-roadster-basics", "name": "Example Roadster 900: basics", "version": "1", "description": "…" },
  "documents": [{ "id": "manual", "title": "Service manual", "fingerprint": "<sha256 of the PDF>", "pageLabels": [] }],
  "groups": [{ "id": "engine", "name": "Engine" }],
  "tasks": [{ "id": "engine-oil", "groupId": "engine", "name": "Engine oil and filter", "intervalKm": 10000, "intervalMonths": 12 }],
  "sections": [{ "id": "engine", "name": "Engine" }],
  "blocks": [{ "id": "drain-plug-torque", "sectionId": "engine", "type": "value", "title": "Sump drain plug", "unit": "Nm", "values": [{ "value": "30" }], "taskIds": ["engine-oil"], "source": { "documentId": "manual", "page": 12 } }],
  "parts": [{ "id": "oil-filter", "name": "Oil filter", "partNumbers": ["EX-1234"], "quantity": "1", "price": 11.5, "links": ["https://shop.example/oil-filter"], "taskIds": ["engine-oil"] }],
  "tools": [{ "id": "filter-wrench", "name": "Oil filter wrench", "owned": false, "price": 10, "taskIds": ["engine-oil"] }],
  "images": [{ "id": "wheel-diagram-picture", "data": "<base64 JPEG, PNG or WebP>" }]
}
```

- **`pack.id`** names the pack for good. A newer version of the same pack
  keeps its id, so importing it updates what came from the older one.
- **Every item has an `id`** (letters, digits, `-` and `_`), unique within
  its list and kept from one version of the pack to the next. Items refer to
  each other by these ids: a block's `sectionId`, `taskIds`, `source` and
  `documentId`, a task's `groupId`, an image block's `imageId`.
- **Blocks** use the same fields as the notebook (see
  [data model](data-model.md#notebook-block)): value, table, steps, note,
  checklist, link, manualPage and image. Steps can refer to a value block
  with `{{value:<block id>}}`. `sectionId` is optional.
- **Pages** are PDF page numbers (the first page of the file is 1), not the
  printed numbers. `pageLabels` on the document tell the app the printed
  numbers, in the same ranges as the document's settings.
- **Documents** carry no PDF: they're matched by `fingerprint`, the SHA-256
  of the PDF file (`sha256sum manual.pdf`). If the vehicle has that PDF, page
  links open it. If not, manual page blocks are left out and other blocks
  have no source; upload the PDF and import the pack again to add them.
- **Tasks** take `name`, `intervalKm`, `intervalMonths` and `notes`. When a
  task was done last stays the vehicle's business: packs never change history.
- **Parts and tools** (format version 2) use the same fields as in the app
  (see [data model](data-model.md#part)), with `taskIds` pointing at the pack's
  tasks. A part or tool whose name the vehicle already has isn't added again:
  only the pack's task links are added to yours. Prices are in the vehicle's
  currency.
- Not in packs: costs (insurance, tax), which belong to the owner, and when
  tasks were last done.

## What importing does

The preview lists what's new, what changed in the pack since it was last
imported, and what you've changed yourself:

| The item… | Default |
|---|---|
| isn't in the vehicle yet | Added (untick to leave it out) |
| changed in the pack, not by you | Updated |
| changed in the pack and by you | Yours is kept, unless you pick the pack's version |
| changed by you only, or not at all | Nothing to do |
| opens a PDF that isn't uploaded | Left out |

- **Your place for things stays yours.** Which section a block is in, its
  pin, the tasks you linked it to and checklist ticks aren't compared and
  aren't changed by an update.
- **Tasks are matched with yours.** A new pack task with the same name as one
  of your tasks is linked to it, keeping your interval unless you tick "Use
  the pack's interval". You can link it to another of your tasks, add it as
  a new task, or leave it out.
- **Alike names count too.** When none has the same name, a pack task is
  linked to the one task of yours whose name says the same thing apart from
  words like "renew" or "check" ("Engine oil and filter" and "Engine oil and
  filter – renew"). The preview marks it as a guess. Front and rear, or left
  and right, never match, and when two of your tasks are equally close none
  is picked.
- **Sections and task groups** are matched by name, or created.
- **Nothing is deleted.** Items missing from a newer pack stay, and a block
  you deleted is offered again as new.
- **Leaving a value block out** writes its value into the steps that refer to
  it, so they still read right.
- Printed page numbers from the pack are added to a document that has none.

The pack is kept in the vehicle's `staging/` folder while you look at the
preview, and removed when you import, cancel, or after a day.

## Making one from a vehicle

**More → Make a pack** downloads a pack of the vehicle's schedule and
notebook, for other owners of the model. It takes:

- the active tasks with their intervals and notes, and their groups; not when
  each was last done;
- every notebook section and block, without ticks, pins or dates. Steps keep
  their text and values but not their links to parts and tools;
- the parts and tools with their numbers and shop links, without prices, and
  tools as not owned;
- the manuals the manual-page blocks come from, by fingerprint and page
  labels, never the PDF. A manual-page block whose PDF is gone is left out;
- pictures only when ticked: the owner's own photos are theirs to share, crops
  of a manual are not.

Nothing else goes in: no history, odometer, costs, tyres, battery, plate, VIN
or vehicle notes. Items that came from a pack keep that pack's ids, so a pack
made from an imported pack updates the same items in other vehicles; the rest
keep their ids from this vehicle, so making the pack again later updates them
too. A pack too large to import (with pictures) is refused with a message.

## How it works

Every imported item remembers the pack and its id (`packRef`) and two hashes:
the pack item as imported, and the vehicle's copy as it was written then (the
import can adapt things, e.g. leave out a link to a PDF that isn't uploaded,
or write a left-out value into steps). Hashes leave out what belongs to the
vehicle (place, pin, task links, ticks, dates) and write references in the
pack's terms: the pack's ids, and pictures by their content. On the next
import:

- the pack item's hash is unchanged: nothing new in the pack;
- otherwise, the vehicle's copy is unchanged: not edited here, so it's
  updated;
- otherwise both changed, and you choose.

A task linked to one of yours that kept your own interval counts as edited,
so a later change in the pack asks first.

## Starter schedules

The app comes with two packs of its own, a motorcycle and a car, made of
maintenance tasks with round, generic intervals and no notebook content. A
vehicle with no tasks offers its starter on Status ("Use the starter
schedule"; a vehicle of another kind gets both). It opens in the same
preview, so each task can be taken, linked to one of yours or left out. Then
set each interval from the owner's manual. The packs are in
`src/lib/server/starters/` and keep their ids, so a later version updates
the tasks taken from them like any other pack.
