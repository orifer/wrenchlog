# Decisions

Decisions made while planning Wrenchlog, with the reasoning behind each. New
decisions are added at the end. A changed decision is marked *superseded* and
points to the one that replaces it.

---

### D1. Build a custom app instead of using an existing one

**Decision:** Build Wrenchlog from scratch.

**Why:**
- Phone apps (Drivvo, Fuelio, Simply Auto…) need accounts, lock the data in, and
  handle custom schedules poorly. That breaks the "easy to hand over when selling"
  requirement.
- LubeLogger (self-hosted, open source) was considered. Its interface felt dated
  and hard to use.
- Google Sheets with AppSheet or Glide needs a Google account and doesn't give a
  buyer their own copy.

### D2. Self-host as a container on Unraid

**Decision:** One Docker container on the existing Unraid server, exposed through
the existing Cloudflare tunnel.

**Why:**
- Phone and PC share one copy of the data, so there's no sync logic to write or
  get wrong.
- The server and remote access already exist, so it adds almost nothing to run.
  An idle container like this uses very little memory and CPU.
- Keeping data only on the device was rejected: it needs manual exports or sync
  code, and a lost phone loses data.
- GitHub as a storage back-end (data in a private repo, written through the API)
  was considered. It's no longer needed now that the app has a server.

**Trade-off:** The app needs the tunnel to be reachable. An offline mode is on the
roadmap if that turns out to be a problem.

### D3. Store data as plain JSON files, not a database

**Decision:** Each vehicle is a folder in the appdata volume with a JSON file and
its attachments (see [data model](data-model.md)).

**Why:**
- Unraid's backup covers it without extra steps.
- Readable and fixable by hand in an emergency.
- One vehicle is a self-contained unit, which makes export and hand-over trivial.
- The data is small (hundreds of records per vehicle), so a database brings no
  real benefit.

**Rules:**
- Writes go to a temporary file first, then replace the original, so a crash
  mid-save can't corrupt it.
- Each file has a schema version. When an update changes the format, the app
  converts the file on startup.

### D4. No backups inside the app

**Decision:** The app doesn't schedule or keep backups. Unraid handles them.

**Exception:** Right before converting a file to a new schema version, the app
keeps one copy of the old file. That's a safety net for a failed upgrade, not a
backup system.

### D5. Single user, login once per device, 90-day session

**Decision:**
- One user. The password is set on first start and only stored as a hash.
- After login, a secure cookie keeps the session for **90 days**, extended every
  time the app is used, so regular use never asks for the password again.
- Repeated wrong passwords are rate-limited and lead to a temporary lockout.
- A "log out all devices" action is available, for a lost phone.

**Why:** The Cloudflare tunnel makes the URL public, so a login is required.
Logging in often would be annoying, so the session is long and renews itself.

**Note:** On iPhone, an app added to the home screen keeps its own cookies,
separate from Safari, so it probably needs its own one-time login. To be
verified during M1.

**Not planned:** Cloudflare Access in front of the app, and multiple users. The
app's own login is enough for one person.

### D6. Public GitHub repo, releases published by CI/CD

**Decision:**
- The code is in a public GitHub repository. (It's created private and will be
  switched to public once the first release is ready.)
- GitHub Actions runs checks on every push and pull request.
- Tagging a version builds the Docker image and publishes it to the GitHub
  container registry, with release notes.
- **Versions are dated (calendar versioning):** `YEAR.MONTH.N`, e.g.
  `2027.1.0` for the first release of January 2027, `2027.1.1` for the next.
  No leading zero in the month, so the number stays valid for `package.json`
  and tooling. The tag is `v2027.1.0`; the image gets `2027.1.0`, `2027.1`
  and `latest`.
- The version, its month in words and a link to the release notes on GitHub
  appear in small text at the bottom of the settings screen.
- Unraid installs from a template in this repo and updates like any other
  container.

**Rule:** No real vehicle data, manuals or personal details are ever committed.
The `.gitignore` excludes spreadsheets, PDFs and the data folder.

### D7. Intervals: whichever comes first

**Decision:** A task can have a km interval, a time interval, or both. With both,
it's due at whichever comes first. This matches how manufacturers write service
schedules.

All time intervals are stored in months.

**"Due soon"** starts when a task enters the last part of its interval: by
default the last 10%, capped at 500 km and 30 days. A fixed window doesn't work:
a 300 km chain lubrication would be "due soon" the moment it's done. (The spreadsheet mixed years and months
in one column. See [migration](migration.md).)

