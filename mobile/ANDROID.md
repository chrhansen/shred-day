---
read_when: Building or testing Shred.Day on Android, configuring Google services or preparing a Google Play release
---

# Android release

The Play package is `day.shred`. Use the shared app version and let EAS increment the remote Android version code. Keep the existing iOS build and submission profiles separate. Run commands from `mobile/` with the repository’s Node version.

## Configure the app

1. Use the existing [Shred.Day Expo project](https://expo.dev/accounts/shred-day/projects/shred-day). Check the API origin is `https://shred.day` and the package is `day.shred` in the preview and production environments. Keep service account JSON and keystores outside the repository.
2. Register the app in Google Play Console. Use Play App Signing and manage the upload keystore with `npx eas-cli@latest credentials -p android`. Reuse the registered upload key on later builds. The Play app signing certificate identifies installations from Google Play. A directly installed preview APK may have a different signer.
3. In Google Cloud project `shred-day`, create an Android OAuth client for each package and signer SHA-1 pair you will test. Include the **Play app signing** SHA-1 before inviting testers. Use the existing `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` for the ID token and match Rails `GOOGLE_WEB_CLIENT_ID`. Android needs no iOS client ID or Google client secret. [Google authentication](https://docs.expo.dev/guides/google-authentication/)
4. To enable the native resort map, enable Maps SDK for Android with billing and set `GOOGLE_MAPS_ANDROID_API_KEY` in the intended EAS environment. Restrict the key to Maps SDK for Android, the package and its signing SHA-1. The key ships in the native manifest. Rebuild after changing it. Without a key, users can select resorts and see counts. [Android map setup](https://docs.expo.dev/versions/v58.0.0/sdk/map-view/)
5. In [Play app signing](https://support.google.com/googleplay/android-developer/answer/9842756), copy all **app signing** SHA-256 fingerprints. Set Rails `ANDROID_APP_SIGNING_SHA256` to a comma-separated list of these colon-delimited fingerprints. A single fingerprint also works. Hybrid signing uses three certificates across Android versions. Register each corresponding SHA-1 for Google sign-in. Exclude the upload certificate.
6. Deploy the API and check [assetlinks.json](https://shred.day/.well-known/assetlinks.json) returns every configured fingerprint over HTTPS without redirects. Missing or invalid fingerprints return 503. Only `https://shred.day/d/…` is registered for [Android App Links](https://docs.expo.dev/linking/android-app-links/). Until verification succeeds, use the website.

## Build and inspect

```sh
npm ci
npm run check
npx expo-doctor
npx expo export --platform ios --platform android
npx eas-cli@latest config --platform android --profile production
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform android --profile production
```

The [preview APK](https://docs.expo.dev/build-reference/apk/) installs directly. Production produces a signed app bundle (AAB) for Play. Verify the package, version code, signer, target SDK, supported devices, 16 KB page compatibility and merged permissions in Play Console. Never submit the debug-signed output from a local Gradle verification build.

Cold-start an optimized APK on a clean device and confirm the sign-in screen appears. Keep the Room constructor rule in `app.config.ts` while WorkManager loads its database by reflection. A debug build can pass even if R8 removes that constructor and breaks release startup.

## Play listing

| Field | Suggested copy |
| --- | --- |
| App name | Shred.Day |
| Category | Sports |
| Short description | Log ski days, save photos and look back at your season. |
| First release notes | Your Shred.Day journal is now on Android. Log days offline and sync when you reconnect. |

**Description**

Remember where you skied, who came along and what made each day worth keeping. Add your resort, gear, tags, notes and photos to a personal ski or snowboard journal.

Browse the season on a calendar. See how many days you spent at each resort and which skis you reached for most. Share a favourite day with a link, or keep it private.

Sign in with your existing Shred.Day account or create one. Once your journal has downloaded, you can log days without a connection. Open the app when you’re back online to sync with shred.day.

**Reviewer access**

Provide a dedicated, confirmed email account in Play Console with sample days, photos and resort stats. Keep its credentials out of Git. Use a separate disposable account for deletion checks. Capture the journal, photo viewer, calendar and Season screen using sample data on Android.

## Internal testing

Use the [Play Console upload flow](https://docs.expo.dev/submit/android-manual/) or connect a Google service account scoped to this app in EAS and [submit the exact inspected build](https://docs.expo.dev/submit/android/).

```sh
npx eas-cli@latest submit --platform android --profile production --id VERIFIED_ANDROID_BUILD_ID
```

The submission profile targets an **internal draft**. Review it in Play Console before starting a tester rollout. Complete the listing, device screenshots, reviewer access, content rating, audience, ads and Data safety forms. Review the [Google SDK disclosures](https://developers.google.com/android/guides/play-data-disclosure), selected photo uploads, photo metadata, account information and diagnostics. Verify [privacy](https://shred.day/privacy) and the [account deletion request](https://shred.day/support#delete-account) without signing in.

Before public release, install from Play on a physical Android device and verify the following.

- Sign up, confirm by email, sign in with email and Google, reconnect after expiry, sign out, switch accounts and delete a disposable account.
- Take a photo and select multiple photos. Deny camera access, recover via Settings, log offline, restart, reconnect and check one copy per photo and day on the web.
- Check the keyboard and system Back in the editor and sheets, zoom and dismiss photos, switch seasons, select resort markers and check counts.
- Run `adb shell pm get-app-links day.shred`. Confirm the domain is verified. Open a shared link from another app, revoke it and check the unavailable state. Confirm other website links stay in the browser.
- Update over the previous test build with pending changes. Check the journal survives and syncs. Halt a faulty rollout and ship a fixed bundle with a higher version code.
