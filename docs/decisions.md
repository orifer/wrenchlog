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

**Not chosen for now:** Cloudflare Access in front of the app. It could be added
later as an extra layer, once its session length and its behaviour with
home-screen apps have been checked.

### D6. Public GitHub repo, releases published by CI/CD

**Decision:**
- The code is in a public GitHub repository. (It's created private and will be
  switched to public once the first release is ready.)
- GitHub Actions runs checks on every push and pull request.
- Tagging a version (`v1.2.0`) builds the Docker image and publishes it to the
  GitHub container registry as `1.2.0`, `1.2` and `latest`, with release notes.
- Unraid installs from a template in this repo and updates like any other
  container.

**Rule:** No real vehicle data, manuals or personal details are ever committed.
The `.gitignore` excludes spreadsheets, PDFs and the data folder.

### D7. Intervals: whichever comes first

**Decision:** A task can have a km interval, a time interval, or both. With both,
it's due at whichever comes first. This matches how manufacturers write service
schedules.

All time intervals are stored in months. (The spreadsheet mixed years and months
in one column. See [Excel import](excel-import.md).)

### D8. Scope exclusions

**Decision:**
- **No fuel tracking.**
- **No receipt or part photos.** Images are only used in the reference section
  (diagrams from the manual), see D10.

### D9. English interface, data kept as written

**Decision:** The interface is in English. Imported text (some of it in Spanish)
is kept exactly as written.

**Default units:** km, bar, Nm, litres and euros, chosen in settings so they can
be changed later.

### D10. A reference section for specs, procedures and manual pages

**Decision:** Each vehicle gets a reference section for answering "how do I…"
and "what value is it…" questions fast. It holds:
- **quick specs** (torque values, tyre pressures, fluids, capacities…),
- **procedures** (steps with images, tools, parts and the specs they use),
- **documents** (the manual PDF, opened at the right page).

Everything in it can be added and edited from the app at any time, like
maintenance tasks. Content extracted from a manual can also be imported as a
file. See [Reference section](reference-section.md).

**Why:** Looking up a torque value or a tyre pressure in a long PDF on a phone is
slow. This was explicitly requested.

**Rule:** Manuals are copyrighted. They and anything taken from them are stored
only in the appdata folder, never in this repository.

### D11. Proposed tech stack (not final)

**Proposal:** TypeScript throughout. A Node server (Hono or Fastify) serves the
API and the web app. The web app is built with Svelte or Preact and Vite, and is
installable on a phone's home screen.

**Status:** Proposed. To be confirmed when development starts.

### D12. MIT license

**Decision:** The code is released under the MIT license.

**Why:** Simple and permissive, fine for a personal project in a public repo.
Can be changed before the repo goes public.
