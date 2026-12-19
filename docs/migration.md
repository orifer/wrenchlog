# Migrating the existing spreadsheet

Wrenchlog has **no Excel import**. The app stays generic: most people don't have
a spreadsheet like this one, and a format-specific importer would be dead
weight ([D17](decisions.md#d17-generic-app-no-source-specific-importers)).

The existing spreadsheet is migrated **once, outside the app**: a throwaway
conversion turns it into a standard Wrenchlog vehicle export file, which is
then loaded with the app's normal **Import vehicle**. The conversion and the
spreadsheet are never committed to this repository.

It happens in two passes, following the roadmap: vehicle, schedule, history and
odometer in M1; parts, tools and links once M3 adds them (see
[Second pass](#second-pass)).

The rules below describe how the conversion reads the spreadsheet.

## Sheet mapping

| Sheet | Becomes |
|---|---|
| **Maintenance**, schedule (group headings and task rows) | Task groups and maintenance tasks |
| **Maintenance**, vehicle information | Vehicle |
| **Maintenance**, notes | Vehicle notes |
| **Maintenance**, vehicle history | Service records, or vehicle history events for non-maintenance entries (registrations) |
| **Kilometers** | Odometer readings |
| **Yearly cost** | Recurring costs (tax, insurance), entered by hand in the second pass. The "approximate maintenance" line is a budget, not a cost, so it becomes the vehicle's yearly budget instead, to avoid counting maintenance twice |
| **Misc. Links** | Parts and tools with prices and shop links, linked to their tasks. Video links, time and difficulty go into the task notes |

The workshop price in **Misc. Links** goes into the vehicle's "Typical workshop
price", kept for reference.

## Linking history to tasks

- The schedule's "last service km" and "last service date" columns are the
  source for each task's `lastDone`.
- History rows are free text, so they import as service records **without
  linked tasks**. Tasks can be linked to them later in the app.

## Odometer conflicts

The km in a history row sometimes differs slightly from the Kilometers sheet for
the same day. Both are kept: the Kilometers sheet becomes odometer readings and
the history rows become service records, and the app counts the km of every
service record as an odometer value too. The current km is the highest known
value, so a slightly higher history row wins over the sheet for that day.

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

## Second pass

By the second pass the vehicle is already in the app and has been used, so a
second vehicle import would make a copy. Instead:

- **Parts, tools and links** go into a private pack (format version 2) made by
  the throwaway conversion and imported with **Notebook → Import a pack**. Its
  tasks carry the spreadsheet's task names, so the preview links them to the
  vehicle's own tasks, and each part and tool is linked to the tasks that use
  it. Tools marked as not needed are left out. Tools you already added by hand
  (same name) aren't added twice. The pack, like the spreadsheet, is never
  committed.
- **Costs and the workshop price** are a handful of personal values, so they're
  entered by hand: insurance and tax as recurring costs in More → Costs, the
  workshop price in the vehicle's details.
