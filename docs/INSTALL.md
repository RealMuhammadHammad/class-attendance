# Install and update

Current candidate: **v2.9.9-beta** (versionCode 80),
Attendance Viewer polish candidate superseding
v2.9.8-beta, v2.9.7-beta, v2.9.6-beta, v2.9.5-beta, v2.9.4-beta, v2.9.3-beta, v2.9.2-beta, v2.9.1-beta, v2.9.0-beta, v2.8.29-beta,
v2.8.28-beta, v2.8.27-beta, v2.8.26-beta, v2.8.25-beta and
the NO-GO v2.8.24-beta (see
[QA_AUDIT-v2.8.24.md](QA_AUDIT-v2.8.24.md)). No pre-release is
published yet; the download steps below apply once it exists.
Android 8 or newer recommended; Android 5–7 best-effort. If the
app says the WebView is too old, update Android System WebView or
Chrome; your records are not touched by that message.

## Fresh install

1. Download `Class-Attendance-v2.9.9-beta.apk` (505,527 bytes)
   from the GitHub pre-release (once published).
2. Verify SHA-256: `27a9f17ac8ce55501e365d335a6f04ec13e88031e3ead3cba7f773f96cc67988`
   (also published with the release; never trust a hash copied
   from anywhere else).
3. Open the APK and allow installs from your browser/Files app
   when Android asks.
4. First run: create your semester, subjects and students, or tap
   Restore backup and choose a `.cabackup` file sent to you.

## Update

Save a `.cabackup` first (More → Backup → Save backup), then
install the new APK **over** the existing app. Never uninstall
first: uninstall deletes on-device records. A differently signed
APK (for example a fork or a CI build) cannot update an official
install. There is no in-app updater in v2.9.9-beta — updating is
this manual install-over, and your data, PIN and recovery carry
across. Automatic backup, if you enabled it, writes one verified
copy a day only to the folder you chose, keeping the latest
7 automatic backups (manual backups are never deleted); it
never writes to Downloads on its own. Its status, including
failures, shows in More → Backup. If
Share app + backup cannot attach both files, the backup is saved
only in that chosen folder or you are asked what to do — it is
never silently written to Downloads.

## Move to another phone

Old phone: More → Utilities → Share app + backup, send to a
trusted device. New phone: install the APK, tap Restore backup,
choose the `.cabackup`, check the counts, set your own edit PIN
and security question, then delete the transfer copy.
