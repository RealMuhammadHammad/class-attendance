package com.spark.crattendance;

import java.net.URI;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Pure updater decisions. No Android imports: this class is compiled
 * and exercised directly by qa/native/UpdatePolicyCheck.java, so the
 * safety rules do not depend on a phone or an emulator to prove.
 * Every blocker/major fix in the v3 strict-QA round has a named
 * regression check against a decision in this class (see the
 * "B1:"/"M:" prefixed checks in UpdatePolicyCheck).
 */
final class UpdatePolicy {
    static final String PACKAGE_NAME = "com.spark.crattendance";
    static final String REPO_PATH =
            "/RealMuhammadHammad/class-attendance";
    static final String RELEASES_API =
            "https://api.github.com/repos"
                    + REPO_PATH + "/releases?per_page=20";
    /** Public signing-certificate fingerprint of the shipped app.
        GitHub is transport only; this pin is the trust anchor. */
    static final String PINNED_CERT_SHA256 =
            "65b5e5de416caf813ed2ffadd47545e826b2b17d54995ecfce0a31e1ed0f90fc";
    static final long DAY_MS = 24L * 60L * 60L * 1000L;
    static final long NORMAL_LATER_MS = 3L * DAY_MS;
    static final long CHECK_INTERVAL_MS = DAY_MS;
    static final long CHECK_TOTAL_DEADLINE_MS = 2L * 60L * 1000L;
    static final long DOWNLOAD_TOTAL_DEADLINE_MS = 15L * 60L * 1000L;
    static final long MIN_APK_BYTES = 100L * 1024L;
    static final long MAX_APK_BYTES = 20L * 1024L * 1024L;
    static final int MAX_METADATA_BYTES = 1024 * 1024;
    static final int MAX_UPDATE_JSON_BYTES = 16 * 1024;
    /* Defect 96: floors, not exact pins. A future release may
       raise min/target SDK; refusing it would lock every
       installed copy out of updates forever. */
    static final int EXPECTED_MIN_SDK = 21;
    static final int MIN_TARGET_SDK = 34;

    static final int NETWORK_NONE = 0;
    static final int NETWORK_WIFI = 1;
    static final int NETWORK_MOBILE = 2;
    static final int NETWORK_OTHER = 3;

    static final int DOWNLOAD_WAIT = 0;
    static final int DOWNLOAD_NOW = 1;
    static final int DOWNLOAD_ASK_MOBILE = 2;
    static final int DOWNLOAD_PAUSE_NETWORK = 3;

    /* Automatic-check modes. Manual checks are always MODE_FULL. */
    static final int MODE_NONE = 0;
    static final int MODE_CRUCIAL_ONLY = 1;
    static final int MODE_FULL = 2;

    /* Job scheduling decisions (B2). */
    static final int JOB_CANCEL = 0;
    static final int JOB_SCHEDULE = 1;
    static final int JOB_KEEP_EXISTING = 2;
    static final int JOB_DEFER_BUSY = 3;

    /* Range/416 decisions (B4). */
    static final int RANGE_RESUME = 0;
    static final int RANGE_RESTART = 1;
    static final int RANGE_COMPLETE_VERIFY = 2;
    static final int RANGE_RESET = 3;

    /* Backup-gate decisions. */
    static final int BACKUP_BUSY = 0;
    static final int BACKUP_SKIP_WRITE = 1;
    static final int BACKUP_WRITE_FOLDER = 2;
    static final int BACKUP_WRITE_DOWNLOADS = 3;
    static final int BACKUP_BLOCKED = 4;

