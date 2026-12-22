# Shred.Day

Personal ski-day log for capturing each day (date, resort, skis, tags, notes, photos) and reviewing seasons over time.

## Repo Layout
- `client` React SPA (Vite, TypeScript, Tailwind, shadcn/ui, TanStack Query).
- `server` Rails API-only app (PostgreSQL, Active Storage).
- `mobile` Expo / React Native iPhone and Android app with native login, ski-day logging, photos and season views.
- `fly.toml`, `fly.worker.toml` Fly web and image-worker configuration.
- `script` Deployment and scheduled-worker recovery.

## Key Features
- Log ski days with date, resort, skis, tags, notes, and photos.
- Browse days by season, grouped into recent time ranges.
- Stats dashboard (days, unique resorts, most-used ski).
- Shareable day pages.
- Photo import with EXIF parsing.
- Text/CSV import that creates draft days before commit.
- CSV export.
- Google Sheets sync integration.
- Email/password accounts with email confirmation and [password recovery](server/README.md#password-recovery).

## Quickstart

### Client

```sh
cd client
npm ci
npm run dev
```

Dev server: `http://localhost:8080`

### Server

```sh
cd server
bundle install
bin/rails db:setup
bin/rails server
```

API server: `http://localhost:3000`

## Data Model (Summary)
Full details: [API and data model](server/README.md) and [database schema](server/db/structure.sql).

Core tables:
- `users`
- `days`
- `resorts`
- `skis`
- `tags`
- `tag_days`
- `days_skis`
- `photos`
- `photo_imports`
- `text_imports`
- `draft_days`
- `google_sheet_integrations`

## Testing

### Client

```sh
cd client
npm test
```

### Server

```sh
cd server
bundle exec rspec
```

## More Docs
- [Deployment, secrets, costs, and recovery](docs/deployment.md)
- [Client details](client/README.md) and [client architecture and testing notes](client/CONTEXT.md)
- [Server details](server/README.md)
- [Mobile development](mobile/README.md), [iOS signing and release](mobile/RELEASE.md) and [Android signing and release](mobile/ANDROID.md)
- [Agent contribution guide](agents.md)
- [Project brief](memory-bank/projectbrief.md)
