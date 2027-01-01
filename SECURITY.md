# Security policy

## Supported versions

The latest stable release is supported. v2.9.9-beta was the
public beta and is superseded by v3.0.1; older betas are not
supported. Beta users install v3.0.1 manually once over the
beta (it has no updater); stable updates then arrive in
More → Updates.

## Reporting

For anything involving student-data exposure, backup/share leaks,
signing, or silent data loss, please report privately first via a
GitHub security advisory on this repository (Security tab), not a
public issue. Include app version, Android version, and steps with
dummy data only — never attach a real backup, roster or screenshot
with student records.

## Security model, honestly

- v3.0.1 requests exactly five Android permissions for the
  native updater: INTERNET, ACCESS_NETWORK_STATE,
  RECEIVE_BOOT_COMPLETED, POST_NOTIFICATIONS and
  REQUEST_INSTALL_PACKAGES. No account, analytics or server.
  The WebView cannot network; only native code checks GitHub
  stable releases and downloads the verified update file.
  Checks run daily in the background, including while the app
  is closed, and resume after reboot. Normal alerts can be
  turned off and normal updates offer Later only (reminder in
  3 days, no skip); crucial safety updates still check in the
  background, cannot be skipped, remind daily and keep their
  banner until installed — but marking, viewing, backup and
  export are never blocked. Wi-Fi downloads
  automatically; mobile data asks first unless allowed.
- Update trust does not rely on GitHub alone: package, newer
  versionCode, exact size, SHA-256, pinned signing certificate,
  minSdk and permission allowlist are verified before Android's
  installer opens. Bad files are deleted. A verified backup in
  the chosen folder is required before install.
- Records are stored app-private on the device. Android cloud
  backup and device-to-device transfer exclude them
  (`allowBackup="false"`, full-backup and data-extraction rules).
- No student records are uploaded. Update checks send no names,
  rolls, subjects, teachers or marks. Nothing else is uploaded
  automatically and nothing is written to
  shared storage automatically. Automatic backup goes only to a
  folder the user chose; saving to Downloads is a manual,
  explicit tap (Android 10+), automatic pruning touches only
  automatic backups — never manual ones — and the Share app +
  backup chooser-failure fallback saves only into the chosen
  folder or asks, never silently to Downloads.
- Safety snapshots fail closed: if a snapshot cannot be written,
  the destructive action stops. The safety mirror is never
  overwritten by stale data under storage failure.
- Restore enforces size/record-count caps before replacing
  anything; oversized or hostile backups are rejected with a
  specific reason that leaks no record values, and change nothing.
  Restoring cannot reset the edit-PIN attempt throttle.
- Retroactive medical-leave/status changes affecting finished
  lectures require the edit PIN and are change-logged, like any
  finished-lecture edit. Future-dated lectures never count as
  held.
- `.cabackup` backups are **not encrypted**. The format stops
  casual opening and accidental edits; anyone technical with the
  file can read the records inside. Keep backups private and send
  them only to a trusted person/device.
- The edit PIN and security question are anti-tampering deterrents
  for finished lectures, not encryption. PIN/recovery material is
  never included in backups or exports.
- Share intents grant read access only to the app the user picks
  in the Android chooser, for exactly the shared files.
- Official releases are signed with the maintainer's release key.
  Verify the published SHA-256. Signing keys never enter CI;
  CI artifacts are unsigned and must not be distributed as
  releases.
- The backup checksum detects corruption and casual edits; it is
  not a cryptographic signature.
- Support diagnostics contain counts, app version and
  Android/WebView only — no student names, rolls, marks, recent
  errors or device model. In-app bug/feature reports open a
  prefilled GitHub issue for the user to review; opening the link
  sends the prefilled text to GitHub in the URL on page load,
  before submit, and known record values in free text are
  scrubbed first. Copy prepared report avoids the link. There is
  no support email; general contact is
  LinkedIn, and student data must never be sent there either.

## Data-loss ownership

App-caused data loss is the maker's bug to own: investigate,
warn or withdraw the affected release if needed, help recovery
from an existing `.cabackup`, snapshot or mirror where possible,
fix the root cause, add a regression test, and disclose honestly
in What's new and the release notes. A verified app bug is never
blamed on the user. Records never backed up, a lost/reset phone
without an off-phone backup, user-deleted data, a backup sent to
the wrong recipient, and a forgotten PIN plus security answer
cannot be recreated. Redress is acknowledgement, recovery help,
priority fix and public incident note — no monetary compensation,
eligibility, teacher decision or record recreation is promised
for this free GPL app.