    private static final Pattern STABLE_VERSION =
            Pattern.compile("^\\d+\\.\\d+\\.\\d+$");
    private static final Pattern SHA256 =
            Pattern.compile("^[0-9a-f]{64}$");
    /* Defect 96 permission rule (documented): trust anchor is
       same package + pinned signing stamp + higher versionCode +
       update.json size/SHA. Permissions may be the current five
       (or a subset, if a future release drops one) plus only
       known NORMAL additions below. Any dangerous, signature,
       special-access or unknown permission not already held is
       refused; Android's installer still confirms the install. */
    private static final Set<String> ALLOWED_PERMISSIONS =
            new HashSet<>(Arrays.asList(
                    "android.permission.INTERNET",
                    "android.permission.ACCESS_NETWORK_STATE",
                    "android.permission.RECEIVE_BOOT_COMPLETED",
                    "android.permission.POST_NOTIFICATIONS",
                    "android.permission.REQUEST_INSTALL_PACKAGES",
                    "android.permission.ACCESS_WIFI_STATE",
                    "android.permission.CHANGE_WIFI_STATE",
                    "android.permission.WAKE_LOCK",
                    "android.permission.VIBRATE",
                    "android.permission.FOREGROUND_SERVICE",
                    "android.permission.FLASHLIGHT",
                    "android.permission.SET_WALLPAPER",
                    "android.permission.EXPAND_STATUS_BAR",
                    "android.permission.GET_PACKAGE_SIZE",
                    "android.permission.USE_BIOMETRIC",
                    "android.permission.USE_FINGERPRINT"));
    private static final Set<String> SIGNED_ASSET_HOSTS =
            new HashSet<>(Arrays.asList(
                    "objects.githubusercontent.com",
                    "release-assets.githubusercontent.com"));
    /** Known exported components. Defect 96: added components are
        allowed (same signing stamp is the trust anchor); known
        non-exported components must stay non-exported. */
    static final Set<String> EXPECTED_EXPORTED = new HashSet<>(Arrays.asList(
            PACKAGE_NAME + ".MainActivity",
            PACKAGE_NAME + ".UpdateJobService",
            PACKAGE_NAME + ".UpdateBootReceiver"));
    static final Set<String> EXPECTED_COMPONENTS = new HashSet<>(Arrays.asList(
            PACKAGE_NAME + ".MainActivity",
            PACKAGE_NAME + ".UpdateJobService",
            PACKAGE_NAME + ".UpdateBootReceiver",
            PACKAGE_NAME + ".UpdateActionReceiver",
            PACKAGE_NAME + ".ShareChosenReceiver",
            PACKAGE_NAME + ".ShareProvider",
            PACKAGE_NAME + ".UpdateProvider"));

    private UpdatePolicy() {}

    static boolean isStableVersion(String version) {
        if (version == null || version.length() > 32
                || !STABLE_VERSION.matcher(version).matches()) {
            return false;
        }
        for (String part : version.split("\\.")) {
            // No leading-zero tricks ("03.0.0" is not a release we made).
            if (part.length() > 1 && part.startsWith("0")) return false;
            try {
                if (Long.parseLong(part) > 100000L) return false;
            } catch (NumberFormatException e) {
                return false;
            }
        }
        return true;
    }

    static boolean isStableTag(String tag) {
        return tag != null && tag.startsWith("v")
                && isStableVersion(tag.substring(1));
    }

    /** -1 / 0 / 1, or Integer.MIN_VALUE for a non-stable version. */
    static int compareStableVersions(String a, String b) {
        if (!isStableVersion(a) || !isStableVersion(b)) {
            return Integer.MIN_VALUE;
        }
        String[] ap = a.split("\\.");
        String[] bp = b.split("\\.");
        for (int i = 0; i < 3; i++) {
            long av = Long.parseLong(ap[i]);
            long bv = Long.parseLong(bp[i]);
            if (av != bv) return av < bv ? -1 : 1;
        }
        return 0;
    }

    static boolean isSha256(String value) {
        return value != null && SHA256.matcher(value).matches();
    }

    /* ---------------- first start / alert modes ---------------- */

    /** No check or download of any kind before the first-start
        choice. Manual taps are gated too: the choice screen is the
        consent point for internet use. */
    static boolean networkAllowed(boolean firstStartDone) {
        return firstStartDone;
    }

    /** Automatic checks: normal alerts on = full check; off =
        crucial-only metadata check (normal releases are suppressed,
        never stored, never downloaded); before first start = none. */
    static int autoCheckMode(boolean firstStartDone, boolean normalAlerts) {
        if (!firstStartDone) return MODE_NONE;
        return normalAlerts ? MODE_FULL : MODE_CRUCIAL_ONLY;
    }

    static int checkMode(boolean firstStartDone, boolean normalAlerts,
                         boolean manual) {
        if (!firstStartDone) return MODE_NONE;
        if (manual) return MODE_FULL;
        return autoCheckMode(true, normalAlerts);
    }

    /** Automatic download only for a crucial update, or a normal
        update while normal alerts are on. A manual Download tap is
        its own consent. */
    static boolean autoDownloadAllowed(boolean crucial,
                                       boolean normalAlerts,
                                       boolean userRequested) {
        return userRequested || crucial || normalAlerts;
    }

