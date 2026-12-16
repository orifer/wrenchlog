# Excel import

How the existing maintenance spreadsheet will be imported. The import runs
inside the app: you upload the file, check a preview, then confirm. The
spreadsheet itself is never committed to this repository.

## Sheet mapping

| Sheet | Becomes |
|---|---|
| **Maintenance**, schedule (group headings and task rows) | Task groups and maintenance tasks |
| **Maintenance**, vehicle information | Vehicle |
| **Maintenance**, notes | Vehicle notes |
| **Maintenance**, vehicle history | Service records, or vehicle history events for non-maintenance entries (registrations) |
| **Kilometers** | Odometer readings |
| **Yearly cost** | Recurring costs |
| **Misc. Links** | Parts, tools, and procedure stubs with difficulty, time and video links |

The workshop price in **Misc. Links** becomes a setting used to compare DIY with
workshop costs.

## Handling quirks in the spreadsheet

| Quirk | Handling |
|---|---|
| A task can have both a km and a time interval | Both are kept. Due at whichever comes first ([D7](decisions.md#d7-intervals-whichever-comes-first)) |
| The time interval column mixes years and months: each "next service" formula multiplies by 365 or by 30 | The import reads each row's formula to find the unit, and stores everything in months |
| `-` in an interval or "last service" cell | No value |
| `1` as "last service km" where the real value is unknown | Stored as unknown. The task is flagged as needing a date or km |
| A km value typed in the date column | Stored as km, with no date |
| Merged cells: several tasks sharing one interval and "last service" (e.g. oil, oil filter, leak check) | Each task gets the shared values |
| A history entry with `-` as its date | Date estimated from the odometer log, marked as estimated |
| Costs inside history text (e.g. "135,00€ SAS Pneumatics") | Amount moved to the cost field, the vendor name to the vendor field when clear, the original text kept. Flagged for review |
| Dates stored as text (e.g. `15/11/2019`) | Read as day/month/year |
| A cost written as text with a unit ("29 eur") and period "Monthly" | €29, recurring monthly |
| Tasks marked as not applicable (e.g. an inspection not required in the current country) | Imported as inactive |
| Fluid-level drawings in notes (`Max\|  \|  \|Min -> …`) | Kept as text. Can be converted to level fields by hand |

## Review step

Before saving, the preview lists:
- the counts of every entity that will be created,
- every row flagged above, with the original cell value next to the
  interpreted one,
- rows that couldn't be read at all.

Nothing is saved until the import is confirmed. Importing again into the same
vehicle asks whether to replace or skip existing items.

## Testing

Tests use a made-up spreadsheet with the same layout and the same quirks.
