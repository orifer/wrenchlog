# Migrating the existing spreadsheet

Wrenchlog has **no Excel import**. The app stays generic: most people don't have
a spreadsheet like this one, and a format-specific importer would be dead
weight ([D17](decisions.md#d17-generic-app-no-source-specific-importers)).

The existing spreadsheet is migrated **once, outside the app**: a throwaway
conversion turns it into a standard Wrenchlog vehicle export file, which is
then loaded with the app's normal **Import vehicle**. The conversion and the
spreadsheet are never committed to this repository.

It happens in two passes, following the roadmap: vehicle, schedule, history and
odometer in M1; costs, parts, tools and links once M3 adds them.

The rules below describe how the conversion reads the spreadsheet.

## Sheet mapping

| Sheet | Becomes |
|---|---|
| **Maintenance**, schedule (group headings and task rows) | Task groups and maintenance tasks |
| **Maintenance**, vehicle information | Vehicle |
| **Maintenance**, notes | Vehicle notes |
| **Maintenance**, vehicle history | Service records, or vehicle history events for non-maintenance entries (registrations) |
| **Kilometers** | Odometer readings |
| **Yearly cost** | Recurring costs (tax, insurance). The "approximate maintenance" line is a budget, not a cost, so it becomes a yearly budget setting instead, to avoid counting maintenance twice |
| **Misc. Links** | Parts, tools, and procedure stubs with difficulty, time and video links |

The workshop price in **Misc. Links** becomes a setting used to compare DIY with
workshop costs.

## Linking history to tasks

- The schedule's "last service km" and "last service date" columns are the
  source for each task's `lastDone`.
- History rows are free text, so they import as service records **without
  linked tasks**. Tasks can be linked to them later in the app.

## Odometer conflicts

The km in a history row sometimes differs slightly from the Kilometers sheet for
the same day. The **Kilometers sheet wins**: imported history rows don't create
odometer readings. (Service records entered later in the app do.)

## Handling quirks in the spreadsheet

| Quirk | Handling |
|---|---|
| A task can have both a km and a time interval | Both are kept. Due at whichever comes first ([D7](decisions.md#d7-intervals-whichever-comes-first)) |
| The time interval column mixes years and months: each "next service" formula multiplies by 365 or by 30 | The import reads each row's formula to find the unit, and stores everything in months |
| `-` in an interval or "last service" cell | No value |
| `1` as "last service km" where the real value is unknown | Stored as unknown. The task is flagged as needing a date or km |
| A km value typed in the date column | Stored as km, with no date |
| Merged cells: several tasks sharing one interval and "last service" (e.g. oil, oil filter, leak check) | Each task gets the shared values |
| A history entry with `-` as its date | Usually a continuation of an earlier entry with the same km (e.g. a fluid-level note added later). Merged into that entry when the km matches. Otherwise the date is estimated from the odometer log and marked as estimated |
| Costs inside history text (e.g. "Rear tyre (120,00€ Example Shop)") | Amount moved to the cost field, the vendor name to the vendor field when clear, the original text kept. Flagged for review |
| Dates stored as text (e.g. `15/11/2019`) | Read as day/month/year |
| A cost written as text with a unit ("29 eur") and period "Monthly" | €29, recurring monthly |
| Tasks marked as not applicable (e.g. an inspection not required in the current country) | Imported as inactive |
| Fluid-level drawings in notes (`Max\|  \|  \|Min -> …`) | Kept as text. Can be converted to level fields by hand |

## Review step

Before the export file is written, a report lists:
- the counts of every entity that will be created,
- every row flagged above, with the original cell value next to the
  interpreted one,
- rows that couldn't be read at all.

The export file is then imported with the app's normal vehicle import, which
shows its own preview.
