# Class Attendance v3.0.1

**Mark. Export. Defend the record.**

First stable release. Releases are stable-only from here;
v2.9.9-beta was the public beta.

Built 20–27 December 2026: 8 calendar days, 70+ hours of
directing and phone testing, 97 builds, 270+ documented defects
hunted, about 1,300 automatic checks in one full run, and strict
external QA findings fixed and retested. The beta reached 50
downloads on its first day — downloads, not active users.

## Install once over the beta

v2.9.9-beta has no updater. Save a `.cabackup` first, then install
`Class-Attendance-v3.0.1.apk` **over** the existing app. Never
uninstall first, or records are deleted. Data, PIN and recovery
carry across.

## What is new

- Stable updates are built in: background GitHub checks without
  opening the app, notification, Today banner, dots on More and
  More → Updates, and a full Updates screen.
- First start asks: Allow turns normal update alerts on,
  Not now leaves them off. Either way crucial safety updates
  still check in the background, and saying no blocks nothing.
- Wi-Fi downloads automatically. Mobile data asks first unless
  you allow it. Progress, cancel and resume are supported.
- Normal updates offer Later only, with a reminder in 3 days.
  Crucial updates cannot be skipped, remind daily and keep their
  banner until installed — but marking, viewing, backup and
  export are never blocked.
- Before installing, the app saves and verifies a fresh backup in your
  chosen folder, or Downloads if none is chosen. A failed
  verified backup blocks install.
  Android still asks you to confirm the install.
- Downloads are verified before install. Bad files are deleted.
- First-start choices and What's new after update.
- Deleted lectures leave Attendance immediately and wait in
  More → Recently deleted until restored or deleted forever.
  Nothing is purged automatically.

## Privacy

Core marking, viewing, warnings, backup and Excel work without
internet. Records stay on the phone. Internet is used only by
the native updater for stable update checks/downloads from
GitHub; the WebView cannot network and no student names, rolls,
subjects, teachers or records are sent. Exactly five Android
permissions, all for the updater: INTERNET,
ACCESS_NETWORK_STATE, RECEIVE_BOOT_COMPLETED,
POST_NOTIFICATIONS and REQUEST_INSTALL_PACKAGES. No account, ads,
analytics or tracking in this release.

## Verify

- APK: `Class-Attendance-v3.0.1.apk`
- Size: 575,317 bytes. SHA-256: `46f20683da0f8605b04aeb93a88f5c15b2d71ee9400a328eed5de88b91807cc1` (also in `update.json`).
- Package: `com.spark.crattendance`
- Version: 3.0.1 (versionCode 97)
