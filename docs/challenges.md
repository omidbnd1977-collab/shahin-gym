# چالش‌های باشگاه شاهین • Challenges

The public page is accessible at `/#challenges`, and the site navigation, trainer dashboard and member portal include a shortcut. This is a separate **server-backed** service; the existing browser-local training and nutrition accounts are not an authentication authority and are not uploaded or automatically migrated.

The separate route `/#challenges-preview` offers an explicitly labeled, browser-memory-only demo with fictional records and sample roles. It never uses the production API, and leaving or reloading the preview resets its data. While no production database path is explicitly configured, the main Challenges link automatically opens this demo. Once a database path is configured, it displays real data instead; if a configured database fails, the live page only offers an optional preview link. The sample events are generated in memory and never inserted into the real database. Do not enter real information in it.

Challenge cards and detail views include locally hosted, AI-generated illustrative fitness photos. Demo events have individual images; new events automatically get a representative cover based on their title and category. They are illustrative, not photos of actual club members. Admins and coaches can upload their own cover when creating or editing an event, or change/remove just the cover at any time (including after a vote or registration). The browser crops to 2:1, strips source metadata by encoding as JPEG, and limits the source to 10 MB and the resulting JPEG to 300 KiB. Only use images authorized for public display. Production covers are stored in the same persistent SQLite database; previews keep them only in browser memory. The API validates the JPEG header and dimensions, restricts image mutations to staff, and serves the raster at a same-origin URL.

## Local development

Use Node.js 22.13+ (Node 24 recommended). Run:

```sh
npm ci
export CHALLENGE_ADMIN_USERNAME='your-admin-username'
# Enter a unique, strong password privately in your terminal.
read -rs CHALLENGE_ADMIN_PASSWORD
export CHALLENGE_ADMIN_PASSWORD
npm run dev
```

Open `http://localhost:5173/#challenges`. The development database defaults to `.data/challenges.sqlite`; it is gitignored. The admin credentials only initialize an empty database. After creation, sign in and change the password if necessary. The first admin creates individual coach and member accounts from **حساب‌ها**. Coaches may create/manage member accounts; only the admin can create or manage coach accounts. Account usernames must be unique. Deliver credentials privately and ask users to change their initial password.

```sh
npm run test:challenges
npm run build
```

## Production / existing Render service

The current Blueprint (`render.yaml`) uses a free web service. The new API is intentionally disabled unless `CHALLENGE_DB_PATH` is set. Public pages and the legacy portals remain available when the challenge API is disabled. SQLite must be stored on **persistent storage** (not the ephemeral deployment filesystem) for real member data. Do not initialize real accounts until this is configured. This design supports a single application instance; a multi-instance deployment would need a shared database and corresponding transaction changes.

1. Choose a hosting plan/server with a persistent writable volume; obtain approval before incurring any cost. For example, mount a volume at `/var/data` on a host that supports persistent disks. Back up the database securely via SQLite's online backup facilities; do not copy just the main file while WAL writes are active.
2. Ensure Node 22.13+ (prefer Node 24).
3. In the host's private environment settings, configure:
   - `CHALLENGE_DB_PATH=/var/data/challenges.sqlite` (adapt to the actual mount).
   - `CHALLENGE_ADMIN_USERNAME` and `CHALLENGE_ADMIN_PASSWORD` (unique initial credentials, at least 12 characters; never commit them to Git).
   - `CHALLENGE_ORIGIN=https://shahin-gym.onrender.com` (replace with the site's actual canonical HTTPS origin).
   - `NODE_ENV=production` for Secure session cookies.
4. Build with the existing `npm install && npm run build` and start with `npm run start`. This uses the existing Vite server and its middleware; no external database package is required.
5. Sign in, create individual accounts, test from a second device, and change the initial admin password. Keep a recovery/backup procedure. Remove the bootstrap password from the host environment after initialization; restarting an existing DB does not reset the password.
6. Verify that restarting/deploying the app retains registrations, votes, accounts and comments.

## Workflow

- Staff create a voting round with an end time and add candidate challenges; members may pick exactly one option per round and change or withdraw that vote until the deadline.
- Staff may also publish a challenge directly for registration. After a round ends, staff select a highest-voted candidate (if tied, staff choose between tied candidates). The winning challenge opens for registration; the other candidates are archived. Staff may cancel an unfinalized round and provide a reason.
- Set optional age, weight and capacity limits, level, rules, location, start/end times, enrollment deadline and prize. Age is calculated at the challenge start date (Tehran time); weight is the staff-maintained competition category value. Missing age/weight blocks registration only if a relevant limit exists. Age/weight are never published to other members. Weight classes are eligibility categories, not weight-change targets.
- Members may register or withdraw before the deadline. The server validates registration eligibility and capacity atomically, records one registration per member, and limits voting to one vote per round.
- Signed-in users can comment; users can remove their own comments and staff can moderate any comment. Public viewers only see the number of comments; names and comments are visible to signed-in users. The staff-only participant list shows registered members.
- Staff can edit a challenge before votes/registrations are recorded, start it after the scheduled start, cancel with a reason, or end it and publish winners/results. Archive and filter views are available. Refresh to see the latest information from other devices.

## Scope / limitations

- The legacy training/nutrition system remains browser-local; its credentials cannot grant challenge permissions. Existing members need separate challenge accounts until a future migration of the old portal to server-backed authentication.
- Staff manage membership, age and weight information; verify their accuracy at the club. The new module does not collect payment or automatically send notifications or issue certificates.
- Do not use default credentials in production. Keep access to the private database and environment secrets restricted. The free deployment can expose the opt-in preview without enabling real records. Persistent storage requires separate configuration; no paid infrastructure is provisioned by this change.
