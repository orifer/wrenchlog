# Data model

A first draft. Field names may change during development. Every change to the
stored format bumps the schema version and comes with an automatic conversion.

## Storage layout

All data lives in the container's appdata volume (on Unraid, by default
`/mnt/user/appdata/wrenchlog/`):

```
data/
├── settings.json               # password hash, "due soon" thresholds, units, currency, number and date format
├── sessions.json               # logged-in devices (only a hash of each token)
├── push.json                   # push keys, devices with notifications on, what was sent
├── backups/
│   └── 2027-03-14/             # a daily copy of settings.json and each vehicle.json (14 days)
└── vehicles/
    └── my-motorcycle/          # one folder per vehicle (example name)
        ├── vehicle.json        # everything below except binary files
        ├── assets/             # notebook images, one file per id
        ├── attachments/        # receipts and photos on service records, one file per id
        └── documents/          # uploaded manuals (PDF)
```

A vehicle folder is self-contained: zip it and you have the complete vehicle.

Each JSON file has a `schemaVersion`. Files are written safely (a temporary
file, then a rename), so a crash or power cut leaves either the old or the new
version, never half a file. When the app reads a file with an older version, it
keeps a copy as `<name>.v<version>.bak` and converts it. A file from a newer
version of the app is refused rather than overwritten.