### D8. Scope exclusions

**Decision:**
- **No fuel tracking.**
- **No part photos.** Pictures are for the notebook (diagrams from the
  manual, see D10) and, since D23, for receipts and photos kept with a service
  record.
- **No copying schedules between vehicles.** Each vehicle's schedule is set up
  on its own (see D13).
- **No email.** See D14.
- **No Excel import.** See D17.

### D9. English interface, data kept as written

**Decision:** The interface is in English. Imported text (some of it in Spanish)
is kept exactly as written.

**Default units:** km, bar, Nm, litres and euros, chosen in settings so they can
be changed later.

### D10. A notebook for specs, procedures and manual pages

**Decision:** Each vehicle gets a notebook for answering "how do I…" and "what
value is it…" questions fast. It's generic: your own **sections**, filled with
**blocks** of a few types (value, table, steps, note, checklist, link, manual
page, image).

Everything in it can be added and edited from the app at any time, like
maintenance tasks. Content from a manual becomes the same blocks, added from
the viewer or imported as a pack (D18). See [notebook](notebook.md).

**Why:** Looking up a torque value or a tyre pressure in a long PDF on a phone is
slow. This was explicitly requested.

**Rule:** Manuals are copyrighted. They and anything taken from them are stored
only in the appdata folder, never in this repository.

### D11. Tech stack

**Requirement:** clean, fast, modern, compatible, stable and robust.

**Decision:**

| Part | Choice | Why |
|---|---|---|
| Language | **TypeScript** (strict mode), everywhere | One language for server and app. Types catch mistakes before they ship |
| Framework | **SvelteKit** (Svelte 5) with the Node adapter | One framework for both the server (API, login, files) and the web app, so one project and one container. Svelte compiles to small, fast pages with little code, which suits phones. Mature and widely used |
| Runtime | **Node.js**, current LTS release (26 as of December 2026) | The most stable and best supported server runtime. LTS releases get years of fixes |
| Data validation | **Zod** | Every file read from disk and every request is checked against a schema, so bad data is rejected instead of corrupting files |
| Styling | Plain CSS with shared design tokens (colours, spacing, type) | No heavy UI library to fight or upgrade. Light and easy to keep consistent |
| PDF viewer | **PDF.js** | Shows manual pages inside the app and opens them at a given page, the same way on every device |
| Tests | **Vitest** for logic, **Playwright** for end-to-end flows on phone and desktop screen sizes | |
| Packages | **pnpm**, with a lockfile and pinned versions | Fast and reproducible installs |
| Container | Multi-stage Docker build on a small Node base image, built for amd64 and arm64 | Small image, runs on Unraid and on ARM boards |

**Compatibility target:** current Safari on iOS, current Chrome on Android, and
current desktop browsers (Chrome, Edge, Firefox, Safari). Installable on the
home screen on iOS and Android.

**Not chosen:** a separate API server (Hono, Fastify) plus a separate frontend.
That's two projects to keep in step for no gain at this size. React-based
frameworks were also considered; they're heavier for the same result.

### D12. MIT license

**Decision:** The code is released under the MIT license.

**Why:** Simple and permissive, fine for a personal project in a public repo.
Can be changed before the repo goes public.

### D13. Every vehicle is fully independent

**Decision:** Nothing is shared between vehicles: schedule, notebook, parts,
tools, costs, budget and workshop price all belong to one vehicle. Only app-wide
settings (units, login, notifications) are global.

**Why:** Keeps each vehicle folder self-contained, which makes export and
hand-over simple, and avoids a change on one vehicle affecting another.

### D14. Notifications: in-app alerts first, push later

**Decision:**
- **First version:** in-app alerts only. The dashboard shows overdue and
  due-soon tasks, with a count badge and a banner for overdue ones.
- **Later (M4):** push notifications that arrive when the app is closed, via
  **Web push**, the browser's own notifications. ntfy stays in the backlog as
  an alternative.
- **No email, no calendar feed.** A calendar view isn't useful here: what
  matters is the overall status and what's next.

**Why Web push over ntfy:** nothing extra to install or run. ntfy needs its
app on every phone and either a public topic or another container on Unraid.
Web push only needs the app installed on the home screen, which it already
is. It's a little more work to build (keys, a service worker, stored
subscriptions), but that's the app's job, not the user's.