    static boolean alertVisible(boolean available, boolean crucial,
                                boolean normalAlerts,
                                long laterUntil, long now) {
        if (!available) return false;
        if (crucial) return true;
        return normalAlerts && now >= laterUntil;
    }

    /* ---------------- monotonic time ----------------
       Wall-clock anchors are paired with elapsedRealtime + boot
       count. While the phone stays booted, elapsed time decides, so
       clock/timezone changes can neither extend nor shorten a
       deadline. Across a reboot elapsed resets, so the wall anchor
       estimates the powered-off gap (clamped at zero: a clock set
       backwards while off never creates negative time). */

    static long durationSince(long anchorWall, long anchorElapsed,
                              long anchorBoot, long nowWall,
                              long nowElapsed, long nowBoot) {
        if (anchorWall <= 0 && anchorElapsed <= 0) return 0;
        boolean sameBoot = anchorBoot >= 0 && nowBoot == anchorBoot
                && nowElapsed >= anchorElapsed;
        if (sameBoot) return nowElapsed - anchorElapsed;
        if (anchorBoot < 0 && nowElapsed >= anchorElapsed
                && anchorElapsed > 0) {
            // No boot count (pre-API-24): elapsed still monotonic
            // until it resets, which the >= test catches.
            return nowElapsed - anchorElapsed;
        }
        return Math.max(0L, nowWall - anchorWall);
    }

    /* Defect 100 (Spark, 27 Dec): crucial never blocks marking.
       No deadline, no blocked state: crucial cannot be skipped,
       reminds daily, banner/dots stay until installed, and
       marking/viewing/backup/export always keep working. */

    static boolean reminderDue(boolean available, boolean crucial,
                               boolean normalAlerts, long laterUntil,
                               long lastNotifiedAt, long now) {
        if (!alertVisible(available, crucial, normalAlerts,
                laterUntil, now)) {
            return false;
        }
        if (lastNotifiedAt <= 0) return true;
        long interval = crucial ? DAY_MS : NORMAL_LATER_MS;
        return now - lastNotifiedAt >= interval;
    }

    /** Reminder due on monotonic duration since last notification. */
    static boolean reminderDueDuration(boolean visible, boolean crucial,
                                       long sinceLastNotifiedMs,
                                       boolean everNotified) {
        if (!visible) return false;
        if (!everNotified) return true;
        return sinceLastNotifiedMs >= (crucial ? DAY_MS : NORMAL_LATER_MS);
    }

    static boolean checkDue(long lastWall, long lastElapsed, long lastBoot,
                            long nowWall, long nowElapsed, long nowBoot) {
        if (lastWall <= 0 && lastElapsed <= 0) return true;
        return durationSince(lastWall, lastElapsed, lastBoot,
                nowWall, nowElapsed, nowBoot) >= CHECK_INTERVAL_MS;
    }

    /* ---------------- ETag (B1) ----------------
       The ETag is stored only after the release list fully parsed
       AND the selected candidate's update.json fully validated (or
       a fully validated "no candidate" outcome). A transient
       failure while validating a newer release, or a broken newer
       release with no valid fallback, must not store it: a later
       304 would otherwise starve the update forever. */

    static boolean etagStoreAllowed(boolean listFullyParsed,
                                    boolean outcomeValidated,
                                    boolean transientFailure,
                                    boolean brokenNewerNoFallback) {
        return listFullyParsed && outcomeValidated
                && !transientFailure && !brokenNewerNoFallback;
    }

    /** Send If-None-Match only for automatic checks whose mode and
        installed version match the stored ETag's, and whose stored
        outcome is still represented on disk. Manual checks always
        bypass. A 304 with no available update and no validated
        no-candidate outcome is inconsistent and must refetch. */
    static boolean etagSendAllowed(boolean manual, boolean modeMatches,
                                   boolean installedMatches,
                                   boolean outcomeRepresented) {
        return !manual && modeMatches && installedMatches
                && outcomeRepresented;
    }

    static boolean etag304Consistent(boolean hasAvailable,
                                     boolean validatedNoCandidate) {
        return hasAvailable || validatedNoCandidate;
    }

    /* ---------------- scheduling (B2) ----------------
       Re-scheduling an already-pending periodic job resets its
       period on many Android versions; doing it on every app open
       can starve the daily check forever. Keep an existing job.
       Never schedule a soon-check over an active download. */

