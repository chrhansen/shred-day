---
read_when: Developing or configuring the Shred.Day Expo app
---

# Shred.Day for iPhone and Android

Independent npm project using Expo SDK 58, React Native 0.88, TypeScript, Expo Router and TanStack Query. Uses the existing Rails accounts, data and API. Native screens cover login/signup, season lists/calendars, day editing, photos, stats/maps, equipment, tags, profile settings, sharing and account deletion.

## Offline journal

- A returning device reads its identified account, all downloaded seasons, days and photo paths from account-scoped SQLite before opening Days. The first journal layout starts server validation and refresh. A first sign-in or an older credential without an account ID needs one online lookup to identify its cache.
- Background refresh downloads every available season, including day details, and keeps each display image in the account’s document directory for offline viewing. Opening a season or day reads it from SQLite if its in-memory copy has expired. Previously downloaded days, photos and pending edits survive restarts.
- Save writes the day and its pending changes together on the device. The iPhone retains the selected originals, reserves photo IDs and syncs the day to Rails before resizing or uploading. Apple Image I/O applies orientation, reads capture metadata and produces 200 px preview and 800 px full JPEGs. Rails stores both alongside the original.
- iOS can give an active transfer extra time when the phone locks. Pending work resumes on the next launch, foreground or reconnect if iOS suspends the app. A retry reuses the saved day and attachment IDs.
- Android keeps the originals on the device and posts each to `/api/v1/photos` with a stable upload ID before sending the day change. Rails extracts metadata and creates display images. Interrupted uploads resume on foreground or reconnect.
- On launch, reconnection and return to the foreground, the app downloads skis, tags, recent resorts and statistics for every available season. These downloads start alongside queued uploads and persist to SQLite without opening the editor or season picker. Let the first online download finish before going offline. Successful resort searches are also cached. Creating a ski/tag or suggesting a new resort still needs a connection; offline statistics show the last downloaded result and may not include pending changes.
- Server operation receipts prevent duplicate days after a lost response. If another device changed a day, its local version remains visible as **Needs attention**; open it to retry the local version or discard local changes. Server refreshes preserve pending work and reconcile deleted days.
- Local journals are separated by account. Logout, expiry and revocation clear credentials and visible queries, while retaining that account's saved days and queue for recovery after signing into the same account. Confirmed account deletion also clears its SQLite records and local photo files. Removing the app can lose changes that have not synced.

## Native UI

- Days and Season share a season picker. The journal groups days by month; calendar mode follows the device's first weekday and stays within the selected season, including custom midmonth cutoffs. Change the header's season to browse another season. Select an available date to open logging with that date; the editor can choose any date. Long press a day for sharing, editing or deletion.
- Day details lead with a paged gallery. The full-screen viewer opens at the tapped photo and supports pinch/double-tap zoom, thumbnails and swipe-down dismissal. Failed images can be retried individually.
- Open a photo in your journal and tap the download arrow to save the original to your photo library. Originals retained on this device work offline. For other photos, the app requests a five-minute download link from `GET /api/v1/photos/:id/original`. Public day viewers have no download action. Deploy the API before distributing a new native build with `expo-media-library`.
- Logging uses a full-screen editor with resort and ski/tag sheets, a keyboard-aware Save button, per-photo local-copy states and an unsaved-change confirmation. Save accepts the tap during local staging. If an original cannot be kept, the user can retry it or explicitly save the other photos.
- Season cards provide tappable month bars, tag selection, equipment counts and native resort markers. A map fallback keeps resort counts available. Settings contains profile, sign-in methods, gear and account deletion.
- Sharing requires an explicit public-link toggle before Copy or the system share sheet. Public day pages remain read-only for signed-in and signed-out visitors.

