# Design

The visual direction and interface rules, locked after exploring several
directions. The mockups live in a private design canvas; this document is the
reference for building.

## Principles

1. **The right information at the right time.** A screen shows what you need
   now and nothing else. Details are one tap away, never on the first screen.
2. **Minimal, not bare.** No decorative charts, progress bars or numbers that
   don't help a decision. A bar or chart has to answer a question.
3. **One primary action per screen.** Usually "Log service". It uses the
   accent colour; little else does.
4. **Status in words, not only colour.** "Overdue by 834 km", never a red dot
   alone.
5. **Works with dirty hands.** Touch targets at least 44 px, large numbers,
   nothing important hidden behind a small icon.
6. **Generic.** Nothing in the interface assumes a particular vehicle,
   manufacturer or spreadsheet. Empty states explain how to start.

## Themes

**Light is the default.** Dark, or "auto" (follow the device), can be chosen in
settings. Both themes share the same layout, fonts and components; only colours
change.

### Paper (light, default)
Warm and calm, like a printed service booklet.

| Token | Value | Use |
|---|---|---|
| `bg` | `#F3EFE6` | Page background |
| `surface` | `#FFFDF8` | Cards, sheets |
| `line` | `#DDD5C5` | Borders, dividers |
| `text` | `#1C1A17` | Main text |
| `muted` | `#625B50` | Secondary text |
| `nav` | `#ECE6DA` | Bottom tab bar |
| `accent` | `#C2410C` | Primary action, current tab. Text on it: `#FFFFFF` |
| `accent-text` | `#B03A0A` | Accent used as text (links, current tab label) |
| `overdue` | ink `#8E1F12` on `#F8E1DC`, border `#E6B3A9`, chip `#F1CFC8` | Overdue |
| `soon` | ink `#165A92` on `#E3EEF8`, border `#1F6FB2` | Due soon |
| `ok` | `muted` | OK. Deliberately quiet |

### Workshop (dark)
High contrast for the garage.

| Token | Value | Use |
|---|---|---|
| `bg` | `#121212` | Page background |
| `surface` | `#1E1E1E` | Cards, sheets |
| `line` | `#2E2E2E` | Borders, dividers |
| `text` | `#F2F2F2` | Main text |
| `muted` | `#A3A3A3` | Secondary text |
| `nav` | `#161616` | Bottom tab bar |
| `accent` | `#F5A524` | Primary action, current tab. Text on it: `#121212`. Also used as text |
| `overdue` | ink `#FFB4A8` on `#2A1614`, border `#5C2620`, chip `#3A1D1A`, marker `#FF6B5B` | Overdue |
| `soon` | ink `#9ED8F2` on `#10242E`, marker `#4FB6E8` | Due soon |
| `ok` | `muted` | OK |

"Due soon" never uses the accent colour, so an action never looks like a
warning. Every text and background pair meets WCAG AA contrast (4.5:1); the
lowest, accent text on the Paper tab bar, is 4.9:1.

The values live in `src/lib/styles/tokens.css`.

## Typography

One set for both themes, served with the app (no requests to font services):

| Role | Font | Style |
|---|---|---|
| Screen titles, section labels | **Barlow Condensed** | Bold, uppercase. Section labels small |
| Detail titles (a task, a block, a pack) | **Barlow Condensed** | Bold, uppercase, 32 px; a long name wraps |
| Card captions ("By km", "Value", "Tools") | **Inter** | Semibold, uppercase, 12 px, spaced out |
| Body text | **Inter** | Regular and medium, 14–16 px |
| Numbers (km, Nm, bar, dates, costs) | **JetBrains Mono** | Medium and bold, so columns of numbers line up |

Sizes come from the type scale only: 12, 14, 16, 20, 24 and 32 px
(`--text-xs` to `--text-2xl`).

## Navigation

- **Garage** is the starting screen with more than one vehicle; with one, the
  app opens straight on its dashboard. "Add vehicle" offers **Start empty** or
  **Import a Wrenchlog file**. The vehicle name at the top of every
  vehicle screen leads back to the garage.
- **Bottom tabs** inside a vehicle: Status, History, Notebook, More. "Log
  service" is a large button, always within reach. The task list is under
  More → Schedule & tasks, as in the vehicle settings design.
- **Status** has two views, switched at the top:
  - **Road ahead** (default): overdue tasks in a "Behind you" strip, then
    upcoming tasks placed on a km scale from today's odometer, with
    approximate dates. Time-based tasks are placed using the average km per
    day. Tasks close together are bundled.
  - A new vehicle has no odometer history yet, so its km per day comes from a
    rough "km per year" entered when creating it, until enough readings
    exist.
  - **Systems**: one tile per task group, coloured by its worst task.
