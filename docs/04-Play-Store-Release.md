# bbnsplit: Play Store release notes

## Build status

- Package: `com.bbnsplit.app`, version `1.0` (versionCode 1).
- Signed release bundle: `src-capacitor/android/app/build/outputs/bundle/release/app-release.aab`
  (built with `./gradlew :app:bundleRelease` from `src-capacitor/android`).
- Minified release (R8) builds and passes the on-device checks for expenses, settlements,
  backup and restore. The R8 failure came from Tink annotation references; the fix is in
  `src-capacitor/android/app/proguard-rules.pro`.
- Target SDK 37, minimum SDK 26.

## Upload key (keep this safe)

- Keystore: `src-capacitor/android/keys/bbnsplit-upload.jks`
- Credentials: `src-capacitor/android/keystore.properties`

Both files are git-ignored. **Back up both files and the passwords somewhere private.** If the
upload key is lost, Play Console support has to reset it before the next update can be uploaded.
Enrol in Play App Signing when you create the app, so Google holds the app-signing key.

Rebuild the signed bundle with:

```
cd src-capacitor/android
./gradlew :app:bundleRelease
```

## Steps only you can do

1. Create a Google Play Console developer account (one-time fee, identity verification).
   Check Google's current rules for new personal accounts; they may require a closed test with
   testers before production access.
2. Create the app "bbnsplit" in Play Console, default language English (India) or your choice.
3. Upload `app-release.aab` to an internal testing track first.
4. Complete the store listing, data safety, content rating and target audience forms (below).
5. Publish the privacy policy at a public URL, then add that URL to the listing.

## Draft answers

**Privacy policy (draft).** bbnsplit does not collect, transmit or share personal data. Groups,
members, expenses, payments and activity are stored only on the device in a local database. The
app has no accounts, advertising, analytics or network features. Backups are created only when the
user chooses to export them, and the user decides where they are saved.

**Data safety.** No data collected. No data shared. Data is encrypted in transit: not applicable,
the app has no network use. Users can delete their data by uninstalling or by archiving and
deleting content in the app.

**Content rating.** No violence, no user-generated content shared with others, no location, no
purchases.

**Target audience.** Adults (18+). The app is not directed at children.

**Ads and in-app purchases.** None.

## Store assets still needed

- App icon: done. `docs/store/play-icon-512.png` (512 x 512). Launcher icons are in
  `src-capacitor/android/app/src/main/res/mipmap-*`, generated from `appicon.jpg` with the white
  squircle corners filled in, and the adaptive background is #22248F.
- Feature graphic, 1024 x 500 PNG.
- At least two phone screenshots, taken from a clean device with sample data, not the test
  groups used during development.

## Known gaps

- The dashboard archive report from testing (group still showing as Active) is not resolved; the
  database and detail screen show the archive correctly, so the exact steps are still needed.
- Test data on the emulator is not representative; do not use its screenshots for the listing.
- Play reviewers will want the privacy policy URL and an answer on how users restore backups; the
  restore screen explains that restores create new copies.
