package com.spark.crattendance;

/** Pure JVM checks for updater policy. Compile with UpdatePolicy.java. */
public class UpdatePolicyCheck {
    private static int pass = 0, fail = 0;
    private static final String SHA =
            "0123456789abcdef0123456789abcdef"
                    + "0123456789abcdef0123456789abcdef";

    private static void check(String name, boolean actual, boolean expected) {
        if (actual == expected) {
            pass++;
            System.out.println("PASS " + name);
        } else {
            fail++;
            System.out.println("FAIL " + name + " expected=" + expected
                    + " actual=" + actual);
        }
    }

    private static void check(String name, long actual, long expected) {
        if (actual == expected) {
            pass++;
            System.out.println("PASS " + name);
        } else {
            fail++;
            System.out.println("FAIL " + name + " expected=" + expected
                    + " actual=" + actual);
        }
    }

    public static void main(String[] args) {
        long now = 1_800_000_000_000L;
        long day = UpdatePolicy.DAY_MS;

        check("stable version", UpdatePolicy.isStableVersion("3.0.0"), true);
        check("beta rejected", UpdatePolicy.isStableVersion("3.0.0-beta"), false);
        check("stable tag", UpdatePolicy.isStableTag("v3.0.1"), true);
        check("beta tag rejected", UpdatePolicy.isStableTag("v3.0.1-beta"), false);
        check("version newer",
                UpdatePolicy.compareStableVersions("3.0.1", "3.0.0"), 1);
        check("version older",
                UpdatePolicy.compareStableVersions("2.9.9", "3.0.0"), -1);
        check("version invalid",
                UpdatePolicy.compareStableVersions("3.0", "3.0.0"),
                Integer.MIN_VALUE);

        check("normal alert default",
                UpdatePolicy.alertVisible(true, false, true, 0, now), true);
        check("normal alert off",
                UpdatePolicy.alertVisible(true, false, false, 0, now), false);
        check("crucial visible when normal off",
                UpdatePolicy.alertVisible(true, true, false, now + day, now), true);
        check("later hides normal",
                UpdatePolicy.alertVisible(true, false, true, now + 1, now), false);
        check("later expiry shows normal",
                UpdatePolicy.alertVisible(true, false, true, now, now), true);
        check("normal reminder first",
                UpdatePolicy.reminderDue(true, false, true, 0, 0, now), true);
        check("normal reminder not daily",
                UpdatePolicy.reminderDue(true, false, true, 0, now - day, now), false);
        check("normal reminder after 3 days",
                UpdatePolicy.reminderDue(true, false, true, 0, now - 3 * day, now), true);
        check("crucial reminder daily",
                UpdatePolicy.reminderDue(true, true, false, 0, now - day, now), true);
        check("crucial reminder not hourly",
                UpdatePolicy.reminderDue(true, true, false, 0, now - 3600000L, now), false);

        check("100 crucial alert always visible day 10",
                UpdatePolicy.alertVisible(true, true, false, 0,
                        now + 10 * day), true);
        check("100 crucial reminder still daily day 10",
                UpdatePolicy.reminderDue(true, true, false, 0,
                        now + 9 * day, now + 10 * day), true);

        check("offline waits",
                UpdatePolicy.downloadDecision(UpdatePolicy.NETWORK_NONE,
                        false, true, false),
                UpdatePolicy.DOWNLOAD_WAIT);
        check("wifi auto",
                UpdatePolicy.downloadDecision(UpdatePolicy.NETWORK_WIFI,
                        false, false, false),
                UpdatePolicy.DOWNLOAD_NOW);
        check("metered wifi asks",
                UpdatePolicy.downloadDecision(UpdatePolicy.NETWORK_WIFI,
                        true, false, false),
                UpdatePolicy.DOWNLOAD_ASK_MOBILE);
        check("mobile asks",
                UpdatePolicy.downloadDecision(UpdatePolicy.NETWORK_MOBILE,
                        true, false, false),
                UpdatePolicy.DOWNLOAD_ASK_MOBILE);
        check("mobile allowed",
                UpdatePolicy.downloadDecision(UpdatePolicy.NETWORK_MOBILE,
                        true, true, false),
                UpdatePolicy.DOWNLOAD_NOW);
        check("94 wifi tap handed to mobile asks first",
                UpdatePolicy.downloadDecision(UpdatePolicy.NETWORK_MOBILE,
                        true, false, true),
                UpdatePolicy.DOWNLOAD_ASK_MOBILE);
        check("94 tap already on mobile consents",
                UpdatePolicy.downloadDecision(UpdatePolicy.NETWORK_MOBILE,
                        true, false, false, true, true),
                UpdatePolicy.DOWNLOAD_NOW);
        check("94 wifi tap handover pauses for ask",
                UpdatePolicy.handoverPause(UpdatePolicy.NETWORK_MOBILE,
                        true, false, false, true, false), true);

        String[] allowed = {
                "android.permission.INTERNET",
                "android.permission.ACCESS_NETWORK_STATE",
                "android.permission.RECEIVE_BOOT_COMPLETED",
                "android.permission.POST_NOTIFICATIONS",
                "android.permission.REQUEST_INSTALL_PACKAGES"};
        check("96 archive: current five permissions", UpdatePolicy.permissionsAllowed(allowed), true);
        check("96 dangerous permission rejected",
                UpdatePolicy.permissionsAllowed(new String[]{
                        "android.permission.INTERNET",
                        "android.permission.READ_CONTACTS"}), false);
        check("96 null permissions rejected",
                UpdatePolicy.permissionsAllowed(null), false);

        check("metadata url", UpdatePolicy.isMetadataUrl(
                "https://api.github.com/repos/RealMuhammadHammad/class-attendance/releases?per_page=20"), true);
        check("metadata http rejected", UpdatePolicy.isMetadataUrl(
                "http://api.github.com/repos/RealMuhammadHammad/class-attendance/releases"), false);
        check("metadata other repo rejected", UpdatePolicy.isMetadataUrl(
                "https://api.github.com/repos/example/class-attendance/releases"), false);
        check("asset url", UpdatePolicy.isReleaseAssetUrl(
                "https://github.com/RealMuhammadHammad/class-attendance/releases/download/v3.0.1/Class-Attendance-v3.0.1.apk",
                "Class-Attendance-v3.0.1.apk"), true);
        check("asset wrong name rejected", UpdatePolicy.isReleaseAssetUrl(
                "https://github.com/RealMuhammadHammad/class-attendance/releases/download/v3.0.1/other.apk",
                "Class-Attendance-v3.0.1.apk"), false);
        check("redirect github assets", UpdatePolicy.isRedirectUrl(
                "https://release-assets.githubusercontent.com/file?sig=abc"), true);
        check("redirect evil rejected", UpdatePolicy.isRedirectUrl(
                "https://example.com/file"), false);
        check("redirect userinfo rejected", UpdatePolicy.isRedirectUrl(
                "https://github.com@example.com/file"), false);
        check("redirect port rejected", UpdatePolicy.isRedirectUrl(
                "https://github.com:8443/file"), false);

        check("metadata matches", UpdatePolicy.metadataMatches(
                "v3.0.1", false, false, "3.0.1", 82, 81,
                "Class-Attendance-v3.0.1.apk", 600000, SHA, 21, 34), true);
        check("metadata draft rejected", UpdatePolicy.metadataMatches(
                "v3.0.1", true, false, "3.0.1", 82, 81,
                "Class-Attendance-v3.0.1.apk", 600000, SHA, 21, 34), false);
        check("metadata prerelease rejected", UpdatePolicy.metadataMatches(
                "v3.0.1", false, true, "3.0.1", 82, 81,
                "Class-Attendance-v3.0.1.apk", 600000, SHA, 21, 34), false);
        check("metadata downgrade rejected", UpdatePolicy.metadataMatches(
                "v3.0.1", false, false, "3.0.1", 81, 81,
                "Class-Attendance-v3.0.1.apk", 600000, SHA, 21, 34), false);
        check("metadata bad size rejected", UpdatePolicy.metadataMatches(
                "v3.0.1", false, false, "3.0.1", 82, 81,
                "Class-Attendance-v3.0.1.apk", 10, SHA, 21, 34), false);
        check("metadata bad sha rejected", UpdatePolicy.metadataMatches(
                "v3.0.1", false, false, "3.0.1", 82, 81,
                "Class-Attendance-v3.0.1.apk", 600000, "bad", 21, 34), false);
        check("metadata minSdk rejected", UpdatePolicy.metadataMatches(
                "v3.0.1", false, false, "3.0.1", 82, 81,
                "Class-Attendance-v3.0.1.apk", 600000, SHA, 35, 34), false);

        String cert = UpdatePolicy.PINNED_CERT_SHA256;
        check("archive matches", UpdatePolicy.archiveMatches(
                UpdatePolicy.PACKAGE_NAME, "3.0.1", 82, 82, 81,
                21, 34, allowed, cert, cert), true);
        check("archive wrong package rejected", UpdatePolicy.archiveMatches(
                "com.example.other", "3.0.1", 82, 82, 81,
                21, 34, allowed, cert, cert), false);
        check("archive downgrade rejected", UpdatePolicy.archiveMatches(
                UpdatePolicy.PACKAGE_NAME, "3.0.1", 81, 81, 81,
                21, 34, allowed, cert, cert), false);
        check("archive extra permission rejected", UpdatePolicy.archiveMatches(
                UpdatePolicy.PACKAGE_NAME, "3.0.1", 82, 82, 81,
                21, 34, new String[]{"android.permission.CAMERA"},
                cert, cert), false);
        check("archive wrong cert rejected", UpdatePolicy.archiveMatches(
                UpdatePolicy.PACKAGE_NAME, "3.0.1", 82, 82, 81,
                21, 34, allowed, SHA, cert), false);
        check("archive installed cert mismatch rejected",
                UpdatePolicy.archiveMatches(
                        UpdatePolicy.PACKAGE_NAME, "3.0.1", 82, 82, 81,
                        21, 34, allowed, cert, SHA), false);


        /* ---- Strict-QA v3 round: named regression per fix ---- */
        long hour = 3600000L;

        // B1: ETag only after full parse + update.json validation.
        check("B1 etag stored after full validation",
                UpdatePolicy.etagStoreAllowed(true, true, false, false), true);
        check("B1 etag not stored before parse",
                UpdatePolicy.etagStoreAllowed(false, true, false, false), false);
        check("B1 etag not stored before update.json validation",
                UpdatePolicy.etagStoreAllowed(true, false, false, false), false);
        check("B1 etag not stored on transient failure",
                UpdatePolicy.etagStoreAllowed(true, true, true, false), false);
        check("B1 etag not stored broken newer no fallback",
                UpdatePolicy.etagStoreAllowed(true, true, false, true), false);
        check("B1 manual check bypasses etag",
                UpdatePolicy.etagSendAllowed(true, true, true, true), false);
        check("B1 etag mode mismatch refetches",
                UpdatePolicy.etagSendAllowed(false, false, true, true), false);
        check("B1 etag installed mismatch refetches",
                UpdatePolicy.etagSendAllowed(false, true, false, true), false);
        check("B1 etag outcome not represented refetches",
                UpdatePolicy.etagSendAllowed(false, true, true, false), false);
        check("B1 304 with available consistent",
                UpdatePolicy.etag304Consistent(true, false), true);
        check("B1 304 validated no-candidate consistent",
                UpdatePolicy.etag304Consistent(false, true), true);
        check("B1 304 inconsistent state refetches",
                UpdatePolicy.etag304Consistent(false, false), false);

        // B2: job not starved, reschedule never interrupts, due check.
        check("B2 daily job kept when pending (no period reset)",
                UpdatePolicy.dailyJobDecision(true, true),
                UpdatePolicy.JOB_KEEP_EXISTING);
        check("B2 daily job scheduled when missing",
                UpdatePolicy.dailyJobDecision(true, false),
                UpdatePolicy.JOB_SCHEDULE);
        check("B2 daily job cancelled before first start",
                UpdatePolicy.dailyJobDecision(false, true),
                UpdatePolicy.JOB_CANCEL);
        check("B2 soon job deferred over active download",
                UpdatePolicy.soonJobDecision(true, false, true),
                UpdatePolicy.JOB_DEFER_BUSY);
        check("B2 background job reschedules instead of interrupting",
                UpdatePolicy.backgroundJobReschedule(true), true);
        check("B2 app-open check due after a day elapsed",
                UpdatePolicy.checkDue(now - day, 1000, 7,
                        now, 1000 + day, 7), true);
        check("B2 app-open check not due same day",
                UpdatePolicy.checkDue(now - hour, 1000, 7,
                        now, 1000 + hour, 7), false);
        check("B2 check due despite wall clock moved back",
                UpdatePolicy.checkDue(now, 1000, 7,
                        now - 7 * day, 1000 + day, 7), true);
        check("B2 first ever check due",
                UpdatePolicy.checkDue(0, 0, -1, now, 5000, 7), true);

        // B3: stale-state reconcile after death/reboot/force-stop.
        check("B3 stale downloading reconciles to paused",
                "paused".equals(UpdatePolicy.reconcileStatus(
                        "downloading", false, true, false,
                        100, 1000, false)), true);
        check("B3 stale checking reconciles to available",
                "available".equals(UpdatePolicy.reconcileStatus(
                        "checking", false, true, false,
                        0, 1000, false)), true);
        check("B3 stale installing with ready file reconciles ready",
                "ready".equals(UpdatePolicy.reconcileStatus(
                        "installing", false, true, true,
                        0, 1000, false)), true);
        check("B3 completed install reconciles up-to-date",
                "up-to-date".equals(UpdatePolicy.reconcileStatus(
                        "installing", false, true, true,
                        0, 1000, true)), true);
        check("B3 invalid ready file never stays ready",
                "paused".equals(UpdatePolicy.reconcileStatus(
                        "ready", false, true, false,
                        100, 1000, false)), true);
        check("B3 stale checking without update reconciles idle",
                "idle".equals(UpdatePolicy.reconcileStatus(
                        "checking", false, false, false,
                        0, 0, false)), true);
        check("B3 live operation status untouched",
                "downloading".equals(UpdatePolicy.reconcileStatus(
                        "downloading", true, true, false,
                        100, 1000, false)), true);
        check("B3 backup-required survives reconcile with ready file",
                "backup-required".equals(UpdatePolicy.reconcileStatus(
                        "backup-required", false, true, true,
                        0, 1000, false)), true);

        // B4: complete partial / 416 verify-rename or reset.
        check("B4 complete partial verifies and renames",
                UpdatePolicy.rangeDecision(1000, 1000, 416, 1000),
                UpdatePolicy.RANGE_COMPLETE_VERIFY);
        check("B4 416 short partial resets",
                UpdatePolicy.rangeDecision(400, 1000, 416, 1000),
                UpdatePolicy.RANGE_RESET);
        check("B4 exact resume range accepted",
                UpdatePolicy.rangeDecision(400, 1000, 206, 1000),
                UpdatePolicy.RANGE_RESUME);
        check("B4 lying range total resets",
                UpdatePolicy.rangeDecision(400, 1000, 206, 999),
                UpdatePolicy.RANGE_RESET);
        check("B4 server ignoring range restarts clean",
                UpdatePolicy.rangeDecision(400, 1000, 200, -1),
                UpdatePolicy.RANGE_RESTART);
        check("B4 oversize partial resets",
                UpdatePolicy.rangeDecision(1001, 1000, 206, 1000),
                UpdatePolicy.RANGE_RESET);
        check("B4 content-range exact match",
                UpdatePolicy.contentRangeMatches(
                        "bytes 400-999/1000", 400, 1000), true);
        check("B4 content-range wrong start rejected",
                UpdatePolicy.contentRangeMatches(
                        "bytes 0-999/1000", 400, 1000), false);
        check("B4 content-range short end rejected",
                UpdatePolicy.contentRangeMatches(
                        "bytes 400-500/1000", 400, 1000), false);

        // M: first-start gate + normal-off crucial-only design.
        check("M no network before first-start choice",
                UpdatePolicy.networkAllowed(false), false);
        check("M no auto check before first start",
                UpdatePolicy.autoCheckMode(false, true),
                UpdatePolicy.MODE_NONE);
        check("M manual check gated before first start",
                UpdatePolicy.checkMode(false, true, true),
                UpdatePolicy.MODE_NONE);
        check("M normal alerts off means crucial-only check",
                UpdatePolicy.autoCheckMode(true, false),
                UpdatePolicy.MODE_CRUCIAL_ONLY);
        check("M normal alerts on means full check",
                UpdatePolicy.autoCheckMode(true, true),
                UpdatePolicy.MODE_FULL);
        check("M manual check full even when normal off",
                UpdatePolicy.checkMode(true, false, true),
                UpdatePolicy.MODE_FULL);
        check("M normal auto-download stopped when alerts off",
                UpdatePolicy.autoDownloadAllowed(false, false, false), false);
        check("M crucial auto-download allowed when alerts off",
                UpdatePolicy.autoDownloadAllowed(true, false, false), true);
        check("M manual download allowed when alerts off",
                UpdatePolicy.autoDownloadAllowed(false, false, true), true);

        // M: broken newest fallback / ready preservation.
        check("M ready kept on no candidate",
                UpdatePolicy.keepExistingReady(true, 83, 0, false), true);
        check("M newer ready kept over older fallback",
                UpdatePolicy.keepExistingReady(true, 84, 83, true), true);
        check("M older ready replaced by newer candidate",
                UpdatePolicy.keepExistingReady(true, 83, 84, true), false);
        check("M non-ready never kept over candidate",
                UpdatePolicy.keepExistingReady(false, 84, 83, true), false);

        // M: backup gate single-flight/token/folder fallback/counts.
        check("M backup gate busy is single-flight",
                UpdatePolicy.backupGateDecision(true, false, true, true),
                UpdatePolicy.BACKUP_BUSY);
        check("94 backup gate same token still writes fresh",
                UpdatePolicy.backupGateDecision(false, true, true, true),
                UpdatePolicy.BACKUP_WRITE_FOLDER);
        check("94 backup gate same token no path blocked",
                UpdatePolicy.backupGateDecision(false, true, false, false),
                UpdatePolicy.BACKUP_BLOCKED);
        check("M backup gate writes chosen folder first",
                UpdatePolicy.backupGateDecision(false, false, true, true),
                UpdatePolicy.BACKUP_WRITE_FOLDER);
        check("M backup folder trap falls back to Downloads",
                UpdatePolicy.backupGateDecision(false, false, false, true),
                UpdatePolicy.BACKUP_WRITE_DOWNLOADS);
        check("M backup gate blocked with no allowed path",
                UpdatePolicy.backupGateDecision(false, false, false, false),
                UpdatePolicy.BACKUP_BLOCKED);
        check("M backup counts wrapper payload actual agree",
                UpdatePolicy.backupCountsMatch(
                        new int[]{1, 60, 6, 100},
                        new int[]{1, 60, 6, 100},
                        new int[]{1, 60, 6, 100}), true);
        check("M backup counts actual mismatch rejected",
                UpdatePolicy.backupCountsMatch(
                        new int[]{1, 60, 6, 100},
                        new int[]{1, 60, 6, 100},
                        new int[]{1, 59, 6, 100}), false);

        // M: network handover/metered/roaming.
        check("M roaming auto-download pauses",
                UpdatePolicy.downloadDecision(UpdatePolicy.NETWORK_MOBILE,
                        true, true, true, false, false),
                UpdatePolicy.DOWNLOAD_PAUSE_NETWORK);
        check("M handover to metered pauses auto-download",
                UpdatePolicy.handoverPause(UpdatePolicy.NETWORK_MOBILE,
                        true, false, false, false, false), true);
        check("M handover to roaming pauses user download",
                UpdatePolicy.handoverPause(UpdatePolicy.NETWORK_MOBILE,
                        true, true, false, true, false), true);
        check("M user consent on metered continues",
                UpdatePolicy.handoverPause(UpdatePolicy.NETWORK_MOBILE,
                        true, false, false, true, true), false);
        check("M network loss pauses download",
                UpdatePolicy.handoverPause(UpdatePolicy.NETWORK_NONE,
                        false, false, true, true, true), true);
        check("M unmetered wifi downloads",
                UpdatePolicy.downloadDecision(UpdatePolicy.NETWORK_WIFI,
                        false, false, false, false, false),
                UpdatePolicy.DOWNLOAD_NOW);

        // M: notification unseen/stale/denied.
        check("M denied notification not posted",
                UpdatePolicy.notificationPostAllowed(false, true, false),
                false);
        check("M blocked channel not posted",
                UpdatePolicy.notificationPostAllowed(true, true, true),
                false);
        check("M denied notification never marked seen",
                UpdatePolicy.notificationMarkSeen(false), false);
        check("M new version notification unseen",
                UpdatePolicy.notificationUnseen(
                        UpdatePolicy.notificationKey(83, false, false),
                        UpdatePolicy.notificationKey(84, false, false)),
                true);
        check("M ready transition notification unseen",
                UpdatePolicy.notificationUnseen(
                        UpdatePolicy.notificationKey(84, true, false),
                        UpdatePolicy.notificationKey(84, true, true)),
                true);
        check("M stale notification action ignored",
                UpdatePolicy.notificationActionCurrent(83, 84), false);
        check("M current notification action accepted",
                UpdatePolicy.notificationActionCurrent(84, 84), true);
        check("M crucial reminder daily from monotonic duration",
                UpdatePolicy.reminderDueDuration(true, true, day, true),
                true);
        check("M normal reminder not daily",
                UpdatePolicy.reminderDueDuration(true, false, day, true),
                false);

        // M: cancel/busy queue/total deadline.
        check("M second operation queues not dropped",
                UpdatePolicy.shouldQueue("download", null, "check"), true);
        check("M duplicate operation coalesces",
                UpdatePolicy.shouldQueue("download", "check", "check"),
                false);
        check("M same active operation coalesces",
                UpdatePolicy.shouldQueue("check", null, "check"), false);
        check("M total deadline exceeded",
                UpdatePolicy.operationDeadlineExceeded(
                        1000, 1000 + UpdatePolicy.DOWNLOAD_TOTAL_DEADLINE_MS,
                        UpdatePolicy.DOWNLOAD_TOTAL_DEADLINE_MS), true);
        check("M total deadline not exceeded early",
                UpdatePolicy.operationDeadlineExceeded(
                        1000, 2000,
                        UpdatePolicy.DOWNLOAD_TOTAL_DEADLINE_MS), false);

        // M: installer explicit system component.
        check("M installer chooses system package installer",
                UpdatePolicy.chooseInstaller(
                        new String[]{"com.example.fake",
                                "com.google.android.packageinstaller"},
                        new boolean[]{false, true}), 1);
        check("M installer rejects non-system claimant",
                UpdatePolicy.chooseInstaller(
                        new String[]{"com.example.fake"},
                        new boolean[]{false}), -1);
        check("M installer falls back to system installer",
                UpdatePolicy.chooseInstaller(
                        new String[]{"com.vendor.installer"},
                        new boolean[]{true}), 0);

        // M: hostile metadata exact URLs.
        check("M asset url exact tag and name",
                UpdatePolicy.isReleaseAssetUrl(
                        "https://github.com/RealMuhammadHammad/class-attendance/releases/download/v3.0.1/update.json",
                        "update.json"), true);
        check("M asset url wrong tag rejected",
                UpdatePolicy.isReleaseAssetUrl(
                        "https://github.com/RealMuhammadHammad/class-attendance/releases/download/v3.0.2/Class-Attendance-v3.0.1.apk",
                        "Class-Attendance-v3.0.1.apk"), false);
        check("M asset url query rejected",
                UpdatePolicy.isReleaseAssetUrl(
                        "https://github.com/RealMuhammadHammad/class-attendance/releases/download/v3.0.1/update.json?x=1",
                        "update.json"), false);
        check("M asset url fragment rejected",
                UpdatePolicy.isReleaseAssetUrl(
                        "https://github.com/RealMuhammadHammad/class-attendance/releases/download/v3.0.1/update.json#x",
                        "update.json"), false);
        check("M asset url encoded traversal rejected",
                UpdatePolicy.isReleaseAssetUrl(
                        "https://github.com/RealMuhammadHammad/class-attendance/releases/download/v3.0.1/%2e%2e/update.json",
                        "update.json"), false);
        check("M metadata url exact query required",
                UpdatePolicy.isMetadataUrl(
                        "https://api.github.com/repos/RealMuhammadHammad/class-attendance/releases?per_page=100"), false);
        check("M redirect to github.com rejected",
                UpdatePolicy.isRedirectUrl(
                        "https://github.com/RealMuhammadHammad/class-attendance/releases/download/v3.0.1/Class-Attendance-v3.0.1.apk"), false);
        check("M redirect signed host allowed",
                UpdatePolicy.isRedirectUrl(
                        "https://objects.githubusercontent.com/file?sig=abc"), true);
        check("M version leading zero rejected",
                UpdatePolicy.isStableVersion("03.0.1"), false);
        check("M metadata minSdk must be exact 21",
                UpdatePolicy.metadataMatches(
                        "v3.0.1", false, false, "3.0.1", 83, 82,
                        "Class-Attendance-v3.0.1.apk", 600000, SHA,
                        22, 34), true);

        // M: archive hardening.
        String[] components = {
                "com.spark.crattendance.MainActivity",
                "com.spark.crattendance.UpdateJobService",
                "com.spark.crattendance.UpdateBootReceiver",
                "com.spark.crattendance.UpdateActionReceiver",
                "com.spark.crattendance.ShareChosenReceiver",
                "com.spark.crattendance.ShareProvider",
                "com.spark.crattendance.UpdateProvider"};
        boolean[] exportedFlags = {true, true, true, false, false,
                false, false};
        check("M archive security genuine shape",
                UpdatePolicy.archiveSecurityMatches(34, false, false,
                        false, components, exportedFlags, false), true);
        check("96 archive targetSdk below floor rejected",
                UpdatePolicy.archiveSecurityMatches(33, false, false,
                        false, components, exportedFlags, false), false);
        check("M archive debuggable rejected",
                UpdatePolicy.archiveSecurityMatches(34, true, false,
                        false, components, exportedFlags, false), false);
        check("M archive allowBackup rejected",
                UpdatePolicy.archiveSecurityMatches(34, false, true,
                        false, components, exportedFlags, false), false);
        check("M archive cleartext rejected",
                UpdatePolicy.archiveSecurityMatches(34, false, false,
                        true, components, exportedFlags, false), false);
        check("96 archive native libs accepted",
                UpdatePolicy.archiveSecurityMatches(34, false, false,
                        false, components, exportedFlags, true), true);
        check("96 archive targetSdk 35 accepted",
                UpdatePolicy.archiveSecurityMatches(35, false, false,
                        false, components, exportedFlags, false), true);
        check("96 archive targetSdk 36 accepted",
                UpdatePolicy.archiveSecurityMatches(36, false, false,
                        false, components, exportedFlags, true), true);
        boolean[] wrongExported = {true, true, true, true, false,
                false, false};
        check("M archive exported mismatch rejected",
                UpdatePolicy.archiveSecurityMatches(34, false, false,
                        false, components, wrongExported, false), false);
        String[] extraComponent = java.util.Arrays.copyOf(
                components, components.length + 1);
        extraComponent[components.length] =
                "com.spark.crattendance.FutureActivity";
        boolean[] extraFlags = java.util.Arrays.copyOf(
                exportedFlags, exportedFlags.length + 1);
        extraFlags[exportedFlags.length] = true;
        check("96 archive added component accepted",
                UpdatePolicy.archiveSecurityMatches(35, false, false,
                        false, extraComponent, extraFlags, true), true);
        String[] foreignComponent = components.clone();
        foreignComponent[6] = "com.example.EvilProvider";
        check("96 archive foreign component rejected",
                UpdatePolicy.archiveSecurityMatches(34, false, false,
                        false, foreignComponent, exportedFlags, false), false);
        check("96 archive permission subset accepted",
                UpdatePolicy.permissionsAllowed(new String[]{
                        "android.permission.INTERNET"}), true);
        check("96 normal permission addition accepted",
                UpdatePolicy.permissionsAllowed(new String[]{
                        "android.permission.INTERNET",
                        "android.permission.ACCESS_WIFI_STATE",
                        "android.permission.WAKE_LOCK"}), true);
        check("96 dangerous new permission refused",
                UpdatePolicy.permissionsAllowed(new String[]{
                        "android.permission.INTERNET",
                        "android.permission.CAMERA"}), false);
        check("96 unknown permission refused",
                UpdatePolicy.permissionsAllowed(new String[]{
                        "android.permission.INTERNET",
                        "com.example.permission.CUSTOM"}), false);
        check("M archive permission duplicate rejected",
                UpdatePolicy.permissionsAllowed(new String[]{
                        "android.permission.INTERNET",
                        "android.permission.INTERNET",
                        "android.permission.ACCESS_NETWORK_STATE",
                        "android.permission.RECEIVE_BOOT_COMPLETED",
                        "android.permission.POST_NOTIFICATIONS"}), false);

        // M: durable critical prefs.
        check("M critical pref first start commit",
                UpdatePolicy.isCriticalPrefKey("firstStartDone"), true);
        check("M critical pref etag commit",
                UpdatePolicy.isCriticalPrefKey("releasesEtag"), true);
        check("M critical pref backup token commit",
                UpdatePolicy.isCriticalPrefKey("backupVerifiedToken"), true);
        check("M non-critical pref not forced commit",
                UpdatePolicy.isCriticalPrefKey("downloadedBytes"), false);

        System.out.println("=== UPDATE POLICY " + pass + " passed, "
                + fail + " failed ===");
        if (fail > 0) System.exit(1);
    }
}