See [the changelog](CHANGELOG.md) and [the device gate](RELEASE.md#device-and-beta-gate); source/unit checks and an uploaded beta do not establish physical-device offline, gesture, keyboard or provider behavior.

## Run locally

Use asdf Node 24.24.0 and Ruby 3.4.13 for CocoaPods.

```sh
cd mobile
npm ci
cp .env.example .env.local
npm run ios
# or
npm run android
```

Start the Rails API separately after installing gems and running `bin/rails db:migrate`. Set `EXPO_PUBLIC_API_BASE_URL` in `.env.local`. Simulator default: `http://127.0.0.1:3000`. For a physical iPhone, use the Mac's reachable LAN address and run Rails with `-b 0.0.0.0`, or use an HTTPS development endpoint. Set `APP_ENV=development` for local networking; production retains normal ATS protections.

Google Sign-In requires a development build; Expo Go does not include its native module. `npm start` runs Metro after that build exists. Native `ios/` and `android/` directories are generated and ignored: change `app.config.ts`/plugins, then rerun prebuild rather than editing native files.

Expo SDK 58 includes the UIKit scene lifecycle required by Xcode 27. The app targets iOS 16.4+ and iPhone portrait layouts. Expo generates an opaque App Store icon from the existing artwork.

On Android, use an HTTPS API or run `adb reverse tcp:3000 tcp:3000` for the default loopback API in a debug build. Use a Google Play emulator for Google sign-in. See the [Android release guide](ANDROID.md) for signing, maps, verified links and Play testing.

SDK 58 vendors React Navigation inside Expo Router. Import navigation helpers from `expo-router` or `expo-router/react-navigation`, rather than external `@react-navigation/*` packages. Calendar week order uses `expo-localization.getCalendars()` and respects the iOS calendar setting; an Intl/Sunday fallback covers environments without a reported first weekday.

## Configuration

| Setting | Location | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_API_BASE_URL` | Mobile env | API origin; production defaults to `https://shred.day` |
| `EXPO_PUBLIC_BUNDLE_ID` | Mobile env | Defaults to `day.shred`; must match Apple and Google configuration |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Mobile env | iOS OAuth client for this bundle |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Mobile env | Web-type OAuth client for the mobile server audience |
| `GOOGLE_MAPS_ANDROID_API_KEY` | Expo build env | Maps SDK for Android key restricted to the package and signing certificate. Without it, the Season screen shows selectable resorts. |
| `ANDROID_APP_SIGNING_SHA256` | Rails env | Play app signing certificate fingerprint for shared-day links |
| `APPLE_TEAM_ID` | Mobile build env + Rails env/credentials | Universal links and Apple client-secret signing |
| `GOOGLE_WEB_CLIENT_ID` | Rails env (fallback: `google.client_id` credential) | Expected mobile Google ID token audience |
| `APPLE_BUNDLE_ID` | Rails env | Must match app bundle; defaults to `day.shred` |
| `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` | Rails env or `apple.key_id/private_key` credentials | Sign in with Apple token exchange/revocation |

Public Expo env values are bundled into the app. Never put Apple private keys, OAuth secrets or API bearer tokens there. Store production public values in EAS's production environment. Keep signing and provider secrets in server credentials and EAS credential storage. Google sign-in uses the Web client ID on both platforms. Only iOS needs the iOS client ID.

Create the iOS OAuth client and a Web-type client for the mobile server audience in the same Google Cloud project, `shred-day`. Use their public IDs for the two mobile Google settings, and set Rails `GOOGLE_WEB_CLIENT_ID` to that Web-type client ID. This Rails setting applies only to mobile ID-token verification; existing website login and Google Sheets continue using their current Rails Google credentials. The mobile flow needs the Web-type client ID, not its client secret.

Expo project: [@shred-day/shred-day](https://expo.dev/accounts/shred-day/projects/shred-day), ID `5843dd0e-9c9d-417c-baef-abcea92c179f`. EAS CLI is invoked as `npx eas-cli@24.13.0`; it is intentionally not a project dependency.

## Authentication and API behavior

- Mobile tokens are opaque, stored as SHA-256 digests on Rails, valid for 30 days, and revocable per device. SecureStore uses device-only keychain access. Logout clears local credentials even when offline; an offline server token remains valid until expiry or server revocation.
- Existing web cookie login remains available. A supplied invalid bearer never falls back to a cookie. Queries clear on logout/account changes; stale 401 responses cannot clear a replacement session.
- Mobile refreshes bypass HTTP caches. Rails ignores conditional cache validators on bearer requests and returns `Cache-Control: no-store`, so successful reads provide complete JSON for the local journal, including when a device retains an older ETag. Website cookie requests keep their existing caching behavior.
- Email signup sends a confirmation link and grants no session. Open the link on the website to confirm the address and choose a password, then return to the app to log in. Existing unconfirmed password accounts must complete the same step; the login screen offers confirmation/resend without requiring an old provisional password. Google and Apple use their verified identity without an additional confirmation email. Provider proof alone never activates an unconfirmed password.
- Google and Apple ID proofs are verified on Rails; accounts use provider subjects. Apple uses a short-lived, one-use server nonce, exchanges a matching authorization code, encrypts its refresh credential and revokes it before account deletion. Provider proof replay is rejected.
- A new Google or Apple subject signs into the existing account when its server-verified email matches, ignoring case and surrounding whitespace. No manual connection or prior website login is required. An established provider subject takes precedence over later email changes; ambiguous duplicate emails fail closed without merging journals. Unverified or client-supplied email cannot select an account.
- Apple Hide My Email is a separate address and does not imply a match with the real email. Optionally connecting a provider with a different email requires authentication with the current account within five minutes. Connecting alone does not authorize account deletion; deletion requires fresh password or previously proven provider authentication.
- Legacy sessions require a fresh sign-in after the confirmation rollout. Existing provider identities gain ownership proof when the provider verifies the journal's primary email. A legacy identity with a different or missing email must be reconnected from an already confirmed account; its stored identity and encrypted Apple credential remain quarantined until then. Newly trusted subjects remain authoritative on later sign-ins that omit or change email. Primary email changes are currently unavailable.
- Account deletion requires a newly created mobile session (five minutes) and `DELETE` confirmation. The app reauthenticates first, removes dependent account data and schedules photo purges. Its completion screen clears local credentials, account queries, the account's SQLite journal and photo files, and Expo image memory/disk caches before enabling Done. Global resort suggestions remain without their deleted owner.
- Dates use local `YYYY-MM-DD` calendar values. Season selectors use API offsets and the API's UTC date for the annual cutoff. On iOS, day saves include the reserved `photo_ids`. Each subsequent multipart upload carries `original`, `preview` and `full`. An empty photo ID array removes all attachments. Omitting it preserves them.
- Canceling an unsaved editor removes its newly copied local photos. Saved days retain their files for queued uploads, including after process termination. A lost upload response is retried with the same upload ID; failed day changes remain available for review.
- Shared links use `/d/:id`, the native share sheet and a public-link notice listing photos, resort/date, skis/tags, notes and username. Photos may expose recorded location/capture time; email stays private. Stopping sharing revokes day-page access. Reenabling sharing reuses the same URL. Cached public content is hidden after a confirmed 404; an uncertain toggle response evicts the public cache and refreshes owner state. Previously copied Active Storage image links can remain accessible until the photos are deleted, matching the existing web storage behavior.
- CSV/import/export and Google Sheets connection interfaces remain on the website. Existing server Sheets synchronization still runs for mobile day changes.

Public Rails routes `/privacy`, `/support` and `/.well-known/apple-app-site-association` accompany the app. Universal links need matching Apple team configuration on both sides and deployed association content. Until configured, links open the web shared-day page; `shredday://d/<day_id>` routes directly to the app.

## Existing API limits

- Skis support renaming and deletion. Tags support creation and deletion only; the server rejects deleting a tag still used by logged days. Remove its associations first.
- Resort search keeps the website API's case-insensitive, accent-sensitive matching. Enter the resort's accents when needed; accent-insensitive search would require a separate backend change.
- The account API does not enumerate linked providers. Settings shows methods confirmed on this device and uses a previously proven credential for linking or deletion. Sign in with Apple is available only on iOS.
- A lost response cannot prove that a sharing, profile or deletion request changed nothing. Failure copy asks the user to reconnect/retry. Successful account deletion removes the journal and public pages; photo-blob purge is asynchronous.

## Checks

```sh
npm run check
npx expo-doctor
npx expo export --platform ios --platform android
```

`check` runs strict TypeScript, Expo ESLint and Jest. Tests include SQLite transactions and rollback, restart recovery, lost acknowledgements, stale refreshes, account isolation/purge, queued photos, conflicts, offline deletion and reconnect scheduling, alongside the existing auth, editor, sharing and UI regressions. Cold-launch tests verify that reference data and season counts download before an editor or picker opens, then survive an offline restart and day creation. Rails request tests cover mobile cache validators and preserve website caching. CI runs the mobile gate separately from web/Rails and blocks deployment unless both jobs pass. Keep design handoff sources, implementation plans, native build artifacts and credentials uncommitted.

See [RELEASE.md](RELEASE.md) for signing, TestFlight, metadata and device verification.
