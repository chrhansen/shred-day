---
read_when: Deploying Shred.Day, changing worker sizing, rotating secrets, or recovering production data.
---

# Deployment

Shred.Day runs in the Fly organization `shred-day`, with PostgreSQL 17 on Neon
and a private Tigris bucket. The React build and Rails API share one image.

| Resource | Configuration |
| --- | --- |
| `shred-day` | Frankfurt, 1 shared CPU, 1 GB RAM; HTTP auto-start/stop, minimum 0 |
| `shred-day-worker` | Frankfurt, 2 shared CPUs, 4 GB RAM; private Flycast ingress |
| `queue-recovery` Machine | Same worker app; 512 MB, hourly wake request, exits afterward |
| Neon `shred-day` | Frankfurt, PostgreSQL 17, 0.25 CU; idle compute suspends |
| Tigris `shred-day-photos` | Private S3-compatible bucket; original Active Storage keys preserved |

The four Rails database roles use separate databases within the same Neon
project: primary, queue, cache, and cable. The queue remains durable while both
Fly Machines are stopped. No Fly volumes or dedicated IPv4 addresses are needed.

## Deploy

GitHub Actions runs Rails, frontend, and Cypress tests, then deploys pushes to
`main`. The `FLY_API_TOKEN` repository secret is scoped to the `shred-day` Fly
organization. Renew the deployment token before its September 2027 expiry.

To deploy locally with an authenticated Fly CLI, Docker, and Python 3:

```sh
bash script/deploy-fly
```

The script builds once using local Docker (the GitHub runner in CI), prepares
the databases, deploys web and worker, and
updates the hourly recovery Machine. It disables Fly's default spare Machine.
Local builds avoid leaving a persistent remote builder and its volume behind.
Use the same image for both apps. The recovery Machine is unmanaged by
`fly deploy`; `configure-worker-recovery.py` maintains it by its unique name.

`db:prepare` applies primary and queue migrations and initializes the dedicated
cache database from `server/db/cache_structure.sql` / `server/db/cache_migrate`.
Keep these cache schema files with the release: mobile authentication counters
and Apple's signing-key cache require `solid_cache_entries`; `/up` alone does
not verify that table. After deployment, confirm the cache migration is up and
exercise a cache write/read and counter through a Rails console before beta login.

Mobile 1.0.3 also requires `20261026170000_add_offline_sync_receipts` and its API
before TestFlight distribution. The migration adds sync receipts and photo upload
IDs without removing existing routes. Keep these additions through a code rollback
while devices may retain pending changes. Verify retry deduplication, version
conflicts and existing web saves; see the [offline beta rollout](../mobile/RELEASE.md#103-offline-beta-rollout).

Deploy the 1.0.4 bearer HTTP-cache fix before its TestFlight update. It makes
successful mobile reads return complete JSON with `Cache-Control: no-store`
despite old device cache validators; website cookie caching is unchanged.
This patch requires no additional migration. See the [cache warmup check](../mobile/RELEASE.md#104-cache-warmup-fix).

The web proxy listens on port 8080 because the container runs as an unprivileged
user. Puma listens on 3000 behind it. The worker uses Puma directly on 8080.

## Secrets

Both apps require these Fly secrets; keep their values outside the repository:

- `RAILS_MASTER_KEY`: retain the original Rails key, including for session continuity.
- `DATABASE_URL`, `QUEUE_DATABASE_URL`, `CACHE_DATABASE_URL`, `CABLE_DATABASE_URL`:
  Neon connections to their respective databases, with TLS required.
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`,
  `BUCKET_NAME`: credentials for the private Tigris bucket.
- `WORKER_WAKE_TOKEN`: the same random token on web and worker.

Import secrets through stdin with `fly secrets import --app APP`. Do not put
connection URLs, token values, database dumps, or storage credentials in Git.
The Docker build context excludes local secrets and dependency caches.

## Background jobs

The web app subscribes to Active Job enqueue notifications, including framework
jobs, delayed jobs, and bulk enqueue. Once work is persisted, it sends an
authenticated request to `http://shred-day-worker.flycast/wake`. Fly starts a
stopped worker on demand. A cold start can make the first upload slower.

Solid Queue runs one job at a time to limit image-processing memory. The worker
checks ready, claimed, blocked, and imminent scheduled executions in one database
snapshot. After 60 seconds without work, it rejects new wake requests with 503
and sends Puma `SIGINT`. Puma then shuts down gracefully in its main loop.
Its `SIGTERM` handler can hang waiting for the server thread during idle shutdown.
The caller retries through shutdown and cold start. HTTP
auto-stop is disabled on the worker because HTTP inactivity does not mean its
background jobs have finished.

The worker stays awake for retries due within five minutes. The hourly recovery
Machine wakes it for later retries and jobs left behind by a failed wake request.
Fly's hourly schedule is approximate; this is a hobby setup, not a precise task
scheduler. Failed jobs remain visible in Solid Queue; they do not keep compute
running forever. A deployment allows up to four minutes for active jobs to finish.

## Checks and recovery

```sh
fly status --app shred-day
fly machine list --app shred-day-worker
fly logs --app shred-day --no-tail
fly logs --app shred-day-worker --no-tail
fly ssh console --app shred-day --command 'ruby bin/wake-worker'
```

`/up` checks boot health. Also verify an authenticated page and a photo import
after deployment. Confirm the worker completes processing after the browser
closes and then reaches `stopped` with exit code 0.

Photo uploads read the selected file into memory before creating the multipart
request. This works around [Safari's empty-body upload bug](https://bugs.webkit.org/show_bug.cgi?id=319985),
which can affect files selected through the macOS Photos picker. Keep the
original bytes, filename, and content type so HEIC data and EXIF metadata survive.
Use the same helper for day photos and bulk photo imports.
The helper limits reading and uploading to two photos at a time so large
selections do not copy the entire batch into browser memory.

The private worker has no public IP. Its `/wake` endpoint requires the shared
token; `/up` does not extend its idle timer. Do not enable a public worker IP or
point an uptime monitor at the web app if it should remain stopped off-season.

Before changing infrastructure, save `pg_dump --format=custom --no-owner
--no-acl` exports of the databases and verify them with `pg_restore --list`.
Keep photos and database backups together: database rows alone do not contain
uploaded files. Neon restore history is limited by the selected plan.

Christian confirmed on 2026-11-06 that no Hetzner Cloud resources remain.
The former VM deployment is retired. Deploy and recover through Fly, Neon,
and Tigris; keep retained backups outside the repository.

## Cost envelope

This configuration targets less than $5/month at personal, intermittent usage;
it is not a hard billing cap. Compute is charged while Machines run; stopped
root filesystems still incur a small storage charge. Hourly recovery adds short
worker runs. Neon and Tigris must remain within their free allowances.

At the researched Frankfurt rates, 20 web hours and 10 worker hours are roughly
$0.53 of compute before recovery runs, root-filesystem storage, builds, traffic,
and tax. Continuous web use alone would exceed the target. Check Fly billing
and Neon usage after the first week; limit photo-worker concurrency before
increasing its memory.

Provider references: [Fly pricing](https://fly.io/docs/about/pricing/),
[Flycast](https://fly.io/docs/networking/flycast/),
[scheduled Machines](https://fly.io/docs/blueprints/task-scheduling/),
[Neon plans](https://neon.com/pricing), and [Tigris pricing](https://www.tigrisdata.com/pricing/).