    static int dailyJobDecision(boolean firstStartDone,
                                boolean alreadyPending) {
        if (!firstStartDone) return JOB_CANCEL;
        return alreadyPending ? JOB_KEEP_EXISTING : JOB_SCHEDULE;
    }

    static int soonJobDecision(boolean firstStartDone,
                               boolean alreadyPending,
                               boolean downloadActive) {
        if (!firstStartDone) return JOB_CANCEL;
        if (downloadActive) return JOB_DEFER_BUSY;
        return alreadyPending ? JOB_KEEP_EXISTING : JOB_SCHEDULE;
    }

    /** A background job that finds work already running reschedules
        itself instead of cancelling/interrupting that work. */
    static boolean backgroundJobReschedule(boolean busyWithOtherWork) {
        return busyWithOtherWork;
    }

    /* ---------------- stale-state reconcile (B3) ----------------
       After process death / reboot / force-stop / cancel, a stored
       transient status with no live operation in this process must
       be reconciled from the files actually on disk. */

    static String reconcileStatus(String status, boolean operationActive,
                                  boolean hasAvailable,
                                  boolean readyFileValid,
                                  long partBytes, long totalBytes,
                                  boolean installCompleted) {
        if (installCompleted) return "up-to-date";
        if (operationActive) return status == null ? "idle" : status;
        if (readyFileValid) {
            if ("backup-required".equals(status)) return "backup-required";
            if ("install-permission".equals(status)) {
                return "install-permission";
            }
            return "ready";
        }
        if (!hasAvailable) {
            if ("checking".equals(status) || "downloading".equals(status)
                    || "installing".equals(status)
                    || "available".equals(status)
                    || "ready".equals(status)
                    || "awaiting-mobile".equals(status)) {
                return "idle";
            }
            return status == null ? "idle" : status;
        }
        if ("downloading".equals(status) || "checking".equals(status)
                || "installing".equals(status) || "ready".equals(status)) {
            return partBytes > 0 && totalBytes > 0
                    && partBytes < totalBytes ? "paused" : "available";
        }
        return status == null ? "available" : status;
    }

    /* ---------------- download / range (B4) ---------------- */

    static int rangeDecision(long existingBytes, long totalBytes,
                             int httpCode, long rangeTotalBytes) {
        if (totalBytes <= 0) return RANGE_RESET;
        if (existingBytes < 0 || existingBytes > totalBytes) {
            return RANGE_RESET;
        }
        if (existingBytes == totalBytes) return RANGE_COMPLETE_VERIFY;
        if (httpCode == 416) {
            // Server says the range is unsatisfiable but we do not
            // hold the whole file: the partial cannot be trusted.
            return RANGE_RESET;
        }
        if (existingBytes == 0) return RANGE_RESTART;
        if (httpCode == 206) {
            return rangeTotalBytes == totalBytes
                    ? RANGE_RESUME : RANGE_RESET;
        }
        if (httpCode == 200) return RANGE_RESTART;
        return RANGE_RESET;
    }

    /** Parse "bytes START-END/TOTAL"; returns {start,end,total} or
        null. TOTAL may be -1 for "*". */
    static long[] parseContentRange(String header) {
        if (header == null) return null;
        String h = header.trim();
        if (!h.startsWith("bytes ")) return null;
        h = h.substring("bytes ".length()).trim();
        int slash = h.indexOf('/');
        int dash = h.indexOf('-');
        if (slash < 0 || dash < 0 || dash > slash) return null;
        try {
            long start = Long.parseLong(h.substring(0, dash).trim());
            long end = Long.parseLong(
                    h.substring(dash + 1, slash).trim());
            String totalText = h.substring(slash + 1).trim();
            long total = "*".equals(totalText)
                    ? -1 : Long.parseLong(totalText);
            if (start < 0 || end < start) return null;
            if (total >= 0 && end >= total) return null;
            return new long[]{start, end, total};
        } catch (NumberFormatException e) {
            return null;
        }
    }

    static boolean contentRangeMatches(String header, long expectedStart,
                                       long expectedTotal) {
        long[] range = parseContentRange(header);
        return range != null && range[0] == expectedStart
                && range[2] == expectedTotal
                && range[1] == expectedTotal - 1;
    }

    /* ---------------- network decisions ---------------- */

    static int downloadDecision(int network, boolean metered,
                                boolean allowMobile,
                                boolean userRequested) {
        return downloadDecision(network, metered, false, allowMobile,
                userRequested, false);
    }