**What alerts say:** the next check and how far away it is, e.g. "Next check:
  chain lubrication in 3 days or 120 km", plus anything overdue.

**How push works:**
- The server checks once a day and sends one message when a task becomes due
  soon and one when it becomes overdue. It remembers what it already sent so it
  doesn't nag.
- Each device turns notifications on in Settings with a tap (iPhone only shows
  the permission prompt after a tap, and only once).
- The server's push keys are generated on first use and kept in appdata,
  never in the repo. Subscriptions are stored there too, one per device.

**Limits to know:**
- Web push only works over https, so devices subscribe at the tunnel address,
  not the local `http://` one. Once subscribed, notifications arrive wherever
  the phone is.
- On iPhone and iPad (iOS 16.4 or later) it only works in the app added to the
  home screen, not in a Safari tab. Android and desktop browsers work either way.
- The server needs outgoing internet access to the browsers' push services
  (Apple, Google, Mozilla).

**As built (M4):**
- Settings → Notifications turns them on for the device in hand, lists the
  devices that have them on, and sends a test.
- The check runs once a day from 9:00 in the container's time zone (`TZ`). Each
  vehicle with tasks that became due soon or overdue gets one message listing
  them. A task is remembered by its status and due point, so it's sent again
  only when it becomes overdue or, after it's done, due again.
- Nothing is marked as sent unless a device got it. Devices the push service
  says are gone are removed.
- Sending uses Node's own crypto (VAPID and aes128gcm), so the container needs
  no extra packages. The keys, devices and what was sent are kept in
  `push.json` in appdata, never in a vehicle file or an export.
- The service worker only shows notifications; it caches nothing.

**To verify:** delivery on an iPhone home-screen app in the EU.

### D15. Design: minimal, light by default

**Decision:**
- **Light theme "Paper"** is the default; **dark theme "Workshop"** is optional,
  chosen in settings, as is "auto" (follow the device).
- Same layout, fonts and components in both; only colours change.
- "Due soon" has its own colour (blue), separate from the accent, so an action
  never looks like a warning.
- Minimal: the right information at the right time, details one tap away, no
  decorative charts or bars.
- The main dashboard is the **road ahead**, with the **systems** board as a
  second view.

Details, tokens and the screen list: [design](design.md).

### D16. Archive or delete vehicles

**Decision:** A vehicle you no longer have can be **archived** (hidden from the
dashboard, history kept, can be restored) or **deleted** (removed for good,
after confirming). There's no special "sold" state.

**Why:** Simpler and covers more cases (sold, scrapped, stolen, lent out).
Export a vehicle before deleting it to keep a copy.

### D17. Generic app, no source-specific importers

**Decision:** The app only imports its own formats: a Wrenchlog vehicle export
and a notebook pack. There's no Excel import.

**Why:** The app should work for anyone, and few people have a spreadsheet like
the original one. That spreadsheet is migrated once, outside the app, into a
vehicle export file ([migration](migration.md)).

### D18. Manuals: kept whole, content added in generic ways

**Decision:**
- A manual is an ordinary document attached to a vehicle, shown with the app's
  own viewer and opened at any page. Printed page labels (e.g. "15.6") are
  optional and shown instead of PDF page numbers when set.
- Content from a manual becomes ordinary notebook blocks (and optionally
  tasks) that link back to their page. There are three ways to add it, usable
  at any time:
  1. by hand from the viewer ("Add to notebook": bookmark, crop or type),
  2. by importing a pack, a small file of notebook content and optional
     tasks, made by hand, by script or with any AI tool
     ([format](packs.md)),
  3. later, optionally, by drafting blocks with AI inside the app (backlog).
- Pack imports are incremental, previewed, and never overwrite your edits or
  your own intervals silently.
- The app contains nothing specific to any manual, brand or model.
- Manuals and packs never go into the repository.

**Why:** content must be addable later, by anyone, for any vehicle, without
code changes. A one-off extraction tied to one manual would be hardcoding.

Details: [notebook](notebook.md).

### D19. Units: stored metric, shown your way

**Decision:**
- Settings → Units picks km or miles, bar or psi, Nm or lb-ft, and the
  currency. The choice is app-wide, like the currency.