Once a day (a minute after start, then checked every hour) the app copies
`settings.json` and every `vehicle.json` to `backups/<date>/`, laid out as in
the data folder, and removes copies older than 14 days. Only folders named like
a date are removed. Pictures, manuals and receipts aren't copied (they don't
change once stored), nor are logins and push keys. A copy is written as
`<date>.partial` and renamed when complete. Restoring is by hand: see
[install](install.md#undoing-a-mistake).

## Entities

Every entity has a stable `id` and `createdAt` / `updatedAt` timestamps.

### Vehicle
| Field | Notes |
|---|---|
| `type` | motorcycle, car, other |
| `name` | Display name, e.g. "My motorcycle" |
| `make`, `model`, `year` | |
| `manufactureDate`, `ownedSince` | |
| `licensePlate`, `vin` | |
| `range` | Typical range on a full tank, for reference |
| `expectedKmPerYear` | Rough estimate entered when creating the vehicle. Used for predictions until there are enough odometer readings |
| `laidUpUntil` | Optional (schema version 8). Off the road until this day: no distance is expected before it, so a task due by distance is predicted that much later and a time limit that comes up during the lay-up sits where the odometer stands. Statuses don't change. The header shows it in place of the distance per month. Ignored once the day has passed |
| `colour` | Optional (schema version 9): teal, ochre, olive, plum, sand or graphite. Tints its icon in the garage and on More, and a dot in its header, so vehicles of one type tell apart at a glance |
| `notes` | Free text, e.g. pending work |
| `maintenanceBudget` | Expected yearly maintenance spending, for comparisons |
| `workshopPrice` | What a workshop charges for the usual service. Kept for your reference |
| `history` | Vehicle events not tied to maintenance (first registration, import to another country, ownership changes) |
| `status` | active or archived. Archived vehicles are hidden from the dashboard and can be restored. Deleting removes the folder |

### Odometer reading
| Field | Notes |
|---|---|
| `date`, `km` | |
| `source` | manual entry, service record, import |

The current km is the latest reading. The average km per day (over a
configurable recent period) is used to predict due dates. The period starts at
the odometer value worked out for its first day, between the readings either
side, so an old reading doesn't stretch it. A reading more than 30 days old is
marked on the vehicle's header.

A new value is checked against the readings and services around its date: it
can't be lower than an earlier one or higher than a later one, and the message
links to the entry it clashes with. A jump far beyond the usual distance (more
than 2,000 km and five times the average for the days since the last reading)
is saved only once the owner confirms it.

### Task group
A category such as "Brakes" or "Drive chain". Has a `name` and an `order`.

### Maintenance task
| Field | Notes |
|---|---|
| `groupId` | |
| `name` | e.g. "Engine oil – renew" |
| `intervalKm` | Optional |
| `intervalMonths` | Optional. With both intervals, whichever comes first |
| `baseline` | `{ date?, km? }`: when it was last done before any service record exists, e.g. from the old spreadsheet. Either may be unknown |
| `notes` | e.g. oil type, part numbers |
| `active` | Inactive tasks are kept but don't show as due |

Calculated, not stored:
- **last done:** the latest of the baseline and the service records that include the task, date and km each on their own. Deleting or correcting a record fixes it automatically,
- **next due:** km and/or date,
- **status:** overdue, due soon or OK, with configurable "soon" thresholds,
- **predicted due date:** from the average km per day.

### Service record
| Field | Notes |
|---|---|
| `date`, `km` | `dateEstimated` flag when the date had to be guessed |
| `taskIds` | Tasks done. They count towards each task's "last done" |
| `title`, `notes` | |
| `cost`, `vendor`, `diy` | |
| `attachments` | Receipts, invoices and photos (schema version 7): `[{ id, name, mediaType, bytes, createdAt }]`, JPEG, PNG, WebP or PDF up to 15 MB each, at most 20. Stored as `attachments/<id>`; the type is checked from the file's content |

### Cost
Money spent outside the service log (schema version 3).

| Field | Notes |
|---|---|
| `title` | Optional, e.g. "Road tax". Shown by its category when empty |
| `category` | Free text. Insurance, Tax, Inspection, Parts, Gear and Parking are offered, plus the categories the vehicle already uses |
| `amount`, `date` | For a recurring cost, the amount each time and the first day it counts |
| `recurrence` | once, monthly or yearly. A recurring cost counts on the same day every month or year |
| `endDate` | Optional: the last day a recurring cost counts. A new price is a new cost, so past years keep their real amounts |
| `vendor`, `notes` | |
| `remindDays` | Optional (schema version 8): 1, 3, 7, 14 or 30. The daily notification check mentions the cost from that many days before each time it comes up, once for each time; never for a day gone by |

Service records with a cost count as **Maintenance** without being entered
twice, and the yearly budget is compared with that maintenance spending. Cost
per km divides a year's costs by the km ridden that year, read from the
odometer readings (between readings, the km are worked out from the days; no
guess before the first reading or after the last). It is shown only when the
readings cover at least 75% of the year so far. Costs dated later in the year,
and the coming months of recurring costs, are listed as coming up rather than
spent.

### Part
What a job needs (schema version 4).

| Field | Notes |
|---|---|
| `name` | What you'd ask for at the shop, brand included, e.g. "Engine oil 10W-40" |
| `partNumbers` | Alternatives that fit, e.g. "HF204 or HF204RC". Search finds them with or without dashes |
| `quantity` | Optional free text: "1", "4 L", "2 sets" |
| `price` | Optional, for that quantity |
| `links` | Where to buy, up to 10 web addresses |
| `notes` | |
| `taskIds` | Tasks that use it. One part can serve several tasks |

Each task shows the parts it needs and the sum of their known prices. Deleting
a task removes it from its parts; the parts stay.

### Tool
A tool you have or would like (schema version 5).

| Field | Notes |
|---|---|
| `name` | e.g. "Torque wrench 40–200 Nm" |
| `owned` | false = on the wishlist. "Got it" on the wishlist sets it to true |
| `price`, `links` | Optional. The wishlist adds up the known prices |
| `notes` | |
| `taskIds` | Tasks that use it. A task lists its tools under its parts, the ones still to buy first |

### Tyre
A tyre on the vehicle, or taken off and kept as history (schema version 6).
Shown in More → Tyres & battery.

| Field | Notes |
|---|---|
| `position` | A motorcycle's "Front" or "Rear"; a car's "Front left", "Front right", "Rear left", "Rear right" or "Spare"; or your own. "Fit a set" adds several at once, each with its own size and DOT code; it also takes off a tyre recorded for a whole axle ("Front") when both sides of it get new ones |
| `brand`, `model`, `size` | Optional |
| `dot` | The DOT date code: week and year, "2423" = week 24 of 2023. From 5 years old the tyre gets a warning to check for cracks; from 10, to replace it |
| `fittedDate`, `fittedKm` | Optional. The km on it are counted from `fittedKm` |
| `removedDate`, `removedKm` | Set when it came off. Fitting a new tyre in the same position fills them in for the old one |
| `notes` | Wear notes |
| `tread` | Tread depths measured over its life (schema version 8): `id`, `date`, `mm`, `note`, at most 1,000. The tyre's page draws them as a trend line; the card and the report show the last one. No warning comes from them |

### Battery
A battery in the vehicle, or taken out (schema version 6).

| Field | Notes |
|---|---|
| `kind` | `lead-12` (12 V lead-acid), `lithium-12` (12 V lithium) or `lead-6` (6 V lead-acid); sets the limits below. Batteries from before schema version 8 are `lead-12` |
| `model` | Optional |
| `fittedDate`, `removedDate` | Optional. Fitting a new battery marks the one in use as taken out |
| `readings` | Measured resting voltages: `id`, `date`, `volts`, `note`, drawn as a trend line with the low and flat limits. Low and flat by type: below 12.4 and 12.0 V for 12 V lead-acid, 13.2 and 13.0 V for 12 V lithium, 6.2 and 6.0 V for 6 V lead-acid |
| `notes` | |

Old tyres and low batteries are listed on Status under the road and counted
in the garage, in the due-soon colour to check them (5 years old, a low
battery) and red to act (10 years old, a flat battery). More shows how many need
a look ("2 to check").

### Notebook section
| Field | Notes |
|---|---|
| `name`, `order` | e.g. "Wheels", "My notes" |

### Notebook block
| Field | Notes |
|---|---|
| `sectionId`, `order` | |
| `type` | value, table, steps, note, checklist, link, manualPage, image |
| `title` | |
| `content` | Depends on the type, see below |
| `tags`, `pinned` | |
| `taskIds` | Tasks the block belongs to. The link is stored here only; a task finds its blocks from them |
| `source` | Optional `{ documentId, page }`, set automatically when added from the viewer |
| `packRef` | Optional `{ packId, itemId, importedHash }` when the block came from a pack: re-importing updates it by `itemId`, and `importedHash` tells whether you've edited it since |

Content by type:
- **value:** `unit` and `values: [{ conditions, value }]`. One value has no
  conditions; several cover e.g. `{ conditions: ["winter", "solo"], value: "2.4" }`.
- **table:** `columns` and `rows` (cells as text).
- **steps:** `steps: [{ text, imageIds }]`, plus `toolIds`, `partIds`,
  `difficulty`, `timeMinutes`. Step text refers to value blocks as
  `{{value:<blockId>}}`, shown with the block's current value. Deleting a value
  block writes its value into the steps that showed it.
- **note:** `text`.
- **checklist:** `items: [{ text, done }]`. Ticks are kept until untick all.
- **link:** `url`, `note`.
- **manualPage:** `documentId`, `page`.
- **image:** `imageId`, `caption`.

### Document
| Field | Notes |
|---|---|
| `title`, `fileName`, `pageCount` | Stored in `documents/` |
| `pageLabels` | Optional. Ranges like `{ fromPage: 9, toPage: 44, prefix: "1.", start: 1 }`, set by hand or by a pack. Without them, PDF page numbers are shown |
| `fingerprint` | SHA-256 of the PDF, so a pack's page links find the right document |

### Pack
A separate file of notebook sections, blocks and images, plus optional tasks
and task groups, with ids of its own; documents are referred to by the PDF's
`fingerprint`. Imported items keep `packRef` (`packId`, `itemId`,
`importedHash`) so a newer pack updates them. See [packs](packs.md).

## Wrenchlog file (export)

One vehicle, to move it to another installation or give it to a new owner:

```json
{
  "format": "wrenchlog-vehicle",
  "formatVersion": 4,
  "exportedAt": "2027-03-14T10:00:00.000Z",
  "appVersion": "2027.3.0",
  "vehicle": { "schemaVersion": 9, "vehicle": {}, "odometer": [], "groups": [], "tasks": [], "services": [], "costs": [], "parts": [], "tools": [], "tyres": [], "batteries": [], "sections": [], "blocks": [], "documents": [], "images": [] },
  "images": [{ "id": "…", "data": "<base64>" }],
  "documents": [{ "id": "…", "data": "<base64>" }],
  "attachments": [{ "id": "…", "data": "<base64>" }]
}
```

`vehicle` is the stored vehicle file, so the same conversions bring older
exports up to date. Since schema version 2 it includes the notebook's sections
and blocks, and since version 3 the costs. `images` holds the picture files that `vehicle.images` describes
(format version 2), and `documents` the PDF files that `vehicle.documents`
describes (format version 3), and `attachments` the receipts and photos the
service records list (format version 4). Older files have none of them and still
import.

More → Export vehicle opens a page of ticked boxes, to leave out what belongs to
the seller alone. The export gets a filtered copy; the stored vehicle is
unchanged. An unticked box leaves out:

- **Costs and prices:** the costs list, each service's cost, part and tool
  prices, the maintenance budget and workshop price.
- **Tools and the wishlist:** the tools list.
- **Your notes:** notes on the vehicle, services, costs, parts, tools, tyres,
  batteries and battery or odometer readings. The notebook always goes in.
- **Receipts and photos on services.**
- **Manuals and documents:** the PDFs, as `?documents=0` always did. Their
  description stays in the vehicle; the import drops it, and manual page blocks
  say the document is missing.

The page sends `picked=1` with an `include` for each ticked box; a plain
`/v/<slug>/export` (no `picked`) sends everything. Files travel as base64 (a third larger). Both ways
are streamed: the export is written piece by piece as it downloads, and the
import decodes each picture and PDF straight to disk (under
`.incoming/` in the data folder, cleared at start), checks it, and only then
creates the vehicle, so a file of any size fits in a little memory. Cloudflare's
free plan refuses uploads over 100 MB, so the export page warns when the file
with the ticked boxes is larger than that and suggests importing at the local
address or leaving the manuals out.

Importing refuses files from newer versions and files that don't match the
schema (the message says where). It also tidies references to groups, tasks or
notebook sections that aren't in the file, gives the vehicle a new id, and
derives the folder name from the vehicle's name. Pictures are checked by their
content (JPEG, PNG or WebP); a missing or unreadable picture is left out with
the blocks that show it. Importing the same file twice gives two vehicles.
PDFs are checked by their content too and their fingerprint is worked out again;
a document whose PDF is missing is left out, but its manual page blocks stay and
say the document is missing, so another one can be picked. Receipts and photos
are checked by their content (JPEG, PNG, WebP or PDF); one whose file is
missing is taken off its service record.

### Download everything

Settings → Download everything sends one zip, written as it downloads (stored,
not compressed, so no entry is held in memory; no Zip64, so up to 4 GB):

```
README.txt                         what's inside, how to import it, unreadable vehicles
settings.json                      the settings without the password hash
vehicles/<slug>.wrenchlog.json     one full Wrenchlog file per vehicle, archived ones too
```

Logins and push keys stay out. Both importers recognise a zip (it starts with
`PK`) and say to unzip it first; the garage page checks a file's first bytes
before sending it, so a file that isn't JSON gets a message instead of a failed
upload.

## Service history report

More → Service history report makes one HTML page for a buyer: the vehicle's
details, what's coming up and every service (date, distance, work done, who
did it, and optionally notes and costs), in the units chosen in Settings. A
titled service lists the tasks it covered, and the receipts and photos kept with
it are named. A schedule table gives every active task with its interval and
when it was last done; the tyres (size, DOT date and age, when fitted) and the
battery (fitted, last resting voltage) follow, and the odometer readings when
asked. The
VIN shows only its last four characters unless the full one is asked for. The
page has inline styles and nothing else (no scripts, fonts, pictures or
outside requests), so it opens in any browser and prints to PDF. The notebook,
pictures, receipts themselves and documents stay out. It is made from the vehicle file each time and
not stored.