    /** Roaming never auto-downloads and pauses a download that
        hands over into it, unless the user explicitly tapped
        Download while already roaming/metered (consent captured at
        tap time in userConsentMetered). */
    static int downloadDecision(int network, boolean metered,
                                boolean roaming, boolean allowMobile,
                                boolean userRequested,
                                boolean userConsentMetered) {
        if (network == NETWORK_NONE) return DOWNLOAD_WAIT;
        boolean costly = metered || roaming
                || network == NETWORK_MOBILE;
        if (!costly) return DOWNLOAD_NOW;
        if (userRequested && userConsentMetered) return DOWNLOAD_NOW;
        if (roaming) {
            return userRequested
                    ? DOWNLOAD_ASK_MOBILE : DOWNLOAD_PAUSE_NETWORK;
        }
        /* A manual tap consents only to the network it was tapped
           on (userConsentMetered, captured at tap time). A tap on
           Wi-Fi that hands over to mobile data asks first, exactly
           like an automatic download. */
        return allowMobile ? DOWNLOAD_NOW : DOWNLOAD_ASK_MOBILE;
    }

    /** Mid-download handover: pause (keep the partial) when the
        network becomes costly beyond what was consented to. */
    static boolean handoverPause(int network, boolean metered,
                                 boolean roaming, boolean allowMobile,
                                 boolean userRequested,
                                 boolean userConsentMetered) {
        if (network == NETWORK_NONE) return true;
        return downloadDecision(network, metered, roaming, allowMobile,
                userRequested, userConsentMetered) != DOWNLOAD_NOW;
    }

    static boolean operationDeadlineExceeded(long startElapsed,
                                             long nowElapsed,
                                             long limitMs) {
        return startElapsed > 0 && nowElapsed - startElapsed >= limitMs;
    }

    /** Busy queueing: a second request is queued, never dropped and
        never runs concurrently. Duplicate of the active/queued kind
        coalesces. */
    static boolean shouldQueue(String activeKind, String queuedKind,
                               String requestedKind) {
        if (requestedKind == null) return false;
        if (requestedKind.equals(activeKind)) return false;
        return !requestedKind.equals(queuedKind);
    }

    /* ---------------- notifications ---------------- */

    /** Post only when permission + system toggle + channel allow.
        A denied/blocked notification must not be recorded as seen:
        it stays unseen so granting permission later surfaces it. */
    static boolean notificationPostAllowed(boolean permissionGranted,
                                           boolean systemEnabled,
                                           boolean channelBlocked) {
        return permissionGranted && systemEnabled && !channelBlocked;
    }

    static boolean notificationMarkSeen(boolean posted) {
        return posted;
    }

    static String notificationKey(long versionCode, boolean crucial,
                                  boolean ready) {
        return versionCode + ":" + (crucial ? "crucial" : "normal")
                + ":" + (ready ? "ready" : "available");
    }

    static boolean notificationUnseen(String lastKey, String currentKey) {
        return currentKey != null && !currentKey.equals(lastKey);
    }

    /** A notification action is stale if it names any version other
        than the currently available one. */
    static boolean notificationActionCurrent(long actionVersionCode,
                                             long availableVersionCode) {
        return actionVersionCode > 0
                && actionVersionCode == availableVersionCode;
    }

    /* ---------------- candidate selection ---------------- */

    /** Broken newest release: fall back to a valid older candidate,
        but never downgrade/delete an already-ready verified file
        for a newer version, and never delete ready on no candidate. */
    static boolean keepExistingReady(boolean existingReadyValid,
                                     long existingVersionCode,
                                     long candidateVersionCode,
                                     boolean hasCandidate) {
        if (!existingReadyValid) return false;
        if (!hasCandidate) return true;
        return existingVersionCode > candidateVersionCode;
    }

    /* ---------------- backup gate ---------------- */

    static int backupGateDecision(boolean singleFlightBusy,
                                  boolean alreadyVerifiedSameData,
                                  boolean folderWritable,
                                  boolean downloadsAvailable) {
        if (singleFlightBusy) return BACKUP_BUSY;
        /* Truly fresh: every install writes and read-back-verifies
           a new backup first. A token from an earlier write is
           never reused: that file may have been deleted since,
           and the claim is a fresh backup before install. */
        if (folderWritable) return BACKUP_WRITE_FOLDER;
        if (downloadsAvailable) return BACKUP_WRITE_DOWNLOADS;
        return BACKUP_BLOCKED;
    }

