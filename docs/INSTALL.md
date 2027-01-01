# Install and update

Current stable release: **v3.0.1** (versionCode 94), the first
stable release. Releases are stable-only from here.
It supersedes the public **v2.9.9-beta** (versionCode 80).
v2.9.9-beta has no updater, so v3.0.1 is installed manually
once over it. Future stable updates use More → Updates.
Android 8 or newer recommended; Android 5–7 best-effort. If the
app says the WebView is too old, update Android System WebView or
Chrome; your records are not touched by that message.

## Fresh install

1. Download `Class-Attendance-v3.0.1.apk` from the public
   GitHub stable release.
2. Verify the SHA-256 published with the release and in
   `update.json`; never trust a hash copied from anywhere else.
3. Open the APK and allow installs from your browser/Files app
   when Android asks.
4. Android may show the app's five updater permissions
   (INTERNET, ACCESS_NETWORK_STATE, RECEIVE_BOOT_COMPLETED, POST_NOTIFICATIONS and REQUEST_INSTALL_PACKAGES). Internet is used only by the native updater to
   check GitHub and download verified updates; no student
   records are sent, and marking/viewing/Excel work without
   internet.
5. First run: read the choices screen, allow update
   notifications if you want them, then create your semester,
   subjects and students, or tap Restore backup and choose a
   `.cabackup` file sent to you.

## Update

From v2.9.9-beta, save a `.cabackup` first (More → Backup →
Save backup), then install v3.0.1 **over** the existing app.
Never uninstall first: uninstall deletes on-device records. A
differently signed APK (for example a fork or a CI build) cannot
update an official install. Data, PIN and recovery carry across.

From v3.0.1 onward, More → Updates checks GitHub in the
background. Wi-Fi downloads automatically; mobile data asks
unless allowed. Before installing, the app saves and verifies a
backup in your chosen folder (or Downloads if none is chosen);
a failed verified backup blocks install. Android still asks for final confirmation.
Normal Later reminds in 3 days. Crucial updates cannot be
skipped, remind daily and keep their banner until installed —
but marking, viewing, backup and export are never blocked.
Automatic backup, if you enabled it, keeps today's verified
copy refreshed as records change, only in the folder you chose,
keeping the newest copy of the latest 7 days (manual backups
are never deleted); it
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
