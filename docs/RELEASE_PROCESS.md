# Release process

## Build cadence

Packaging is decided by need, to avoid compute waste. A
Attendance Viewer milestone (v2.9.9-beta, the current
candidate superseding v2.9.5-beta and earlier; v2.8.29-beta
fixed the external-QA backfill PIN gap). Release gate: only
serious issues block (data loss/corruption, security/privacy,
crash/dead core Mark/View/Export, backup/restore/PIN failure,
wrong attendance/Excel counts); small cosmetic/minor UX ships
to a post-release backlog — no perfection loop
gets the full treatment once: signed APK, staging tree, full QA
and phone drill. Future work defaults
to direct source fixes plus lightweight targeted tests only — no
APK, no staging zip and no full QA run for every batch. Package
only on an explicit **Build** call, a 10-task milestone, a
blocker / data-loss / security fix, external QA needing a build,
a phone verdict being needed, or a release candidate. No preview
cards or preview edits: source -> signed APK -> phone
screenshots/video verdict.

1. Package the candidate APK locally with the release key. Signing
   keys and passwords never enter the repository or CI.
2. QA on the extracted APK asset: `qa` harness + final suite,
   Excel compatibility checks, manifest permission check.
3. Phone drill on a real device: install-over keeping data/PIN,
   marking, Save/Share backup, restore, Excel open, dark mode and
   large font. Automated QA alone never declares a build ready.
4. Update README status, CHANGELOG, `docs/INSTALL.md`,
   `docs/PRIVACY.md`/`docs/TERMS.md` alignment with in-app trust
   pages, SUPPORT/SECURITY, issue templates, and the release
   notes + `update.json` draft under `release/`. In-app What's
   new notes and the changelog entry must agree.
5. Secret/data scan the exact tree to be pushed: no keystore,
   passwords, `.env`, real student data, backups, diagnostics,
   APKs, caches or personal screenshots.
6. Tag `vX.Y.Z-beta`, publish a GitHub **pre-release** for betas
   with the signed APK, its SHA-256, `update.json`, and honest
   notes: what changed, what is still unproven, install-over and
   backup-first instructions.
7. Release-freeze builds take no new scope after packaging except
   blocker, data-loss or security fixes. Classified feedback
   (category/severity/screen/version) is triaged by pattern; a
   verified data-loss bug warns/withdraws the affected release,
   gets a regression test and a public incident note. Usage claims
   cite only GitHub download counts, pilot confirmations and
   classified feedback. Post-release roadmap items (opt-in updater,
   notifications, manual anonymous usage
   snapshot, easter eggs) each need a threat-model and privacy-doc
   update before they ship; none is in v2.9.9-beta.
8. Beta naming stays until a declared stable release. versionCode
   increases monotonically and never resets; the signing key never
   changes for official updates.

Repository hardening expected before public push: two-factor
authentication with offline recovery codes, branch protection on
`main`, secret scanning / push protection, Dependabot, and
read-only default Actions permissions.

## Repo-ready snapshot push (no push yet)

Private repo `RealMuhammadHammad/class-attendance` currently sits at head
`1b4ad31` (README-only, 2 commits). The GitHub connector snapshot push
(`push_files`) supports UTF-8 text files only — no binaries, deletions,
history rewrites, or tags. Staging is therefore kept pushable as one
snapshot:

- Every staging file is UTF-8 text. Launcher icons are vector/adaptive
  XML source (`drawable/ic_launcher_foreground.xml`,
  `mipmap-anydpi-v26/`); `build.sh` generates the pre-API-26 mipmap PNGs
  into `build/gen-res` at package time, and generated PNGs are
  gitignored — no binary files in the repo.
- No `.cabackup` or other record-data files are staged. QA suites
  generate deterministic synthetic data in memory
  (`qa/synthetic-fixtures.js`); local manual-test backups stay
  outside the repository and are gitignored.
- Snapshot must stay under 16 MiB and 2,000 files; the exact manifest
  path list is generated and approved before any push (see the release
  gate below). Anything binary that ever becomes necessary goes through
  manual/browser upload as an isolated fallback list, never the snapshot.

### Repository settings checklist (maintainer taps, before going public)

- [ ] Two-factor authentication on, recovery codes stored offline.
- [ ] Branch protection on `main`: require pull request + status checks,
      no force pushes, no deletions.
- [ ] Secret scanning and push protection enabled.
- [ ] Actions workflow permissions read-only (CI builds unsigned only;
      signing material never enters GitHub).
- [ ] Labels created to match classified feedback: `bug`, `feature`,
      `security`, `data-loss`, `blocker`, plus category/severity labels
      used by the in-app selectors; issue templates + config contact
      links (GitHub support, LinkedIn general, no email) verified live.
- [ ] Repository stays private until strict re-audit passes, the phone
      drill passes, and the exact snapshot file list is approved.
- [ ] Public visibility flip only after that gate; the README-only
      history it exposes is clean.
- [ ] Prerelease `v2.9.9-beta`: tag + signed APK + SHA-256 +
      `update.json` uploaded via manual/browser asset route (the
      connector cannot create tags/releases or upload binary assets).
      Release notes stay honest-beta; usage claims afterwards come only
      from GitHub download counts, pilot confirmations, and classified
      feedback — never invented active-user numbers.
