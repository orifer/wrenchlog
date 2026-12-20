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
| `line` | `#DDD5C5` | Borders of cards, dividers |
| `field-line` | `#8D8679` | The edge of a field, switch or tick box (3.5:1 on `surface`) |
| `text` | `#1C1A17` | Main text |
| `muted` | `#625B50` | Secondary text |
| `nav` | `#ECE6DA` | Bottom tab bar |
| `press` | `#ECE6DA` | A row, card or outlined button while pressed |
| `accent` | `#C2410C` | Actions, the current tab. Text on it: `#FFFFFF` |
| `accent-press` | `#A3360A` | The main button while pressed |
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
| `line` | `#2E2E2E` | Borders of cards, dividers |
| `field-line` | `#6E6E6E` | The edge of a field, switch or tick box (3.3:1 on `surface`) |
| `text` | `#F2F2F2` | Main text |
| `muted` | `#A3A3A3` | Secondary text |
| `nav` | `#161616` | Bottom tab bar |
| `press` | `#2A2A2A` | A row, card or outlined button while pressed |
| `accent` | `#F5A524` | Actions, the current tab. Text on it: `#121212`. Also used as text |
| `accent-press` | `#D98A0B` | The main button while pressed |
| `overdue` | ink `#FFB4A8` on `#2A1614`, border `#5C2620`, chip `#3A1D1A`, marker `#FF6B5B` | Overdue |
| `soon` | ink `#9ED8F2` on `#10242E`, marker `#4FB6E8` | Due soon |
| `ok` | `muted` | OK |

### Vehicle colours
A vehicle can have one of six muted colours (D27): a tint for its tile and an
ink for the icon on it and for the dot beside its name. The ink is at least
5:1 on the tint in both themes.

| Colour | Paper tint / ink | Workshop tint / ink |
|---|---|---|
| Teal | `#D3EAE6` / `#1F5E57` | `#1E3633` / `#8FD3C8` |
| Ochre | `#F3E5C2` / `#7A5A0C` | `#3A3020` / `#E2C07A` |
| Olive | `#E2E8CF` / `#4D5B1E` | `#2F3420` / `#BFCB8E` |
| Plum | `#EADBEA` / `#6A3366` | `#3A2838` / `#D9A9D4` |
| Sand | `#EDE3D3` / `#6B5636` | `#37302A` / `#D6C3A5` |
| Graphite | `#E2E0DC` / `#45413B` | `#2E2D2B` / `#C9C5BE` |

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
  service" is a large button with a wrench and its name, always within
  reach. The task list is under More → Schedule & tasks, and the task groups
  are reached from the task list.
- **More** starts with the vehicle as a card (its colour, model, facts and one
  Edit), then the places to go in labelled groups, then Archive and Delete.
- **History** is the road behind: today at the top of a rail, a line per year
  with its services and their cost, services as cards and odometer readings
  as small marks.
- **Status** has two views, switched at the top:
  - **Road ahead** (default): overdue tasks in a "Behind you" strip, then
    upcoming tasks in the order you'll reach them from today's odometer, with
    approximate dates. Time-based tasks are placed using the average km per
    day. Tasks close together are bundled. The stops are spaced evenly; an
    empty stretch much longer than the others is drawn dotted, with its
    length written on it.
  - A new vehicle has no odometer history yet, so its km per day comes from a
    rough "km per year" entered when creating it, until enough readings
    exist.
  - **Systems**: one tile per task group, coloured by its worst task.
- **The vehicle header** has the name, then the odometer and the km a month,
  with Search and Update km on the right. On a phone the odometer line runs
  the full width under the buttons, so it stays on one line; from 30rem the
  buttons sit beside both lines.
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
  background, a darker border and semibold text, never the accent.
- **The accent means "act here"**: buttons, links, the current tab and Log
  service. Besides those it draws only chart bars and trend lines, the Now
  and Today markers, garage-mode progress, ticked boxes and the crop outline. Values are bold in the text colour and the number font; a value
  that links elsewhere is underlined with dots. Something to notice, such as
  the next check or the limit that comes first, gets an edge, not a fill.
- **Fields** (text, drop-downs, switches, tick boxes) have the darker
  `field-line` edge; cards keep the faint `line`.
- **Touch and saving.** Everything tappable darkens while pressed, and on a
  desktop under the pointer. The button that sent a form shows a spinner and
  "Saving". Every save ends with one short line above the tabs for four
  seconds, such as "Service logged" (forms ask for it with `data-saved`).
  Adding a task is the exception: its page says "Added", to add the next one.
- **Settings save on tap** where the setting is a single choice (theme,
  units, currency, formats); everywhere else a form has its Save.
- **Icons** are drawn lines on a 24 px grid, 2 px strokes with round ends
  (`Icon.svelte`): one for each block type, and the wrench, pin, ⋯, bookmark
  and settings icons in headers.
- **Rare actions** (move, delete) of a page sit under a ⋯ menu in its header.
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
screen against them. M12 fixed the slips it found, and M13 redrew the screens
that needed a new drawing.

| Screen | State |
|---|---|
| Garage (vehicles, archived vehicles) | Designed; a colour per vehicle in M13 |
| Status: road ahead and systems (side by side on a desktop) | Designed; desktop in M11; the longest gap and the next check redrawn in M13 |
| Task detail (km and time limits side by side, "comes first" highlighted) | Designed |
| Log service (job card: due tasks pre-ticked and under their groups, km pre-filled, receipts) | Designed; receipts in M9 |
| Notebook (sections and blocks) | Designed |
| Add a block, block editors | Designed in M2; line icons in M13 |
| A block's page (pin, Edit, ⋯ menu) | Redrawn in M13 |
| Garage mode (a steps block one step at a time) | Built in M11 |
| More: the vehicle card and places to go | Redrawn in M13 |
| App settings: one card per section, saved on tap; the password on its own page | Redrawn in M13 |
| First start, login | Built in M1 |
| Create and edit a vehicle; create and edit tasks and groups | Built in M1 |
| Update km | A sheet over the page since M12; also its own page |
| History: the road behind | Redrawn in M13 |
| Documents: list, viewer, settings; "Add to notebook" and the crop screen | Built in M2; the viewer's header redrawn in M13 |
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
