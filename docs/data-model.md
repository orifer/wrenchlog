# Data model

A first draft. Field names may change during development. Every change to the
stored format bumps the schema version and comes with an automatic conversion.

## Storage layout

All data lives in the container's appdata volume (on Unraid, by default
`/mnt/user/appdata/wrenchlog/`):

```
data/
├── settings.json               # units, password hash, session secret
├── sessions.json               # active login sessions
└── vehicles/
    └── my-motorcycle/          # one folder per vehicle (example name)
        ├── vehicle.json        # everything below except binary files
        ├── assets/             # images used by procedures
        └── documents/          # uploaded manuals (PDF)
```

A vehicle folder is self-contained: zip it and you have the complete vehicle.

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
| `notes` | Free text, e.g. pending work |
| `history` | Vehicle events not tied to maintenance (first registration, import to another country, ownership changes) |
| `active` | false once sold, kept for reference |

### Odometer reading
| Field | Notes |
|---|---|
| `date`, `km` | |
| `source` | manual entry, service record, import |

The current km is the latest reading. The average km per day (over a
configurable recent period) is used to predict due dates.

### Task group
A category such as "Brakes" or "Drive chain". Has a `name` and an `order`.

### Maintenance task
| Field | Notes |
|---|---|
| `groupId` | |
| `name` | e.g. "Engine oil – renew" |
| `intervalKm` | Optional |
| `intervalMonths` | Optional. With both intervals, whichever comes first |
| `lastDone` | `{ date?, km? }`, either may be unknown. Updated by service records |
| `notes` | e.g. oil type, part numbers |
| `specIds`, `procedureIds` | Linked reference items |
| `active` | Inactive tasks are kept but don't show as due |

Calculated, not stored:
- **next due:** km and/or date,
- **status:** overdue, due soon or OK, with configurable "soon" thresholds,
- **predicted due date:** from the average km per day.

### Service record
| Field | Notes |
|---|---|
| `date`, `km` | `dateEstimated` flag when the date had to be guessed |
| `taskIds` | Tasks done. Each one's `lastDone` is updated |
| `title`, `notes` | |
| `cost`, `vendor`, `diy` | |
| `parts` | `[{ partId?, name, quantity, price }]` |
| `levels` | Optional `[{ fluid, before, after }]` on a 0–100 % scale, replacing the Max/Min drawings |

### Cost
| Field | Notes |
|---|---|
| `category` | tax, insurance, inspection, tyres, parts, other… |
| `amount`, `date` | |
| `recurrence` | none, monthly or yearly. Recurring costs count towards every year they cover |

Service records with a cost count as maintenance spending without being entered
twice.

### Part
| Field | Notes |
|---|---|
| `name`, `partNumbers`, `brand` | Alternatives allowed, e.g. "HF204 or HF204RC" |
| `price`, `links` | |
| `taskIds` | Tasks that use it |

### Tool
| Field | Notes |
|---|---|
| `name`, `price`, `links` | |
| `owned` | false = on the wishlist |

### Spec
| Field | Notes |
|---|---|
| `category`, `name` | |
| `value`, `unit` | e.g. `110` + `Nm`, or text like `10W-40` |
| `conditions` | e.g. "solo, cold tyres" |
| `notes`, `tags`, `pinned` | |
| `source` | `{ documentId, page }` |

### Procedure
| Field | Notes |
|---|---|
| `title`, `summary` | |
| `steps` | `[{ text, imageIds }]`. The text can reference specs, shown with their current value |
| `toolIds`, `partIds`, `specIds` | |
| `difficulty`, `timeMinutes`, `videoLinks` | |
| `source` | `{ documentId, pages }` |

### Document
| Field | Notes |
|---|---|
| `title`, `fileName`, `pages` | Stored in `documents/` |

## Settings
- Units (distance, pressure, torque, volume, currency) and date format.
- "Due soon" thresholds (e.g. 500 km or 30 days).
- Period used for the average km per day.
- Yearly maintenance budget and workshop hourly/job price, for comparisons.