- **On a desktop** (64rem wide and more) the bottom tabs become a side
  navigation with "Log service" on top, and the header and content share one
  wider column beside it. Status shows the road ahead and the systems side by
  side, More has two columns, the Notebook a grid of cards, and a block lists
  the whole notebook beside it. Forms and sub-pages keep the narrow column,
  their header in line with their content. The desktop rules sit inside the
  one width check, in the styles only, so a phone looks the same.

## Components

The rules that keep one screen looking like the next. The shared styles are in
`src/lib/styles/base.css`, and the `/design` page shows them in both themes
(in a development build only).

- **Saving.** A form ends with one full-width, filled Save. A second way to
  save, such as "Save and add another", is outlined and sits below it.
  Deleting and leaving are quiet buttons.
- **Adding.** A list's "+ Add …" is the action in its page header. Adding
  inside a section is a small outlined button beside the section label. An add
  that belongs to one thing, such as "+ Add a part" for a task, stays a link
  where it is needed.
- **Section labels** have one style everywhere: Barlow Condensed, 16 px, bold,
  uppercase, muted (`.label`). Small captions inside a card use `.caption`.
- **Selected** chips, segments and filters have one look: a `line`
  background, a darker border and semibold text, never the accent. The
  accent still marks the current tab and the limit that comes first; making
  it mean only "tap here" is U11, in M13.
- **Corners.** 6 px for tags, chips and tick boxes; 8 px for fields, switches
  and small buttons; 12 px for buttons and cards; 14 px for sheets and the
  floating Log service button.
- **Notices** that only inform are neutral: the card background, a `line`
  border and a short bold label (`.notice`). Red and blue are only for
  overdue and due soon.
- **Form controls.** The file button, the select and the tick boxes are drawn
  by the app, in its colours, instead of each browser's own.
- **Sheets.** A quick entry opens as a sheet over the page you are on: Update
  km rises from the bottom on a phone and sits in the middle on a desktop. The
  same form keeps its own page for links and for a browser without scripts.
- **Dates and distances** in the road ahead are muted; a date has a small
  clock in front of it, so it can't be read as a distance.
- **Separators.** Parts of a line are joined with " · ". The dot keeps to the
  word before it, so a line can break after a dot but never starts with one:
  `&nbsp;·` in markup, `'\u00a0· '` in code.
- **Short words in tight places.** A list says "Not placed" where the task's
  page has room for "Last time not known".

## Screens

Screens marked "designed" were drawn as mockups first; the others were built
from the rules above. The audit after M5 ([audit](audit.md)) reviewed every
screen against them. M12 fixed the slips it found; the screens that need a
new drawing are in M13.

| Screen | State |
|---|---|
| Garage (vehicles, archived vehicles) | Designed |
| Status: road ahead and systems (side by side on a desktop) | Designed; desktop in M11 |
| Task detail (km and time limits side by side, "comes first" highlighted) | Designed |
| Log service (job card: due tasks pre-ticked and under their groups, km pre-filled, receipts) | Designed; receipts in M9 |
| Notebook (sections and blocks) | Designed |
| Add a block, block editors | Designed in M2 |
| Garage mode (a steps block one step at a time) | Built in M11 |
| Vehicle settings (More) | Designed |
| App settings (theme, units, number and date format, notifications, devices, download everything) | Designed; grown in M4 to M10 |
| First start, login | Built in M1 |
| Create and edit a vehicle; create and edit tasks and groups | Built in M1 |
| Update km | A sheet over the page since M12; also its own page |
| History (services and odometer readings) | Built in M1 |
| Documents: list, viewer, settings; "Add to notebook" and the crop screen | Built in M2 without a mockup; reviewed in the audit |
| Pack import preview; making a pack from a vehicle | Built in M2 and M10 without a mockup; reviewed in the audit |
| Costs: year view, add and edit a cost (More → Money) | Designed in M3 |
| Parts, "What you need" on a task, the shopping list (More → Maintenance) | Designed in M3; shopping list in M10 |
| Tools and wishlist (More → Maintenance) | Designed in M3 |
| Tyres and battery: sets, readings, trend lines, fitting a set | Built in M5 without a mockup; trend lines in M10 |
| Service history report: options, and the page it makes | Built in M4 as one page that prints and works offline |
| Hand-over: export with or without private things | Built in M4 and M9 |
| A year in review | Built in M11 |
| Desktop layout: side navigation, wider columns | Built in M11 |

New screens follow the same components and tokens; no new colours or fonts.
