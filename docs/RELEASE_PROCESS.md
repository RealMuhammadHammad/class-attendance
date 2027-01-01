# Release process

## Build cadence

Packaging is decided by need, to avoid compute waste. The
repository is public and releases are stable-only from v3.0.1
(the first stable release, superseding the public v2.9.9-beta;
the beta has no updater, so v3.0.1 is a manual install-over
once, and stable updates then arrive in More → Updates).
Release gate: only serious issues block (data
loss/corruption, security/privacy, crash/dead core
Mark/View/Export, backup/restore/PIN failure, wrong
attendance/Excel counts, updater verification/backup-gate
failure); small cosmetic/minor UX goes to a post-release
backlog — no perfection loop. A release candidate gets the
full treatment once: signed APK, staging tree, full QA and
phone drill. Future work defaults
to direct source fixes plus lightweight targeted tests only — no
APK, no staging zip and no full QA run for every batch. Package
only on an explicit **Build** call, a 10-task milestone, a
blocker / data-loss / security fix, external QA needing a build,
a phone verdict being needed, or a release candidate. No preview
cards or preview edits: source -> signed APK -> phone
screenshots/video verdict.

1. Package the candidate APK locally with the release key. Signing
   keys and passwords never enter the repository or CI.
2. QA on the extracted APK asset: the permanent regression gate
   (`npm run gate:all` in `qa/` — golden migration shapes, exact
   counts/Excel totals, PIN/recovery preservation, updater
   hostile states, permission/cert/version/hash, defect registry
   and frozen-surface checks, plus the test, final, viewer,
   updater, backfill and phone suites invoked with pass-count
   floors) and `npm run gate:release` before publish, plus the
   native updater policy checks, Excel compatibility checks, and the
   manifest permission check — exactly five updater permissions
   (INTERNET, ACCESS_NETWORK_STATE, RECEIVE_BOOT_COMPLETED,
   POST_NOTIFICATIONS, REQUEST_INSTALL_PACKAGES), nothing else.
   Internet stays native-updater-only (GitHub stable
   checks/downloads, no student records sent; the WebView
   cannot network).
3. Phone drill on a real device: install-over keeping data/PIN,
   marking, Save/Share backup, restore, Excel open, dark mode,
   large font, and the updater end to end — daily background
   check while closed and after reboot, notification/Today
   banner/More dot, Wi-Fi auto-download, mobile-data ask,
   normal Later (3 days, no skip) with alerts off, crucial
   daily reminder, banner persists, marking never blocked,
   verified-backup gate using Downloads with no folder and blocking install on a
   failed backup, and Android's install confirmation.
   Automated QA alone never declares a build ready.
4. Update README status, CHANGELOG, `docs/INSTALL.md`,
   `docs/PRIVACY.md`/`docs/TERMS.md` alignment with in-app trust
   pages, SUPPORT/SECURITY, issue templates, and the release
   notes + `update.json` draft under `release/`. In-app What's
   new notes and the changelog entry must agree.
5. Secret/data scan the exact tree to be pushed: no keystore,
   passwords, `.env`, real student data, backups, diagnostics,
   APKs, caches or personal screenshots.
6. Tag `vX.Y.Z`, publish a GitHub **stable release** (never a
   pre-release) with the signed APK, its SHA-256, `update.json`,
   and honest notes: what changed, what is still unproven,
   install-over and backup-first instructions. `update.json`
   must match the APK filename, versionName, versionCode,
   sizeBytes and SHA-256 exactly; `crucial` is false unless the
   release is a declared crucial safety update.
7. Release-freeze builds take no new scope after packaging except
   blocker, data-loss or security fixes. Classified feedback
   (category/severity/screen/version) is triaged by pattern; a
   verified data-loss bug warns/withdraws the affected release,
   gets a regression test and a public incident note. Usage claims
   cite only GitHub download counts, pilot confirmations and
   classified feedback. Anonymous usage counts are not in
   v3.0.1 and need their own threat-model/privacy update and
   explicit opt-in before shipping.
