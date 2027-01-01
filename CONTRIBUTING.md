# Contributing

Thanks for looking. Class Attendance is deliberately narrow:
attendance records a class can defend, instructor Excel,
per-subject eligibility. Depth over scope.

## Ground rules

- **No student or teacher data** in issues, pull requests,
  screenshots or logs, and no backup/record data files in the
  repository. QA data is generated in memory with generic labels.
- **No secrets**: never commit keystores, passwords, `.env` files,
  backups or diagnostics.
- **Core works without internet.** Marking, viewing, warnings,
  backup and Excel must never require an account, a server or an
  update check. Internet is native-only: the built-in updater
  checks GitHub for stable releases and downloads the verified
  update file, sending no student records; the WebView cannot
  network. The app requests exactly five Android permissions, all
  for the updater: INTERNET, ACCESS_NETWORK_STATE, RECEIVE_BOOT_COMPLETED, POST_NOTIFICATIONS and REQUEST_INSTALL_PACKAGES. Any new permission or network use is
  a threat-model change: documented, privacy-reviewed, and
  approved before it is built.
- **Excel matches records.** No hidden overrides or special
  treatment for anyone, ever.
- **Atelligance is not AI.** Deterministic, explainable maths only;
  never market it as AI.
- Add only what a user could need, plus normal UX global apps
  have. What is stupid must not be there: guidance walls, duplicate
  titles/actions, giant repeated buttons, stacked switchers,
  native dialogs, decorative help.
- Feedback is classified: in-app selectors produce
  `[Category][Severity]` bug and `[Feature][Need]` feature issues.
  Triage by category/severity/screen/version pattern, not anecdote.
- A defect on one screen is a pattern: audit the pattern app-wide,
  fix the shared component, and say which screens you checked.

## Build cadence

Packaging is decided by need, to avoid compute waste. Releases
are stable-only from v3.0.1 (v2.9.9-beta was the public beta; it
has no updater, so v3.0.1 installs manually over it once). A
release candidate gets the full treatment once: signed APK,
staging tree, full QA and phone drill. After that,
default to direct source fixes plus lightweight targeted tests
only — no APK, no staging zip and no full QA run for every batch.
Package an APK only when one of these is true: an explicit
**Build** call, a 10-task milestone, a blocker / data-loss /
security fix, external QA needs a build, a phone verdict is
needed, or a release candidate is being cut.

No preview cards or preview edits. The loop is direct:
source -> signed APK -> phone screenshots/video verdict. A build
is not approved or finished until the phone verdict passes.

## Before a pull request

```sh
cd qa && npm install && npm test && npm run final && npm run viewer && npm run updater && cd ..
./build.sh
```

For a targeted fix, run the lightweight targeted tests for the
area you touched. The full QA suites plus an unsigned build are
required at the packaging points in the cadence above (explicit
Build, 10-task milestone, blocker/data/security, external QA,
phone verdict, release candidate) — not for every batch. When
they run, both suites must pass against the bundled asset, and the
unsigned build must declare exactly the five updater permissions
(INTERNET, ACCESS_NETWORK_STATE, RECEIVE_BOOT_COMPLETED, POST_NOTIFICATIONS and REQUEST_INSTALL_PACKAGES) and nothing else, unless the change is an explicitly
approved permission change with updated privacy docs. Describe phone testing honestly: automated QA does not prove
touch, share intents, folder pickers or haptics. Every blocker fix
needs a regression test that fails on the old behaviour.

## License of contributions

Contributions are accepted under GPL-3.0-only, inbound = outbound.
There is no CLA and no closed relicensing. As project policy — not
a GPL requirement — forks are asked to rename, use their own
application ID and signing key, and not imply official status or
any university endorsement. Class Attendance is an independent
maker project: no university name, logo or endorsement anywhere in
code, docs or art; generic university/CR workflow words only. See
[NOTICE.md](NOTICE.md).