    /** Wrapper counts, payload counts and the actual collection
        lengths must all agree, for every counted collection. */
    static boolean backupCountsMatch(int[] wrapperCounts,
                                     int[] payloadCounts,
                                     int[] actualCounts) {
        if (wrapperCounts == null || payloadCounts == null
                || actualCounts == null) {
            return false;
        }
        if (wrapperCounts.length != 4 || payloadCounts.length != 4
                || actualCounts.length != 4) {
            return false;
        }
        for (int i = 0; i < 4; i++) {
            if (wrapperCounts[i] < 0
                    || wrapperCounts[i] != payloadCounts[i]
                    || wrapperCounts[i] != actualCounts[i]) {
                return false;
            }
        }
        return true;
    }

    /* ---------------- installer ---------------- */

    /** Choose an explicit system package-installer component.
        candidates/packages/systemFlags are parallel arrays from
        querying the VIEW-apk intent. Returns index or -1. */
    static int chooseInstaller(String[] packages, boolean[] systemApp) {
        if (packages == null || systemApp == null) return -1;
        int firstSystem = -1;
        for (int i = 0; i < packages.length && i < systemApp.length; i++) {
            if (!systemApp[i] || packages[i] == null) continue;
            if (firstSystem < 0) firstSystem = i;
            String p = packages[i].toLowerCase();
            if (p.contains("packageinstaller")) return i;
        }
        return firstSystem;
    }

    /* ---------------- hostile metadata / URLs ---------------- */

    /** Defect 96: subset of the allowed set, no duplicates, no
        null, never empty. Dangerous/unknown additions refused. */
    static boolean permissionsAllowed(String[] permissions) {
        if (permissions == null || permissions.length == 0
                || permissions.length > ALLOWED_PERMISSIONS.size()) {
            return false;
        }
        Set<String> seen = new HashSet<>();
        for (String permission : permissions) {
            if (permission == null
                    || !ALLOWED_PERMISSIONS.contains(permission)
                    || !seen.add(permission)) {
                return false;
            }
        }
        return true;
    }

    static Set<String> allowedPermissions() {
        return new HashSet<>(ALLOWED_PERMISSIONS);
    }

    private static URI parseHttps(String url) {
        if (url == null || url.length() > 4096) return null;
        for (int i = 0; i < url.length(); i++) {
            char c = url.charAt(i);
            if (c <= 0x20 || c == 0x7f || c == '\\') return null;
        }
        try {
            URI uri = new URI(url);
            if (!"https".equalsIgnoreCase(uri.getScheme())) return null;
            if (uri.getUserInfo() != null) return null;
            if (uri.getFragment() != null) return null;
            if (uri.getPort() != -1 && uri.getPort() != 443) return null;
            String host = uri.getHost();
            if (host == null || !host.equals(host.toLowerCase())) {
                return null;
            }
            String rawPath = uri.getRawPath();
            if (rawPath == null || rawPath.contains("//")
                    || rawPath.toLowerCase().contains("%2e")
                    || rawPath.toLowerCase().contains("%2f")
                    || rawPath.toLowerCase().contains("%5c")) {
                return null;
            }
            for (String segment : rawPath.split("/")) {
                if (".".equals(segment) || "..".equals(segment)) {
                    return null;
                }
            }
            return uri;
        } catch (Exception e) {
            return null;
        }
    }

    static boolean isMetadataUrl(String url) {
        URI uri = parseHttps(url);
        return uri != null
                && "api.github.com".equals(uri.getHost())
                && ("/repos" + REPO_PATH + "/releases")
                        .equals(uri.getRawPath())
                && "per_page=20".equals(uri.getRawQuery());
    }

    /** First-hop release asset URL: exact repo, exact tag segment
        matching the asset's version, exact asset name, no query. */
    static boolean isReleaseAssetUrl(String url, String assetName) {
        URI uri = parseHttps(url);
        if (uri == null || assetName == null) return false;
        if (!"github.com".equals(uri.getHost())) return false;
        if (uri.getRawQuery() != null) return false;
        String version = null;
        if ("update.json".equals(assetName)) {
            version = null; // tag segment checked for shape below
        } else if (assetName.startsWith("Class-Attendance-v")
                && assetName.endsWith(".apk")) {
            version = assetName.substring(
                    "Class-Attendance-v".length(),
                    assetName.length() - ".apk".length());
            if (!isStableVersion(version)) return false;
        } else {
            return false;
        }
        String prefix = REPO_PATH + "/releases/download/";
        String path = uri.getRawPath();
        if (path == null || !path.startsWith(prefix)) return false;
        String rest = path.substring(prefix.length());
        String[] parts = rest.split("/");
        if (parts.length != 2 || !assetName.equals(parts[1])) return false;
        if (!isStableTag(parts[0])) return false;
        return version == null || parts[0].equals("v" + version);
    }

