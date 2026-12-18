# Install on Unraid

Wrenchlog runs as one Docker container. These steps install it on Unraid and
make it reachable through a Cloudflare tunnel.

## Before you start

- **A release must exist.** Images are published automatically when a change
  is merged (see [Releases](#releases)).
- **While the repository is private, so is the image.** Either make the
  package public on GitHub (Packages → wrenchlog → Package settings → Change
  visibility), or log Unraid in to the registry once from its terminal with a
  GitHub token that has the `read:packages` scope:

  ```bash
  docker login ghcr.io -u <your GitHub username>
  ```

## 1. Add the template

1. Open a terminal on Unraid and download the template into your user
   templates:

   ```bash
   wget -O /boot/config/plugins/dockerMan/templates-user/my-wrenchlog.xml https://raw.githubusercontent.com/orifer/wrenchlog/main/unraid/wrenchlog.xml
   ```

   While the repository is private, that link won't work: copy
   `unraid/wrenchlog.xml` to the same place instead.
2. In the **Docker** tab, choose **Add Container** and pick **wrenchlog** from
   the template list.

## 2. Fill in the settings

| Setting | Value |
|---|---|
| Web UI port | `3000`, or any free port on the server |
| Data | `/mnt/user/appdata/wrenchlog` (the default) |
| Public URL | The address you'll open the app at, e.g. `https://wrenchlog.example.com` |

The container runs as `nobody:users` (99:100), like other Unraid containers, so
files in appdata keep the usual owner. That user must be able to write to the
data folder. When Docker creates the folder itself (the usual case on a first
install), it belongs to root, and the container stops with a message saying it
can't write there. Fix it once from the Unraid terminal and start the container
again:

```bash
chown -R 99:100 /mnt/user/appdata/wrenchlog
```
 Unraid's backup of appdata covers
Wrenchlog's data; the app has no backup of its own.

**Public URL matters.** It's used to check that forms (including the login) come from the app itself. Open the app at that
address. Opening it at the server's local address (`http://<server-ip>:3000`)
shows pages, but forms will be refused.

## 3. Expose it through the Cloudflare tunnel

In the Cloudflare dashboard (Zero Trust → Networks → Tunnels), add a public
hostname to your existing tunnel:

| Field | Value |
|---|---|
| Subdomain and domain | e.g. `wrenchlog.example.com`, the same as Public URL |
| Service | `HTTP`, `<server-ip>:3000` |

Wrenchlog has its own login. Cloudflare Access in front of it is optional.

## 4. Set the password

On the first start the container log (Docker tab → the container's icon → Logs)
shows a one-time setup code:

```
Wrenchlog first start: open the app and enter this setup code to set your password: ABCD-EFGH
```

Open the public URL, enter the code and choose a password (at least 10
characters). Until a password is set, every page leads to this step, and only
someone who can read the container log can complete it. A new code is printed
each time the container starts until then.

You stay logged in for 90 days after your last visit, on each device. Settings
lists the logged-in devices and can log them out.

**Forgotten password:** stop the container, delete the line starting with
`"passwordHash"` from `settings.json` in the appdata folder, and start it again. A new setup code is
printed; your data is kept, and every device is logged out once you set the new
password.

## 5. Check it

- Open the public URL. The page footer shows the version, e.g.
  "Wrenchlog 2027.1.0 · January 2027".
- The Docker tab shows the container as healthy after a few seconds. The
  health check calls `/healthz`.

## 6. Put it on your phone's home screen

Open the public URL on the phone and log in, then:

- **Android (Chrome):** menu ⋮ → **Add to home screen** (or **Install app**).
- **iPhone (Safari):** Share → **Add to Home Screen**.

It opens full screen like an app and stays logged in for 90 days after your
last visit. It still needs a connection; there's no offline mode.

## Moving a vehicle

**More → Export vehicle** downloads a Wrenchlog file (`.wrenchlog.json`) with the
vehicle, its tasks, service records and odometer readings. Import it on any
Wrenchlog installation from **Garage → Add vehicle → Or import a Wrenchlog
file**. It's always added as a new vehicle, so nothing is overwritten. That's
also how to hand the history to a new owner. The file is readable JSON, but it
contains the plate and VIN if you entered them.

## Updates

The template uses the `latest` image. When a new release is published, the
Docker tab shows an update for the container: apply it there. To stay on one
month's releases, change the repository to e.g. `ghcr.io/orifer/wrenchlog:2027.1`.

## Releases

For maintainers. Every merge to `main` publishes a release, numbered by
calendar month: `2027.1.0`, `2027.1.1`, and so on, starting again at 0 each
month. The release workflow runs the tests, publishes the images `2027.1.3`,
`2027.1` and `latest` for amd64 and arm64, then creates the `v2027.1.3` tag and
a GitHub release with generated notes.

- Merges that only change `docs/`, Markdown files or `unraid/` don't release.
- Put `[skip release]` in a merge commit's title to skip a release.
- To release by hand, run the **Release** workflow from the Actions tab.
- A failed release leaves no tag; the next run reuses the number.

## Settings reference

Environment variables read by the container:

| Variable | Default | Purpose |
|---|---|---|
| `ORIGIN` | none | Public URL of the app (the tunnel hostname). Required. The app also works at the server's own address on your network, e.g. `http://192.168.1.20:3002`; you log in separately at each address |
| `PORT` | `3000` | Port inside the container |
| `DATA_DIR` | `/data` | Where data is stored inside the container |
| `BODY_SIZE_LIMIT` | `100M` | Largest upload, e.g. an imported Wrenchlog file with pictures. Cloudflare's free plan stops uploads at 100 MB |
| `TZ` | `UTC` | Time zone for "today", e.g. `Europe/Madrid`. Unraid passes its own time zone to every container, so there's usually nothing to set |
| `SETUP_CODE` | none | For automated tests only: a fixed first-start code instead of a random one. Leave unset |
