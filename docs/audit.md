# Audit of v2026.12.14

A review of the finished app after milestones M0 to M5: what is wrong, what is
awkward, and what would make it better. The proposed order of work is in the
[roadmap](roadmap.md#proposed-after-the-audit). The bugs (B1 to B21) are fixed
in milestone M6, security and robustness (S1 to S13, except S12) in M7,
ease of use (E1 to E7, with U16) in M8, and hand-over and safety (H1 to H4, with
S12) in M9, the functionality findings (F1 to F7) in M10, the bigger ideas
(D1 to D4, with U21) in M11, the interface slips (U1 to U5, U7, U9, U19
to U22, U24 and U25) in M12, and the redrawn screens (U6, U8, U10 to U15,
U17 to U19 with C2, and U23) in M13.

## How it was done

- The released build was run on an empty data folder and used as a new owner
  would: first start, a motorcycle and a car, tasks, odometer, job card,
  notebook, a manual, a pack, costs, parts, tools, tyres, battery, units,
  report, export and import. Phone (390 px) and desktop (1280 px), both themes.
- Odd input was tried on purpose: Spanish number formats, typos, double taps,
  wrong addresses.
- The server and scheduling code was read for bugs, and each suspicion was
  checked with a small test where possible.
- An automated accessibility check (WCAG 2 A and AA) ran on 17 pages in both
  themes.
- For the interface design, about two dozen screens were looked at on a
  phone, the main ones again on a desktop and in the dark theme, and held against the
  principles and tokens in [design](design.md). Type sizes, corner radii,
  control heights and accent-coloured controls were counted on every screen,
  and the contrast of each colour pair was worked out from the tokens.

All data used was made up.

Each finding says how sure it is: **seen** (reproduced in the running app),
**tested** (reproduced with a small test or a direct request, not through the
screens), **read** (found in the code, not run) or **idea** (a proposal, not a
defect). Sizes are rough: S is an hour or two, M is about a day, L is
several days.

## Against the four original goals

| Goal | Verdict |
|---|---|
| Better than the spreadsheet | Yes. Due dates, the road ahead, the job card and the notebook do things the spreadsheet could not. The gaps are in how forgiving it is of odd input ([B1](#bugs) to [B10](#bugs)) |
| No special programs or accounts | Yes. One container, one password, plain JSON files |
| Transferable when sold | Mostly. The export and import round trip carried everything, including a document and a picture. Above 95 MB the documents have to travel separately, and the app says so ([S9](#security-and-robustness)). The buyer's report is thin ([H1](#hand-over-and-safety)), and the export can't leave private things out ([H2](#hand-over-and-safety)) |
| Easy on phone and PC | Phone: yes, apart from two pages that overflow ([B12](#bugs)). PC: it works, but it is the phone layout in a narrow column ([D1](#bigger-ideas)) |

## What held up

- The accessibility check found no violations on any page, in either theme.
  It could not judge colour contrast for part of the text, so that is not
  proven.
- Export, then import as a new vehicle, brought back tasks, history, notebook,
  the manual, parts, tools, tyres, battery and costs.
- With miles, psi and lb-ft chosen, no screen or report still showed a km
  label. One field held a km value ([B2](#bugs)).
- Lower odometer values, future dates, unknown addresses and a wrong password
  all gave a clear message.
- Vehicle files are written safely, a copy is kept before a format conversion,
  and one damaged vehicle doesn't stop the others.
- Uploaded and imported files can't escape their folder or be served as a web
  page, and requests from other sites are refused.
- An export from an older version of the app still imports.
- Logged out, every page sends you to the login and back to where you were going.

## Findings

### Bugs

Most serious first.

| ID | Finding | Evidence | Proposed fix | Size |
|---|---|---|---|---|
| B1 | The Status page of a vehicle that hardly moves crashes | **Seen.** Readings of 12,000 km on 1 Sep and 12,001 km in December, plus a task with 39,900 km left: the page answers "Something went wrong" (error 500, "Not a calendar date: +013934-02" in the log). The predicted date is thousands of years away and can't be written | Stop predicting beyond a limit such as 50 years and show the distance only | S |
| B2 | With miles chosen, a new job card fills in the odometer in km | **Seen.** Header "25,774 mi", job card field "41480 mi". **Tested:** saved untouched, the record is stored as 66,756 km with no warning, so tasks go overdue and later correct readings are refused as too low | Convert the prefilled value, as the edit page already does | S |
| B3 | An amount typed the Spanish way with a thousands dot, `1.250,50`, is saved as €1.25 | **Seen.** Costs → Add cost → `1.250,50` → listed as €1.25, stored as 1.2505. `1,250.50`, `1250,5` and `1 250,50` are read correctly | When both separators appear, the last one is the decimal. Round money to cents. Refuse what is still ambiguous (`1.234`) instead of guessing | S |
| B4 | Whole-number fields turn a decimal into ten times the value | **Seen.** "Or every `1,5` months" is saved as 15 months. **Tested:** odometer `41180.5` becomes 411,805 km | A dot or comma counts as a thousands separator only before exactly three digits; otherwise refuse with a message | S |
| B5 | A double tap on Save saves twice | **Seen.** Two quick taps on the job card's Save made two identical service records. None of the forms blocks a second send | Disable the submit button while a form is being sent, in one shared place for every form | S |
| B6 | A cost dated in the future disappears | **Seen.** Insurance €400 dated 1 Feb 2027 is saved, the page returns to 2026, and there is no way to reach 2027 or the cost until that date passes | List upcoming costs, and let the year stepper reach a year that has any | S |
| B7 | A vehicle that hasn't moved shows every dated task as due "now" | **Seen.** Same odometer on 1 Sep and in December: "≈ 0 km/month", and Oil (Jun 2027) and Coolant (Jun 2030) sit together at "+0". The measured zero also overrides "roughly how far per year" | When no distance was covered, place by date, using the yearly guess for the distance | S |
| B8 | A pasted table with an empty top-left cell loses its column alignment | **Seen.** Pasting `⇥Front⇥Rear` / `Solo⇥2.5⇥2.9` shows "Front" over the row labels and "Rear" over the front pressure. **Tested:** a correct table breaks the same way when edited and saved | Keep the leading empty cell when reading and writing a table | S |
| B9 | An emptied "due soon" setting is saved as 0 | **Seen.** Clear "At most … km", Save: "Saved", value 0, which switches that limit off | Refuse an empty field, or put the default back | S |
| B10 | An odometer typo is accepted, and is hard to undo | **Seen.** 413,000 km after 41,250 km was saved; six tasks became "overdue by 371,000 km". Later correct readings are then refused as too low, with no link to the wrong entry. A replaced instrument cluster can't be recorded at all | Ask to confirm a reading far beyond what the average predicts. Link the "lower than" message to the entry it names. Later: an "odometer replaced" entry | M |
| B11 | Editing a service that came from an import can drop its workshop name | **Tested.** A record with a workshop name but no "who did it" (as the spreadsheet migration made them) loses the name when anything else is edited and saved | Show and keep the name whenever one is stored | S |
| B12 | Groups and notebook Sections overflow sideways on a phone | **Seen.** At 390 px the Rename button sticks out of its card and the page scrolls sideways (406 px wide) | Let the name field shrink, or put Rename on the row with the arrows | S |
| B13 | Dates by distance treat the last reading as today's | **Tested.** Last reading in June, 500 km left on the oil: in December the app still says "500 km left, due in February", with no warning that the reading is six months old | Show the age of the last reading and ask for a new one when it is old | S |
| B14 | The average distance can reach years back | **Tested.** With one reading in 2020 and the next in January 2026, a 365-day window still averages from 2020: 24 km a day where the last eleven months were 3 | Work out the odometer at the start of the window between the two readings around it | S |
| B15 | Cost per km can use a year of costs and a month of distance | **Tested.** €400 in February, readings only from November: "€1.33 per km over 300 km" | Hide the figure unless readings cover most of the period, or say which dates it covers | S |
| B16 | Tyre details are checked loosely | **Tested.** A DOT date in the future (`2432`) is accepted as "0 years old". Fitting "front left" doesn't take over from "Front left". Fitted dates and km in the future are accepted | Refuse dates in the future. Compare positions without regard to capitals | S |
| B17 | Small torque values convert badly | **Tested.** 0.5 Nm shows "≈ 0 lb-ft", 1.5 Nm shows "≈ 1 lb-ft" (1.1) | One decimal below 10 | S |
| B18 | Dates are written three different ways | **Seen.** "19 Dec 2026" almost everywhere, "19 dic 2026" in the list of logged-in devices (it follows the browser's language), "19/12/2026" on the document settings page | Use the one date format everywhere | S |
| B19 | Small wording slips | **Seen.** "Every 1 year", "1 service records" (delete page). **Tested:** the report lists overdue tasks under "Coming up" | "Every year", "1 service record", an "Overdue" heading | S |
| B20 | Search doesn't find a service by its tasks | **Tested.** A record without a title that covered "Engine oil" isn't found by "oil"; only titles, notes and workshop names are searched | Search the names of a record's tasks too | S |
| B21 | The developer's component page ships in the released app | **Seen.** `/design` opens in the production build (behind the login) | Leave it out of production builds | S |

### Security and robustness

The app sits behind a login on a private server, so none of these is an open
door. S1 and S2 could be used by someone who is not logged in; they are fixed
in M7, and the details stay out of this page.

| ID | Finding | Evidence | Proposed fix | Size |
|---|---|---|---|---|
| S1 | The limit on login attempts can be got around | **Seen.** Many more wrong passwords than the limit allows were checked from one address | Make the limit hold however the attempts arrive, for one address and for the app as a whole | M |
| S2 | Requests from someone not logged in aren't limited in size | **Seen.** A request far larger than needed is accepted and read in full | Refuse large requests from visitors who aren't logged in, before reading them | S |
| S3 | Some security events leave no trace | **Seen.** Nothing about them appears in the container log | Log them, with the address | S |
| S4 | Some errors never reach the log, while the page says they did | **Tested.** An upload over the size limit shows "Something went wrong … The details are in the container log" and logs nothing. Errors in the browser aren't reported at all. The likeliest cause of the bare "Something went wrong" seen before | Log every failed request except "not found". Report browser errors to the server. Check a file's size before sending it | M |
| S5 | A value the form accepts but storage refuses gives "Something went wrong" and loses the form | **Tested.** Five cases, among them a table column name over 80 characters, a value with more than ten conditions, and a printed page number over 100,000 | Turn a refused save into a message on the field, in the one place every save goes through, and line the limits up | M |
| S6 | A damaged login or notification file breaks much more than itself | **Tested.** With an unreadable `sessions.json` every page fails for anyone with a login cookie, a new login fails, and the health check stays green. With an unreadable `push.json`, Settings fails, so the password can't be changed | Both files can be rebuilt: move a bad one aside, log it and carry on with an empty one | S |
| S7 | Normal pages send no security headers | **Seen.** No `Content-Security-Policy`, frame, content-type or referrer headers on any page. Only the report and served files set them | Add a content security policy and the standard headers to every response | M |
| S8 | "Today" depends on a time zone nobody sees | **Read.** Without `TZ` the container runs on UTC: just after midnight, east of UTC, a form defaults to yesterday and refuses today as "in the future", and the 9:00 notification check runs at 9:00 UTC. [Install](install.md) says Unraid passes its own zone to every container, so this mostly concerns other Docker hosts; nothing in the app shows which zone is in use | Log the zone at start and show it in Settings. Allow a day of tolerance on "in the future" | S |
| S9 | Large manuals don't travel in the Wrenchlog file | **Read.** Export builds the whole file in memory, and a file over 95 MB can't be imported. The More page warns and offers "Export without documents", so the PDFs have to be handed over separately. Tried only with a small PDF | Write and read the file piece by piece, so the limit is the upload limit of the server in front, not the app | M |
| S10 | A failed notification check isn't tried again | **Read.** The day is marked as checked even when nothing was delivered, so an outage at 9:00 delays alerts by a day, and a device that fails alone never gets that alert | Mark the day done only after delivery; otherwise try again at the next tick | S |
| S11 | The published image is never started before release | **Read.** CI builds the image but doesn't run it; the release then publishes `latest` | Start the image in CI and wait for the health check | S |
| S12 | The app has no safety net of its own for mistakes | **Seen.** Deleting a vehicle "can't be undone, except from a backup", and [install](install.md) says the app has no backup of its own | Keep a daily copy of the JSON files (not the documents) in the data folder for 14 days, with restore steps in the install guide | M |
| S13 | Small things | **Read or tested.** Password hashing is below today's recommended strength. A form sent after the login ran out is lost. Downloaded file names show `%20`. An import without a version says it was "made by a newer version". Two pages of the docs contradict the app ([install](install.md) on the local address, [migration](migration.md) on odometer readings) | Fix each | M |

### Ease of use

| ID | Finding | Evidence | Proposed fix | Size |
|---|---|---|---|---|
| E1 | A new vehicle starts with nothing | **Seen.** "No tasks yet", and every task is typed by hand. The second vehicle (the car) starts empty again | Ship two generic starter packs with the app, motorcycle and car, offered from "No tasks yet" through the existing pack preview, so every task can be picked, changed or left out | M |
| E2 | Tyre and battery warnings are hidden | **Seen.** A ten-year-old tyre ("replace it") only shows as "3 to check" on the More page. Status and the garage say nothing | Show them on Status, under the road, and count them in the garage card | S |
| E3 | Tyres assume two wheels | **Seen.** The car's tyre form offers Front, Rear or Other, and one tyre per form | For a car: front left, front right, rear left, rear right, spare. "Fit a set" fills several positions from one form | M |
| E4 | Pack import doesn't recognise a near match | **Seen.** The pack's "Engine oil and filter" defaulted to "Add it as a new task" beside my "Engine oil and filter – renew", which made a duplicate | Preselect the closest of your tasks when the names mostly match | S |
| E5 | Search lives only in the Notebook tab | **Seen.** It also finds tasks, parts, tools and history, but nothing says so from the other tabs | A search button in the vehicle header on every tab | S |
| E6 | Some tap targets are small | **Seen.** "+ Fit a battery" is 15 px high, "Sections" and "Import a pack" 17 px, the report's checkboxes 13 px | Make them as tall as the other buttons and rows | S |
| E7 | Both tyre warnings look the same | **Seen.** "Over 5 years: check" and "Ten years or more: replace" are the same red | The due-soon colour for check, red for replace, as tasks do | S |

### Interface design

Measured against [design](design.md): its six principles, its tokens, and one
screen against another. Three kinds of entry:

- **Slip:** the screen doesn't follow the design document, or two screens do
  the same thing differently.
- **Change:** the screen follows the mockup that was agreed, and this proposes
  changing it. It needs a mockup before any building.
- **New:** a screen or behaviour that never had a design. It needs a mockup
  too.

What already works: the three fonts, the two themes, status always in words,
and text contrast: every text and background pair in the tokens passes 4.5:1
in both themes. Placeholder text is left to the browser's own colour and
wasn't measured.

#### One system

| ID | Finding | Evidence | Proposed change | Size |
|---|---|---|---|---|
| U1 | The same action looks three ways | **Seen. Slip.** Save is a full-width filled button on the job card and task form, a small outlined one in Settings (twice), a small filled one in document settings. Adding is "+ Add cost" in the header on Costs, Parts, Tools and Tyres, "Add task" under the header on Tasks, and a 15 px text link for "+ Fit a battery" (also [E6](#ease-of-use)) | One rule: a form ends in one full-width filled button; a list's add button sits in its header | S |
| U2 | Section labels come in three styles | **Seen. Slip.** Bold condensed capitals in Settings and Tasks ("APPEARANCE", "ENGINE"), small spaced capitals in the body font on More and Tools ("DETAILS", "WISHLIST"), a third, smaller one on a notebook block ("LINKED TASKS"). The design names one | The one section label component everywhere | S |
| U3 | "Selected" looks two ways | **Seen. Slip.** The switches for Road ahead and Systems, the History filter and the units show the chosen option in a neutral fill. The notebook's section chips show it in the accent colour, which principle 3 keeps for the main action | Neutral fill for the chosen chip | S |
| U4 | Sizes off the scale | **Read. Slip.** The tokens define corner radii of 8, 12 and 14 px; 5, 6, 7, 10 and 16 px are written by hand in 15 places. Three type sizes (17, 28 and 30 px) are outside the six in the tokens | Use the tokens, or add the missing step to them | S |
| U5 | Detail pages title themselves differently | **Seen. Slip.** A task's page has its name in condensed capitals at 30 px; a notebook block's and a pack's have it in the body font at 20 px | Decide one. Check the block page against its mockup first | S |
| U6 | Block types have characters for icons | **Seen. Change.** "Add a block" and "Add to notebook" use "12 Nm", ▦, "1·2·3", ¶, ☐, ↗, "PDF" and ◧, which come out at different sizes and weights. The rest of the app uses drawn line icons (vehicle, search, settings, back) | Eight line icons in the same style | M |
| U7 | A plain notice borrows the overdue colours | **Seen. Slip.** The pack preview says a manual isn't uploaded in the red box meant for overdue. There is no neutral notice style. The tyre warnings in [E7](#ease-of-use) use the same box, so decide the two together | A notice on the card colour with the normal border and a short label, with no new colour | S |
| U8 | Field and card edges are faint | **Read. Change.** Fields take their border from the line token. Worked out from the tokens, the border against a field is 1.4:1 in Paper and 1.2:1 in Workshop; the usual guidance for the edge of an input is 3:1. Text is fine | A stronger border for fields only. It is a darker step of the existing line colour, so it needs a yes, given the "no new colours" rule | S |
| U9 | Two controls are still the browser's own | **Seen. Slip.** File pickers show the browser's "Choose File" button, and the report's two options are 13 px native checkboxes (also [E6](#ease-of-use)). The pack preview has a native drop-down and native checkboxes, beside the app's own on the job card | A file button in the app's style that shows the chosen file's name; the job card's checkbox and the app's own select on the report and pack preview | S |
| U10 | Nothing responds to a touch | **Read. New.** The styles hold one hover rule, no pressed rule and no transitions. A row, card or button looks the same while pressed, and Save looks the same while sending (see [B5](#bugs)). After logging a service the app returns to Status without a word, while Groups says "Added" and Settings says "Saved" | A pressed and a hover state for everything tappable, a busy state on submit, and one short confirmation used the same way after every save | M |

#### Colour

| ID | Finding | Evidence | Proposed change | Size |
|---|---|---|---|---|
| U11 | The accent colour means too many things | **Seen. Change.** Principle 3 keeps it for the main action. It is also the colour of notebook values ("30 Nm", "3.5 L"), linked values inside steps, the chosen section chip, vehicle icons in the garage and the whole "Next check" banner on Systems. The first screen of the Notebook has at least four accent elements. In Workshop the accent is amber, so values and the banner read as warnings | Values in the text colour, bold, in the number font. "Next check" on the card colour with an accent edge. Accent left for actions, links and the current tab | M |
| U12 | Two "+" buttons on one screen | **Seen. Change.** The Notebook has "+ Add block" in its header and the floating "+", which logs a service. The floating button has no label on any tab | A wrench or "Log" on the floating button, so "+" always means "add to this list" | S |

#### Screens

| ID | Finding | Evidence | Proposed change | Size |
|---|---|---|---|---|
| U13 | More is one long menu | **Seen. Change.** Twenty rows in six groups. Five of them (Make & model, Plate · VIN, Owned since, Yearly budget, Workshop price) open the same form. Some rows show a value, some an arrow, and the make and model are cut off. Delete sits in the same card as Export | A vehicle card at the top with the details and one Edit. Below it only places to go, each with its count. Archive and Delete apart at the bottom | M |
| U14 | Settings is one page of 2,300 px with two Save buttons and a third form | **Seen. Change.** Six unrelated sections one after another, not in cards as on More | One card per section. Choices such as units save when tapped, as the theme already does | M |
| U15 | History is the plainest screen | **Seen. New.** Bare rows; a service and an odometer reading look alike; the delete cross sits on the row. The task, part and tool lists use cards | "The road behind": the Status rail continued backwards, services as cards on it, readings as small ticks, one line per year with the number of services and the total | M |
| U16 | The Notebook starts a third of the way down | **Seen. Change.** Vehicle header, title and add button, search, manuals and section chips come first; the first block begins about 330 px down an 844 px screen | Search and add in one row, manuals as the first chips. [E5](#ease-of-use) also moves search, so decide the two together | M |
| U17 | A block's page is half management | **Seen. Change.** Under a procedure sit Pin, Move up, Move down and Delete as four buttons in three styles | Pin as an icon in the header, the rest in a menu beside Edit | S |
| U18 | The viewer's header cuts the title | **Seen. New.** "Service m…" between two underlined text links, "Add to notebook" and "Settings". One of the screens built without a mockup | Icon buttons, or one menu, so the title has the room | S |
| U19 | The road ahead, in detail | **Seen. Slip, and one change.** A single task shows its date with a clock, in the body font; the same date in a bundle is bold in the number font with no clock. The rail label breaks into three lines ("in 31 / days"). On a phone three stops fill a screen, because gaps follow the distance. That last one is the change, and it pulls against the true km scale in [C2](#carried-over), so the two are one decision | One style for a due date. A wider rail label. A largest gap, with the distance skipped written on the rail | M |
| U20 | The job card lists tasks flat | **Seen. Slip.** With nothing due it shows "Tasks · 13" as one list ordered by due date. The part form shows the same tasks under their groups | Group them as the part form does | S |
| U21 | Sub-pages are misaligned on a desktop | **Seen. Slip.** On the job card the back arrow and title sit at the window's left edge and the form in the centre column. Part of [D1](#bigger-ideas), but quick on its own | Put the header in the same column as the content | S |
| U22 | Update km is a full page | **Seen. Slip.** The design calls it a small sheet | A sheet over the current tab, so the screen behind stays in view | M |
| U23 | Vehicles look alike in the garage | **Seen. Change.** Two motorcycles differ only by name | A photo or a colour per vehicle, shown in the garage and the header | M |

#### Small things

| ID | Finding | Evidence | Proposed change | Size |
|---|---|---|---|---|
| U24 | Spacing and wrapping slips | **Seen. Slip.** No space before the dot in "Car· no tasks yet" and "Chrome on Android· this device". "BY TIME" and "COMES FIRST" break over four lines on a task's page. "Last time not known" squeezes long task names in the list | Fix each; "Not placed" for the long label | S |
| U25 | The design document is behind the app | **Read. Slip.** Its screen table still has the report "to design", four screens "to review", and no tyres, battery, units or notifications | Bring it up to date once these are decided | S |

### Hand-over and safety

| ID | Finding | Evidence | Proposed fix | Size |
|---|---|---|---|---|
| H1 | The buyer's report leaves out most of what was done | **Seen.** A service with a title shows only the title ("Winter service"), not its three tasks. Work entered as "last done" before the log (oil at 36,000 km) is missing, so a vehicle with only such entries prints "No services recorded yet". No tyres, battery or odometer readings | List the tasks under each service. Add a schedule table: every task, its interval, last done. Add tyres and battery, and optionally the odometer readings | M |
| H2 | The export for a buyer can't leave private things out | **Seen.** The Wrenchlog file always carries costs such as insurance, the wishlist and every note. The only option is "without documents" | Tick boxes on export: costs, tools and wishlist, private notes | M |
| H3 | No way to save everything at once | **Seen.** Export is per vehicle; Settings has nothing | "Download everything" in Settings: one file with every vehicle and the settings | S |
| H4 | A service can't carry its receipt | **Seen.** The job card has a title, cost, who and notes, but no pictures | Attach photos or a PDF to a service record, kept in the vehicle's folder and its Wrenchlog file, and listed in the report | L |

### Functionality

| ID | Finding | Evidence | Proposed fix | Size |
|---|---|---|---|---|
| F1 | Dates by distance ignore the time a vehicle is parked | **Seen.** In December the motorcycle still shows "≈ 420 km/month" and predicts the chain "in 31 days" | A "laid up until" date on the vehicle: no distance is expected until then, and dates move accordingly | M |
| F2 | No shopping list for the next job | **Seen.** Parts and tools show on each task, one task at a time | On a bundle and on the job card: the parts and wishlist tools those tasks need, with links and a total | M |
| F3 | Dated costs never remind you | **Seen.** A yearly cost (tax, insurance) is counted but not announced | Optional "remind me" on a recurring cost, through the same notification | M |
| F4 | Voltage readings are a list only | **Seen.** The battery shows the last reading and a warning | A small trend line of the readings. The same pattern for tyre tread depth | M |
| F5 | A pack can only be made by hand | **Read.** Packs are imported; nothing in the app writes one | "Make a pack from this vehicle": schedule, notebook, parts and tools, without history or personal data, to share with other owners of the model | M |
| F6 | Battery warnings assume a 12 V lead-acid battery | **Read.** The limits are fixed at 12.4 V and 12.0 V, while the form's own example is a lithium battery; a 6 V battery always reads "flat" | A battery type on the form (12 V lead-acid, 12 V lithium, 6 V) that sets the limits | S |
| F7 | Numbers and dates are always written the English way | **Seen.** "41,250 km", "€1,250.50", "19 Dec 2026" | A number and date format setting beside the units. The words stay English | M |

### Bigger ideas

| ID | Idea | Why | Size |
|---|---|---|---|
| D1 | A real desktop layout | **Seen.** On a 1280 px screen everything sits in a 600 px column with the phone's tab bar stretched across the bottom. A side navigation, the road and the systems side by side, and the notebook as list plus block would use the room | L |
| D2 | Garage mode for procedures | **Idea.** Open a Steps block full screen while working: one step at a time in large type, big next and back buttons, linked values and manual pages one tap away, and the screen kept awake | M |
| D3 | A year in review | **Idea.** One page per year: distance per month, money per category and per km, services done, what is coming next year | M |
| D4 | Home-screen shortcuts | **Idea.** Long-press the app icon for "Update km" and "Log service" on the last vehicle used | S |

### Carried over

| ID | Item | Notes |
|---|---|---|
| C1 | Notifications on a real phone | Never confirmed end to end: no real browser has subscribed and received one. Needs your phone, on the https address |
| C2 | A true km scale on the road ahead | Noted as not built in M1. Tasks are spaced by distance, without tick marks |

The backlog items (AI drafts, search inside documents, offline mode, ntfy) stay
as they are.

## Not proposed

Decided against earlier, so left out: fuel tracking, a calendar, email, more
than one user, Cloudflare Access, the DIY versus workshop comparison, copying a
schedule between vehicles and progress bars.