    /** Redirect hops: only GitHub's two signed asset hosts. A
        redirect back to github.com (or anywhere else) is refused;
        signed query strings are allowed on those hosts only. */
    static boolean isRedirectUrl(String url) {
        URI uri = parseHttps(url);
        return uri != null && SIGNED_ASSET_HOSTS.contains(uri.getHost());
    }

    static boolean metadataMatches(String tag, boolean draft,
                                   boolean prerelease,
                                   String versionName,
                                   long versionCode,
                                   long installedVersionCode,
                                   String apkName,
                                   long sizeBytes,
                                   String sha256,
                                   int minSdk,
                                   int deviceSdk) {
        if (draft || prerelease || !isStableTag(tag)) return false;
        if (!tag.substring(1).equals(versionName)) return false;
        if (versionCode <= installedVersionCode
                || versionCode > Integer.MAX_VALUE) return false;
        if (!("Class-Attendance-v" + versionName + ".apk")
                .equals(apkName)) return false;
        if (sizeBytes < MIN_APK_BYTES || sizeBytes > MAX_APK_BYTES) {
            return false;
        }
        if (!isSha256(sha256)) return false;
        return minSdk >= EXPECTED_MIN_SDK && minSdk <= deviceSdk;
    }

    static boolean archiveMatches(String packageName,
                                  String versionName,
                                  long versionCode,
                                  long expectedVersionCode,
                                  long installedVersionCode,
                                  int minSdk,
                                  int deviceSdk,
                                  String[] permissions,
                                  String certSha256,
                                  String installedCertSha256) {
        return PACKAGE_NAME.equals(packageName)
                && isStableVersion(versionName)
                && versionCode == expectedVersionCode
                && versionCode > installedVersionCode
                && minSdk >= EXPECTED_MIN_SDK && minSdk <= deviceSdk
                && permissionsAllowed(permissions)
                && PINNED_CERT_SHA256.equals(certSha256)
                && PINNED_CERT_SHA256.equals(installedCertSha256);
    }

    /** Archive hardening beyond identity. Defect 96: targetSdk
        may rise (never below the floor), added components and
        native libraries are allowed; still refused: debuggable,
        Android backup, cleartext, missing MainActivity, a known
        non-exported component turned exported, duplicates, or a
        component outside this package. */
    static boolean archiveSecurityMatches(
            int targetSdk, boolean debuggable, boolean allowBackup,
            boolean cleartextTraffic, String[] componentNames,
            boolean[] componentExported, boolean hasNativeLibs) {
        if (targetSdk < MIN_TARGET_SDK || debuggable
                || allowBackup || cleartextTraffic) {
            return false;
        }
        if (componentNames == null || componentExported == null
                || componentNames.length == 0
                || componentExported.length != componentNames.length) {
            return false;
        }
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < componentNames.length; i++) {
            String name = componentNames[i];
            if (name == null || !name.startsWith(PACKAGE_NAME + ".")
                    || !seen.add(name)) {
                return false;
            }
            if (EXPECTED_COMPONENTS.contains(name)
                    && componentExported[i]
                            != EXPECTED_EXPORTED.contains(name)) {
                return false;
            }
        }
        return seen.contains(PACKAGE_NAME + ".MainActivity");
    }

    /** Critical preference keys must be written with commit(), not
        apply(), so process death cannot lose them. */
    static boolean isCriticalPrefKey(String key) {
        if (key == null) return false;
        switch (key) {
            case "firstStartDone":
            case "normalAlerts":
            case "allowMobileDownload":
            case "releasesEtag":
            case "etagMode":
            case "etagOutcome":
            case "availableJson":
            case "status":
            case "backupVerifiedVersion":
            case "backupVerifiedToken":
            case "pendingInstallVersion":
            case "installRetryArmed":
            case "lastNotifiedKey":
            case "laterUntil":
                return true;
            default:
                return false;
        }
    }
}