## Year in review

More → Year in review shows one calendar year, worked out each time from the
vehicle file and not stored:

- The distance per month comes from the odometer readings and the km on
  services. A month the readings don't reach on both ends is unknown (a dash),
  never zero. A month with no reading of its own gets its share of the distance
  between readings further apart, by its number of days, and is striped.
- The money, per category and per km, is the same as on Costs for that year.
- The services of the year, and each task with how many times it was done.
- For the current year only: the tasks expected to fall due next year (by the
  same prediction as Status), how many are still due this year, and the costs
  already known for next year.

## Settings
App-wide only. Anything that differs between vehicles is stored on the vehicle.

- Push notifications, once they exist: the server's Web push keys and one subscription per device.
- Currency used to show costs (default EUR).
- Units: distance (km or miles), pressure (bar or psi), torque (Nm or lb-ft).
  Stored values stay in km, bar and Nm.
- Number and date format (`format`): numbers as 41,250.50 (default), 41.250,50
  or 41 250,50; dates as 19 Dec 2026 (default), Dec 19, 2026, 19/12/2026,
  12/19/2026 or 2026-12-19. Only how things are shown and prefilled changes: the
  words stay English, and number fields read either way of writing a number
  whatever the setting.
- "Due soon" threshold: share of the interval (default 10%), capped at 500 km and 30 days.
- Period used for the average km per day (default 365 days). The average needs
  readings at least 30 days apart and at least 1 km a month; until then the
  vehicle's expected km per year is used, and with no estimate, no date is
  predicted. Dates more than 50 years away aren't shown.

### Sessions
`sessions.json` lists logged-in devices: a SHA-256 hash of the session token
(the token itself is only in the browser's cookie), a device description from
the browser, and when it was created and last seen. A session lasts 90 days from
its last use; changing the password or "log out all devices" removes entries.

### Push notifications
`push.json` holds the server's push keys (made on first use), one subscription
per device that turned notifications on (the push service's https address, the
device's public key and auth secret, and a device description), the tasks
already notified (`"slug/taskId"` → status and due point) and the cost
reminders sent (`"slug/cost:costId"` → the day it comes up), and the day of
the last daily check. It's app-wide and never part of an export
([D14](decisions.md#d14-notifications-in-app-alerts-first-push-later)).
