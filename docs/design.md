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
| Body text | **Inter** | Regular and medium, 14–16 px |
| Numbers (km, Nm, bar, dates, costs) | **JetBrains Mono** | Medium and bold, so columns of numbers line up |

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

## Screens

| Screen | State |
|---|---|
| Dashboard: road ahead | Designed |
| Dashboard: systems | Designed |
| Task detail (km and time limits side by side, "comes first" highlighted) | Designed |
| Log service (job card: due tasks pre-ticked, km pre-filled) | Designed |
| Notebook (sections and blocks) | Designed |
| Add a block | Designed |
| Garage (vehicles, archived vehicles) | Designed |
| Vehicle settings | Designed |
| App settings (version and link to release notes at the bottom) | Designed |
| First start: set password, create the first vehicle | Built in M1, following the components above |
| Login | Built in M1, following the components above |
| Create / edit vehicle | Built in M1, following the components above |
| Create / edit task and groups | Built in M1, following the components above |
| Update km (small sheet) | Built in M1, following the components above |
| History (service records and odometer) | Built in M1, following the components above |
| Block editors | Built in M2, following the notebook mockups |
| Documents list, document viewer, document settings | Built in M2 without a mockup: to review |
| "Add to notebook" choices and the crop screen | Built in M2 without a mockup: to review |
| Pack import preview | Built in M2 without a mockup: to review |
| Costs: year view, add and edit a cost (in More → Money) | Designed in M3, built from the mockup |
| Parts: list, add and edit a part, "What you need" on a task (in More → Maintenance) | Designed in M3, built from the mockup |
| Tools and wishlist, tools on a task (in More → Maintenance) | Designed in M3, built from the mockup |
| Service history report | To design during M4 |

New screens follow the same components and tokens; no new colours or fonts.
