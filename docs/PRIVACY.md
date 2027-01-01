# Privacy

Class Attendance v3.0.1 keeps core attendance on the phone.
This mirrors the in-app Privacy Policy (About).

- No account, analytics, ads, tracking, sync or server.
- Internet is used only by the native updater to check GitHub
  for stable releases and download the verified update file.
  No student names, rolls, subjects, teachers or records are
  sent. The WebView itself cannot network. Marking, viewing,
  warnings, backup and Excel work without internet.
- Exactly five Android permissions, all for the updater:
  INTERNET, ACCESS_NETWORK_STATE, RECEIVE_BOOT_COMPLETED, POST_NOTIFICATIONS and REQUEST_INSTALL_PACKAGES — internet and network state for the GitHub check/
  download (Wi-Fi auto-download, mobile data asks first),
  boot-completed to resume daily background checks after
  restart, notifications for update alerts, and install
  packages so Android can offer the verified update (Android
  still asks you to confirm every install). No storage,
  contacts, location or other permissions.
- Update checks run daily in the background, including while
  the app is closed. Normal update alerts can be turned off in
  More → Updates and normal updates offer Later only (reminder
  in 3 days, no skip); crucial safety updates still check in
  the background, cannot be skipped, remind daily and keep
  their banner until installed — but marking, viewing, backup
  and export are never blocked. Before an update installs,
  a fresh backup is saved to your chosen folder (or Downloads
  if none is chosen) and read back verified; a failed verified
  backup blocks install.
- Student records live in app-private storage on the phone, with
  an on-device safety mirror and rotating snapshots.
- Android cloud backup and device-to-device transfer exclude the
  records (`allowBackup="false"`, full-backup and data-extraction
  rules), so they are not copied off the phone by the system.
- No student records leave automatically. Apart from update
  checks/downloads, nothing leaves the phone automatically: no
  automatic upload and
  no automatic write to shared storage. Automatic backup writes
  one readback-verified copy a day only to a folder you chose,
  keeping the latest 7 automatic backups; pruning after
  verification touches only those automatic backups and manual
  backups are never deleted. Saving a backup to Downloads happens
  only when you explicitly tap it (Android 10+), manual backups
  are never pruned, and if Share app + backup cannot attach both
  files the backup is saved only in your chosen folder or you are
  asked — never silently written to Downloads. Data otherwise leaves only through actions you take:
  exporting Excel, saving a backup, or sharing a backup/app
  through the Android chooser.
  A folder you chose inside a sync app (for example a Drive
  folder) syncs by that app's rules, not by Class Attendance;
  there is no account sign-in inside this app.
- `.cabackup` backups contain student names, rolls, marks,
  subjects, timetable, calendar and settings in plain form. The
  format is not encryption. The edit PIN, recovery answer and
  their hashes are never included.
- The edit PIN, when set, gates finished lectures, recording a
  missed past lecture, and retroactive medical-leave or
  student-status changes. Today initial marking and creating a
  future cancelled lecture stay free; with no PIN set those
  actions are not PIN-gated. The PIN deters casual edits; it is
  not encryption.
- Excel exports contain exactly the records shown in the app for
  the chosen range; instructor cells are `P`/`A` and "Medical
  leave" is spelled in full. There is no hidden override.
- No usage analytics are collected in v3.0.1.
- Diagnostics (Copy diagnostics) contain version, Android/WebView
  version, counts, storage figures and recent in-app error
  messages with known student names, rolls and subject names
  scrubbed where recognised. Scrubbing cannot catch everything —
  read it before pasting anywhere. No marks, PIN, security answer
  or backup contents.
- In-app Report a bug / Suggest a feature selectors open a
  classified, prefilled GitHub issue for you to review and submit.
  Opening that link sends the prefilled text to GitHub in the URL
  when the page loads, before you submit; Copy prepared report
  avoids opening the link. Known names, rolls, subjects and
  instructors in your note are scrubbed first, but check before
  sharing. Included diagnostics are counts,
  app version and Android/WebView only, and can be toggled off.
  Security issues use a private GitHub advisory. There is no
  support email; general contact is LinkedIn. Never send student
  data, a `.cabackup`, real Excel records or your PIN/security
  answer through any channel.

Lost phone plus no off-phone backup means records are gone. That
is the honest trade of no-account on-phone storage; Save backup to
a chosen folder regularly.