- Everything is stored in km (and the notebook's values as written). Distances
  are converted when shown and when entered, so switching units never changes
  the data.
- Notebook values are free text with a unit. A value written in bar, psi, Nm
  or lb-ft in the other unit also shows the conversion, e.g. "110 Nm ≈ 81
  lb-ft". Other units are left as written.

**Why:** one stored unit keeps the schedule, the history and packs simple and
exact. A mile is longer than a km, so whole miles survive the round trip
through whole km.

### D20. Numbers: either way of writing them, and ask when unsure

**Decision:**
- Number fields take both "1.250,50" and "1,250.50". With both separators, the
  last one is the decimal point; a separator repeated, or one before groups of
  three digits in a whole-number field, separates thousands.
- Whole-number fields (odometer, intervals) refuse decimals with a message
  instead of dropping them.
- An amount with one separator and exactly three digits after it ("1.250",
  "12,500") could mean either, so it is refused with a question and the two
  ways to write it. Amounts are rounded to cents.
- An odometer value far beyond the usual distance is questioned and saved only
  when confirmed, and a value that clashes with another entry links to it.

**Why:** the owner writes numbers the Spanish way, browsers and keyboards
often the English way, and a misread odometer or price quietly corrupts the
schedule and the costs. A question costs one tap; a wrong value costs a
search through the history.

### D21. A server that explains itself and holds its limits

**Decision:**
- Wrong passwords are limited per visitor and for the app as a whole, and
  every limit and refusal is logged with the address. Behind a tunnel the
  visitor's address comes from a header the app is told to trust
  (`CLIENT_ADDRESS_HEADER`), never from one it finds by chance.
- Visitors who aren't logged in can send only small requests. Once logged in
  there is no upload limit in the app: imports and exports are streamed to and
  from disk, so the limit is whatever the server in front sets (100 MB on
  Cloudflare's free plan).
- Every failed request except "not found" is logged, and errors in the browser
  are reported to the server. A value storage refuses comes back as a message
  on the form, which keeps what was typed; so does a form sent after the login
  ran out.
- The login and notification files can be rebuilt: a damaged one is moved
  aside, logged, and replaced by an empty one. Vehicle files are never
  replaced; a damaged one stops with an error.
- Every page has a content security policy and the standard security headers.

**Why:** the app runs unattended on a home server and is reached from the
internet. When something goes wrong the container log is the only place to
look, so it must say what happened; and a mistake or an outage should cost a
retry, not a lost form or a broken app.

### D22. Starter schedules are packs, and matching guesses are marked

**Decision:**
- The app comes with two generic packs, a motorcycle and a car: tasks with
  round intervals, no notebook content and no values from any manual. A
  vehicle with no tasks offers them through the usual pack preview.
- A pack task with no same-named task of yours is linked to one whose name
  says the same thing ("… – renew"), but only when exactly one fits, never
  front against rear, and the preview says it was a guess. Your interval is
  kept, as with an exact match.

**Why:** an empty vehicle was the slowest part of starting (D17 rules out
importers for particular sources). Packs already let every task be taken,
linked or left out, so a starter needs no new screen. A wrong guess costs a
duplicate or a lost interval, so it's offered only when it's clear and is
always visible.

### D23. Hand-over and safety net: what leaves, and what's kept

**Decision:**
- Receipts and photos are kept on the service record they belong to, in their
  own folder (`attachments/`), not with the notebook's pictures. They travel in
  the Wrenchlog file and are named, not shown, in the buyer's report.
- Exporting a vehicle asks what goes in, with every box ticked: costs and
  prices, tools and the wishlist, your notes, receipts and photos, manuals. An
  unticked box leaves its part out of a copy; the stored vehicle is never
  changed, and a plain export link still sends everything.
- Download everything is a zip of ordinary Wrenchlog files plus the settings,
  without the password hash, logins or push keys. Bringing it back is importing
  each file; there's no separate restore.
- The app copies its JSON files once a day and keeps 14 days of copies in the
  data folder. Pictures, manuals and receipts are left to the server's backup.
  Restoring a copy is done by hand, with the container stopped.

**Why:** the notebook's pictures are tidied away when no block shows them,
which would delete a receipt, so they can't share a list. A seller wants to
hand over the history without the insurance price or private notes, and
"everything" must stay the default so a move between installations loses
nothing. One file per vehicle means one import path to keep right, for moving,
handing over and restoring alike. The daily copy is for the mistake noticed a
few days later (a deleted service or vehicle), which a weekly appdata backup
may miss; the large files never change once stored, so copying them daily
would only fill the disk.

### D24. More from what's recorded: estimates, not new rules

**Decision:**
- A laid-up date moves the dates worked out from distance (no riding is
  expected before it) but never changes a status: what is due or overdue by
  distance or by time stays so.
- The battery type sets the voltage limits: 12.4 V low and 12.0 V flat for 12 V
  lead-acid (the default, as before), 13.2 V and 13.0 V for 12 V lithium, 6.2 V
  and 6.0 V for 6 V lead-acid. All are resting voltages and rounded on the
  cautious side of published charts.
- A cost reminder goes out once per due date, through the same notification as
  the tasks, and only for costs that have a date to come.
- The shopping list adds up only the prices that are recorded and says how
  many items have none. Tools you own aren't on it.
- A pack made from a vehicle carries what another owner of the model can use
  and nothing about this vehicle: no history, odometer, costs, prices, tyres,
  battery, last-done dates, plate, VIN or notes on the vehicle. Pictures go in
  only when ticked. Items that came from a pack keep its ids.
- The number and date format changes only how things are written: the words
  stay English, the default writes exactly what the app wrote before, and every
  number field still reads both ways of writing a number (D20). The month names
  are fixed in the app rather than taken from the browser.

**Why:** each of these is worked out from what is already recorded, so none of
them may make the app claim more than it knows. A wrong battery limit was worse
than none: a 6 V battery always read flat. A total that left out unpriced parts
without saying so would look complete. A pack is meant to be passed around
freely, so it must be safe to share without reading it first. A browser's own
month names differ ("Sep" or "Sept"), and the server and the browser must write
the same page.

Sources for the voltage limits:
[Vatrer](https://www.vatrerpower.com/en-de/blogs/news/lifepo4-voltage-chart-a-comprehensive-guide),
[Footprint Hero](https://footprinthero.com/lifepo4-battery-voltage-charts),
[Renogy](https://www.renogy.com/blogs/buyers-guide/battery-voltage-chart),
[Shop Solar Kits](https://shopsolarkits.com/blogs/learning-center/6-volt-battery-voltage-chart),
[Modern Survival Blog](https://modernsurvivalblog.com/alternative-energy/battery-state-of-charge-chart).

### D25. Bigger ideas: a desktop layout, garage mode, a year page, shortcuts

**Decision:**
- The desktop layout starts at 64rem (1024 px) wide, and its rules sit inside
  that one width check, in the styles only, so a phone is not touched and the
  server sends the right layout without knowing the screen. The tabs become a
  side navigation with Log service on top; the header and content share one
  column beside it. Status shows the road ahead and the systems side by side
  instead of switching, More has two columns, the Notebook a grid of cards, and
  a block lists the whole notebook beside it. Forms and sub-pages keep their
  narrow column: a form isn't easier to fill in when it is wider.
- Sub-page headers sit in the same column as their content (U21).
- Garage mode keeps the screen awake where the browser allows it, and says so
  when it can't; it shows one step at a time, the values it uses written out,
  and the manual page it comes from. It is only for steps blocks.
- A year in review works out the distance per month from the odometer
  readings; a month without a reading inside it is shown as spread evenly and
  marked so, and a month the readings don't reach is shown as unknown rather
  than as zero. What's coming next year is listed only for the current year.
- The home-screen shortcuts (Update km and Log service) go to the vehicle
  opened last on that device, remembered in a cookie, or to the garage when
  there is none. Only Android and desktop Chrome and Edge show them.

**Why:** the phone was the design; the desktop only needed to use its width,
not a second app. A month estimated from readings either side must not look
measured, and an unknown month must not look like a month the vehicle stood
still. A shortcut that asked which vehicle would be slower than opening the
app.

Sources for shortcut support:
[caniuse](https://caniuse.com/mdn-manifests_webapp_shortcuts),
[web.dev](https://web.dev/articles/app-shortcuts),
[Web features explorer](https://web-platform-dx.github.io/web-features-explorer/features/app-shortcuts).

### D26. One consistent interface

**Decision:**
- One look per job, written down in the design document's components list:
  a full-width filled Save, the list's "+ Add" in the page header, one section
  label, one "selected" style, one style for a detail page's title, a neutral
  notice, and corners and sizes from the tokens only. The shared styles live
  in `base.css` as plain classes (`.label`, `.caption`, `.detail-title`,
  `.notice`), so a page uses them rather than copying them.
- A selected chip, segment or filter no longer uses the accent: it is marked
  with the line colour and heavier text. Its other uses that aren't actions
  are U11, in M13 ([D27](#d27-screens-redrawn)); the current tab keeps it.
- The file button, the select and the tick boxes are drawn in the app's
  colours. The words on the file button still come from the browser.
- Update km opens as a sheet over the page you are on and goes back to it
  when saved. A modified click, or a browser without scripts, still opens
  the /km page, which stays for the home-screen shortcut.
- The job card lists the tasks that aren't due under their groups, in the
  same order as the task list.
- A dot between two parts of a line keeps to the word before it. Svelte drops
  the space at the start of an element, so that space goes before the element.
- The home-screen shortcuts now remember a vehicle only when its page is
  shown. Before, a desktop link that loaded a vehicle in advance, on hover,
  also changed the vehicle the shortcuts opened.

**Why:** the audit found the same job done in two or three ways from screen
to screen, and each was fine on its own. Together they made the app feel
assembled rather than designed. Settling on one way, and writing it down,
costs little and keeps new screens in line. Taking the accent away from
"selected" is a first step towards it meaning one thing: tap here.

### D27. Screens redrawn

**Decision:** each change below was drawn first, on the design canvas, and
agreed before it was built.
- **The accent means "act here".** It stays on buttons, links, the current
  tab and the Log service button. Notebook values, part numbers, PDF badges,
  the "Next check" banner and the limit that comes first no longer use it:
  values are bold in the text colour, the banner is a card with an accent
  edge, and the limit that comes first has a text-colour edge. It still
  draws a few things that aren't actions: chart bars and trend lines, the
  Now and Today markers on the road ahead, progress in garage mode, ticked
  boxes and the crop outline.
- **Fields have their own edge colour** (`field-line`), dark enough to find
  a field at a glance: 3.5:1 against the card in Paper and 3.3:1 in
  Workshop. Cards keep the faint line.
- **The floating button reads "Log service"** with a wrench, on a phone as
  on a desktop. "+" only ever adds to the list in view, so "+ Add block" is
  an outlined button.
- **Block types have line icons**, one style for all eight, on Add a block
  and before each block's caption.
- **Everything tappable answers a touch.** Buttons darken while pressed;
  rows and cards take a pressed colour; a desktop shows the same on hover.
  The button that sent a form shows a spinner and "Saving", at full
  strength so it stays readable. Every save ends with one short line above
  the tabs for four seconds: the action's own words when it has them
  ("Section deleted; its blocks are kept"), else the form's ("Service
  logged" after a service). The line is announced to a screen reader.
  The one exception is adding a task: it stays on its page, with a note
  to add the next one.
- **More starts with the vehicle**: a card with its facts and one Edit, then
  the places to go in labelled groups, then Archive and Delete apart from
  them. Groups are reached from the task list, where they're used.
- **Settings save on tap, with one exception.** Theme, units, currency and
  the number and date formats save as soon as one is picked; a pick made
  while the last one is still saving is sent after it. This changes D26's
  "one Save" rule for Settings only: these are single choices, seen to take
  effect at once. "Due soon" is four numbers that only make sense together,
  so it keeps its Save. The password moved to its own page.
- **History is the road behind**: the same rail as the road ahead, with
  today on top, a line per year with its services and what they cost,
  services as cards and odometer readings as small marks. Deleting a
  reading is inside the reading, out of the way of the list.
- **A block's page** keeps Edit, makes Pin a toggle, and puts Move and
  Delete under a ⋯ menu. **The viewer's header** shows where you are in the
  document and uses icon buttons, so the title has room.
- **The road ahead spaces its stops evenly** (option A of C2). When one
  empty stretch is at least half as long again as any other, it is drawn
  dotted with its length written on it, such as "2,895 km with nothing
  due". A true km scale (option B) was dropped: it leaves most of the screen
  empty when tasks are far apart.
- **A colour per vehicle, not a photo.** Six muted colours, each with a
  tint for the tile and an ink for its icon, chosen for both themes; the
  tile in the garage and on More takes it, and a dot sits beside the name.
  Optional, so the file format only gains a field (schema version 9, with
  nothing to convert).

**Why:** the audit found screens that worked but didn't read well: an accent
on half the things on a screen, fields that disappeared on the card colour,
a "+" that logged a service, and no answer to a tap or a save. Each fix is
small; together they make the app quieter and clearer. A photo per vehicle
would have meant storing, shrinking and exporting one more image for little
gain over a colour.