8. Stable-only naming from v3.0.1: no beta suffix, no beta
   channel, updater checks stable releases only. versionCode
   increases monotonically and never resets; the signing key
   never changes for official updates.

Repository hardening stays on for the public repository:
two-factor authentication with offline recovery codes, branch
protection on `main`, secret scanning / push protection,
Dependabot, and read-only default Actions permissions.

## Public stable release checklist

The repository `RealMuhammadHammad/class-attendance` is public.
v2.9.9-beta was published as the public beta (pre-release);
from v3.0.1 every release is a public **stable** release —
never a pre-release, no beta suffix, no beta channel. The
in-app updater checks stable releases only, in the background
daily (including while the app is closed), and sends no
student records.

- [ ] Regression gate green: `npm run gate:all` and
      `npm run gate:release` both pass on the exact candidate
      tree (all suites at/above their floors, native policy
      checks run, screenshot baseline complete and recorded from
      real phone captures with synthetic dummy data). A missing,
      skipped or red gate **blocks publish** — no exceptions, no
      "known issue" shipping past a red gate.
- [ ] Frozen surface honoured (see `docs/REGRESSION_GATE.md`):
      approved screens/flows/tokens/copy were locked/read-only
      unless planned; the builder touched only the planned
      defect/feature scope and listed every frozen area touched
      with why, proven by regression and screenshot diffs
      (`--touches` declaration validated). Any unplanned
      drive-by refactor or polish **blocks publish** until
      reverted or formally planned and re-proven.
- [ ] Phone drill passed on a real device (step 3) on the exact
      signed APK being published; automated gate green alone
      never declares a build ready.

- [ ] Exact tree secret/data scanned (step 5) and approved;
      every file UTF-8 text (launcher icons are vector/adaptive
      XML; `build.sh` generates pre-API-26 mipmap PNGs at package
      time, gitignored). No `.cabackup` or record-data files:
      QA generates deterministic synthetic data in memory, and
      local manual-test backups stay outside the repository.
- [ ] README status, CHANGELOG, INSTALL/PRIVACY/TERMS,
      SECURITY/SUPPORT, issue/PR templates and the release-notes
      draft all describe the same release: tagline
      *Mark. Export. Defend the record.*, exactly five updater
      permissions, internet native-only, records not sent,
      background/crucial/backup-gate behaviour, and fork
      renaming as project policy — not a GPL requirement.
- [ ] Manifest reviewed by hand for this release: the updater
      acceptance rules (defect 96) allow added components and
      native libraries in a future update without an
      `exported` check, so every new/changed component's
      `android:exported` value and intent filters are reviewed
      here before publishing. The looser rules only protect
      phones once they have a build containing them — the
      first release after any acceptance change is a normal
      update, never crucial.
      Known future-lockout edges (strict QA 27 Dec, backlog by
      design): a permission outside the fixed allowlist, key
      rotation or multiple signers are refused forever; candidate
      ordering is by versionName; only the first 20 releases are
      considered; a tripping release retries daily with no
      fallback. Mitigation is this hand review every release —
      never add a permission/component/crucial flag casually.
- [ ] Tag `vX.Y.Z` and publish the stable release with the
      signed APK, its SHA-256 and `update.json` as assets.
      `update.json` filename, versionName, versionCode,
      sizeBytes and SHA-256 match the exact APK being
      published; `crucial` is true only for a declared crucial
      safety update. Hashes are regenerated for the final APK
      at publish time, never copied from an earlier candidate.
- [ ] Release notes stay honest: what changed, what is still
      unproven, backup-first install-over instructions, and
      (for v3.0.1) the one manual install over v2.9.9-beta.
      Usage claims afterwards come only from GitHub download
      counts, pilot confirmations, and classified feedback —
      never invented active-user numbers.
- [ ] Repository settings verified live: two-factor
      authentication, branch protection on `main` (pull request
      + status checks, no force pushes/deletions), secret
      scanning and push protection, read-only Actions
      permissions (CI unsigned only; signing material never
      enters GitHub), labels matching classified feedback, and
      issue-template contact links (GitHub support, LinkedIn
      general, no email).
