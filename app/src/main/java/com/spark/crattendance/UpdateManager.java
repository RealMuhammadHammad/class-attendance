package com.spark.crattendance;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ProviderInfo;
import android.content.pm.ResolveInfo;
import android.content.pm.ServiceInfo;
import android.content.pm.Signature;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

/**
 * Native-only stable updater.
 *
 * The WebView never touches the network. This class is the only
 * network client in the app: it reads public GitHub release metadata,
 * downloads one signed APK into private cache, verifies it against a
 * pinned signing certificate, and hands it to Android's installer.
 * No attendance record, name, roll, subject or setting is ever put in
 * a request; the only identifying header is the app version.
 *
 * Strict-QA round (v3, code 81 NO-GO): ETag only after full
 * validation (B1), non-starving jobs + app-open due check (B2),
 * stale-state reconcile after death/reboot/force-stop (B3), and
 * complete-partial/416 handling (B4), plus the native majors.
 * Decisions live in UpdatePolicy with named regression checks.
 */
final class UpdateManager {
    interface Listener {
        void onUpdateState(String stateJson);
    }

    static final String PREFS = "class-attendance-updates";
    private static final String KEY_NORMAL_ALERTS = "normalAlerts";
    private static final String KEY_ALLOW_MOBILE = "allowMobileDownload";
    private static final String KEY_FIRST_START_DONE = "firstStartDone";
    private static final String KEY_NOTIFICATION_ASKED = "notificationAsked";
    private static final String KEY_LAST_CHECK = "lastCheckedAt";
    private static final String KEY_LAST_CHECK_ELAPSED = "lastCheckElapsed";
    private static final String KEY_LAST_CHECK_BOOT = "lastCheckBoot";
    private static final String KEY_ETAG = "releasesEtag";
    private static final String KEY_ETAG_MODE = "etagMode";
    private static final String KEY_ETAG_INSTALLED = "etagInstalled";
    private static final String KEY_ETAG_OUTCOME = "etagOutcome";
    private static final String KEY_STATUS = "status";
    private static final String KEY_ERROR = "error";
    private static final String KEY_AVAILABLE = "availableJson";
    private static final String KEY_LATER_UNTIL = "laterUntil";
    private static final String KEY_LATER_WALL = "laterWall";
    private static final String KEY_LATER_ELAPSED = "laterElapsed";
    private static final String KEY_LATER_BOOT = "laterBoot";
    private static final String KEY_FIRST_SEEN = "firstSeenAt";
    private static final String KEY_LAST_NOTIFIED = "lastNotifiedAt";
    private static final String KEY_LAST_NOTIFIED_KEY = "lastNotifiedKey";
    private static final String KEY_LAST_NOTIFIED_WALL = "lastNotifiedWall";
    private static final String KEY_LAST_NOTIFIED_ELAPSED =
            "lastNotifiedElapsed";
    private static final String KEY_LAST_NOTIFIED_BOOT = "lastNotifiedBoot";
    private static final String KEY_DOWNLOADED = "downloadedBytes";
    private static final String KEY_BACKUP_VERSION = "backupVerifiedVersion";
    private static final String KEY_BACKUP_AT = "backupVerifiedAt";
    private static final String KEY_BACKUP_TOKEN = "backupVerifiedToken";
    private static final String KEY_BACKUP_CHECKSUM = "backupChecksum";
    private static final String KEY_PENDING_INSTALL = "pendingInstallVersion";
    private static final String KEY_INSTALL_RETRY_ARMED = "installRetryArmed";
    private static final String KEY_INSTALLER_PACKAGE = "installerPackage";
    private static final String KEY_LAST_SEEN_VERSION = "lastSeenVersion";
    private static final String KEY_WHATS_NEW_NOTES = "whatsNewNotes";
    private static final String KEY_WHATS_NEW_VERSION = "whatsNewVersion";

    private static final int JOB_ID = 7301;
    private static final int ONE_OFF_JOB_ID = 7302;
    private static final int NOTIFICATION_ID = 7303;
    private static final String CHANNEL_ID = "class-attendance-updates";
    static final String ACTION_LATER =
            "com.spark.crattendance.UPDATE_LATER";
    static final String ACTION_DOWNLOAD =
            "com.spark.crattendance.UPDATE_DOWNLOAD";
    static final String ACTION_DISMISSED =
            "com.spark.crattendance.UPDATE_DISMISSED";
    static final String EXTRA_OPEN_UPDATES = "openUpdates";
    static final String EXTRA_VERSION_CODE = "updateVersionCode";

    private static UpdateManager instance;

    private final Context appContext;
    private final SharedPreferences prefs;
    private final ExecutorService executor =
            Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean(false);
    private final AtomicBoolean installBusy = new AtomicBoolean(false);
    private final Object opLock = new Object();
    private String activeKind;
    private boolean activeManual;
    private String queuedKind;
    private boolean queuedManual;
    private volatile boolean cancelActive;
    private volatile HttpURLConnection activeConnection;
    private volatile Listener listener;
    private volatile long lastProgressPush;
    private volatile long operationDeadlineElapsed;

    private UpdateManager(Context context) {
        appContext = context.getApplicationContext();
        prefs = appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        reconcileStaleState();
    }

    static synchronized UpdateManager get(Context context) {
        if (instance == null) instance = new UpdateManager(context);
        return instance;
    }

    void setListener(Listener value) {
        listener = value;
        pushState();
    }

    /* ---------------- durable prefs ----------------
       Critical state is commit()ed, never apply()ed, so process
       death cannot resurrect a stale status/deadline/gate. */

    private boolean commit(SharedPreferences.Editor editor) {
        try {
            return editor.commit();
        } catch (Exception e) {
            return false;
        }
    }

    private long nowWall() {
        return System.currentTimeMillis();
    }

    private long nowElapsed() {
        return SystemClock.elapsedRealtime();
    }

    private long bootCount() {
        if (Build.VERSION.SDK_INT < 24) return -1;
        try {
            return Settings.Global.getInt(
                    appContext.getContentResolver(),
                    Settings.Global.BOOT_COUNT, -1);
        } catch (Exception e) {
            return -1;
        }
    }

    /* ---------------- scheduling (B2) ---------------- */

    private JobScheduler scheduler() {
        try {
            return (JobScheduler) appContext.getSystemService(
                    Context.JOB_SCHEDULER_SERVICE);
        } catch (Exception e) {
            return null;
        }
    }

    private boolean jobPending(int jobId) {
        JobScheduler scheduler = scheduler();
        if (scheduler == null) return false;
        try {
            for (JobInfo job : scheduler.getAllPendingJobs()) {
                if (job.getId() == jobId) return true;
            }
        } catch (Exception ignored) {}
        return false;
    }

    void scheduleDailyCheck() {
        JobScheduler scheduler = scheduler();
        if (scheduler == null) return;
        int decision = UpdatePolicy.dailyJobDecision(
                firstStartDone(), jobPending(JOB_ID));
        try {
            if (decision == UpdatePolicy.JOB_CANCEL) {
                scheduler.cancel(JOB_ID);
                scheduler.cancel(ONE_OFF_JOB_ID);
                return;
            }
            // B2: never re-schedule a pending periodic job; doing so
            // on every app open resets its period and starves it.
            if (decision == UpdatePolicy.JOB_KEEP_EXISTING) return;
            ComponentName service = new ComponentName(
                    appContext, UpdateJobService.class);
            JobInfo.Builder builder = new JobInfo.Builder(JOB_ID, service)
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPersisted(true)
                    .setBackoffCriteria(30L * 60L * 1000L,
                            JobInfo.BACKOFF_POLICY_EXPONENTIAL);
            if (Build.VERSION.SDK_INT >= 24) {
                builder.setPeriodic(UpdatePolicy.DAY_MS,
                        6L * 60L * 60L * 1000L);
            } else {
                builder.setPeriodic(UpdatePolicy.DAY_MS);
            }
            scheduler.schedule(builder.build());
        } catch (Exception ignored) {
            // A phone that refuses background work still gets manual
            // checks and the app-open due check.
        }
    }

    void scheduleSoonCheck() {
        JobScheduler scheduler = scheduler();
        if (scheduler == null) return;
        boolean downloadActive;
        synchronized (opLock) {
            downloadActive = "download".equals(activeKind)
                    || "downloading".equals(status());
        }
        int decision = UpdatePolicy.soonJobDecision(
                firstStartDone(), jobPending(ONE_OFF_JOB_ID),
                downloadActive && busy.get());
        try {
            if (decision == UpdatePolicy.JOB_CANCEL) {
                scheduler.cancel(ONE_OFF_JOB_ID);
                return;
            }
            if (decision != UpdatePolicy.JOB_SCHEDULE) return;
            ComponentName service = new ComponentName(
                    appContext, UpdateJobService.class);
            JobInfo job = new JobInfo.Builder(ONE_OFF_JOB_ID, service)
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPersisted(true)
                    .setMinimumLatency(60L * 1000L)
                    .setOverrideDeadline(30L * 60L * 1000L)
                    .setBackoffCriteria(15L * 60L * 1000L,
                            JobInfo.BACKOFF_POLICY_EXPONENTIAL)
                    .build();
            scheduler.schedule(job);
        } catch (Exception ignored) {}
    }

    /* ---------------- settings / first start ---------------- */

    boolean firstStartDone() {
        return prefs.getBoolean(KEY_FIRST_START_DONE, false);
    }

    boolean notificationAsked() {
        return prefs.getBoolean(KEY_NOTIFICATION_ASKED, false);
    }

    void completeFirstStart(boolean normalAlerts, boolean allowMobile) {
        commit(prefs.edit()
                .putBoolean(KEY_FIRST_START_DONE, true)
                .putBoolean(KEY_NORMAL_ALERTS, normalAlerts)
                .putBoolean(KEY_ALLOW_MOBILE, allowMobile));
        scheduleDailyCheck();
        scheduleSoonCheck();
        pushState();
    }

    void markNotificationAsked() {
        commit(prefs.edit().putBoolean(KEY_NOTIFICATION_ASKED, true));
        // Permission may just have been granted: surface an unseen
        // update that was previously denied (never marked seen).
        maybeNotify(false);
        pushState();
    }

    void setNormalAlerts(boolean enabled) {
        commit(prefs.edit().putBoolean(KEY_NORMAL_ALERTS, enabled));
        JSONObject available = available();
        if (!enabled && available != null
                && !available.optBoolean("crucial")) {
            cancelNotification();
            // Normal alerts off stops a normal auto-download too.
            synchronized (opLock) {
                if ("download".equals(activeKind) && !activeManual) {
                    cancelActive = true;
                    disconnectActive();
                }
                if ("download".equals(queuedKind) && !queuedManual) {
                    queuedKind = null;
                }
            }
            if ("awaiting-mobile".equals(status())
                    || "downloading".equals(status())) {
                setStatus("paused", "");
            }
        }
        // The periodic job stays armed either way: with normal
        // alerts off it runs crucial-only checks.
        scheduleDailyCheck();
        pushState();
    }

    void setAllowMobile(boolean enabled) {
        commit(prefs.edit().putBoolean(KEY_ALLOW_MOBILE, enabled));
        pushState();
        JSONObject available = available();
        if (enabled && available != null
                && UpdatePolicy.autoDownloadAllowed(
                        available.optBoolean("crucial"),
                        prefs.getBoolean(KEY_NORMAL_ALERTS, true), false)
                && !"ready".equals(status())) {
            downloadAsync(false);
        }
    }

    /* ---------------- operation queue ----------------
       One operation at a time; a second request queues (coalesced
       by kind) instead of being dropped or running concurrently. */

    private boolean submit(String kind, boolean manual,
                           CountDownLatch done, boolean[] result) {
        if (!UpdatePolicy.networkAllowed(firstStartDone())) {
            if (done != null) done.countDown();
            return false;
        }
        synchronized (opLock) {
            if (activeKind != null) {
                boolean queue = UpdatePolicy.shouldQueue(
                        activeKind, queuedKind, kind)
                        || (manual && kind.equals(activeKind)
                                && !activeManual
                                && queuedKind == null);
                if (queue) {
                    queuedManual = manual
                            || (kind.equals(queuedKind) && queuedManual);
                    queuedKind = kind;
                } else if (kind.equals(queuedKind) && manual) {
                    queuedManual = true;
                }
                if (done != null) done.countDown();
                return queue;
            }
            activeKind = kind;
            activeManual = manual;
            busy.set(true);
        }
        executor.execute(() -> {
            boolean ok = false;
            try {
                cancelActive = false;
                ok = "check".equals(kind)
                        ? checkNow(manual) : downloadNow(manual);
            } catch (Exception e) {
                ok = false;
            } finally {
                if (result != null) result[0] = ok;
                if (done != null) done.countDown();
                String nextKind;
                boolean nextManual;
                synchronized (opLock) {
                    activeKind = null;
                    activeManual = false;
                    nextKind = queuedKind;
                    nextManual = queuedManual;
                    queuedKind = null;
                    queuedManual = false;
                    if (nextKind == null) busy.set(false);
                }
                pushState();
                if (nextKind != null) submit(nextKind, nextManual,
                        null, null);
            }
        });
        return true;
    }

    void checkAsync(boolean manual) {
        if (!firstStartDone()) {
            pushState();
            return;
        }
        submit("check", manual, null, null);
    }

    /** Synchronous path for JobService. Returns false when the job
        should be rescheduled. Finding other work running reschedules
        the job; it never interrupts a download (B2). */
    boolean runBackgroundCheck() {
        if (!firstStartDone()) {
            scheduleDailyCheck(); // cancels any pre-choice job
            return true;
        }
        reconcileStaleState();
        synchronized (opLock) {
            if (activeKind != null) {
                return !UpdatePolicy.backgroundJobReschedule(true);
            }
        }
        CountDownLatch done = new CountDownLatch(1);
        boolean[] result = new boolean[]{false};
        if (!submit("check", false, done, result)) return false;
        try {
            // Bounded wait: the check itself has a total deadline.
            done.await(UpdatePolicy.CHECK_TOTAL_DEADLINE_MS
                    + UpdatePolicy.DOWNLOAD_TOTAL_DEADLINE_MS
                    + 60L * 1000L, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
        return result[0];
    }

    void downloadAsync(boolean userRequested) {
        if (!firstStartDone()) {
            pushState();
            return;
        }
        JSONObject available = available();
        if (available == null) {
            checkAsync(userRequested);
            return;
        }
        if (!UpdatePolicy.autoDownloadAllowed(
                available.optBoolean("crucial"),
                prefs.getBoolean(KEY_NORMAL_ALERTS, true),
                userRequested)) {
            pushState();
            return;
        }
        submit("download", userRequested, null, null);
    }

    void cancelDownload() {
        synchronized (opLock) {
            if ("download".equals(queuedKind)) queuedKind = null;
        }
        if (busy.get()) {
            cancelActive = true;
            disconnectActive();
        } else {
            // Cancel after death/reboot: reconcile from disk.
            reconcileStaleState();
            if ("downloading".equals(status())) {
                setStatus("paused", "");
            }
            pushState();
        }
    }

    private void disconnectActive() {
        HttpURLConnection connection = activeConnection;
        if (connection != null) {
            try { connection.disconnect(); } catch (Exception ignored) {}
        }
    }

    void later() {
        JSONObject available = available();
        if (available == null || available.optBoolean("crucial")) return;
        long wall = nowWall();
        commit(prefs.edit()
                .putLong(KEY_LATER_UNTIL,
                        wall + UpdatePolicy.NORMAL_LATER_MS)
                .putLong(KEY_LATER_WALL, wall)
                .putLong(KEY_LATER_ELAPSED, nowElapsed())
                .putLong(KEY_LATER_BOOT, bootCount()));
        cancelNotification();
        pushState();
    }

    void laterFromNotification(long versionCode) {
        JSONObject available = available();
        if (available != null && UpdatePolicy.notificationActionCurrent(
                versionCode, available.optLong("versionCode", 0))) {
            later();
        }
    }

    void downloadFromNotification(long versionCode) {
        JSONObject available = available();
        if (available != null && UpdatePolicy.notificationActionCurrent(
                versionCode, available.optLong("versionCode", 0))) {
            downloadAsync(true);
        }
    }

    void notificationDismissed(long versionCode) {
        JSONObject available = available();
        if (available == null || !UpdatePolicy.notificationActionCurrent(
                versionCode, available.optLong("versionCode", 0))) {
            return;
        }
        // Dismissal counts as seen for this key; the daily/3-day
        // reminder cadence still applies from now.
        recordNotified(available);
    }

    void markBackupVerified(long versionCode, String token,
                            String checksum) {
        commit(prefs.edit()
                .putLong(KEY_BACKUP_VERSION, versionCode)
                .putLong(KEY_BACKUP_AT, nowWall())
                .putString(KEY_BACKUP_TOKEN, token == null ? "" : token)
                .putString(KEY_BACKUP_CHECKSUM,
                        checksum == null ? "" : checksum));
        if ("backup-required".equals(status())) setStatus("ready", "");
        pushState();
    }

    void markBackupRequired(String error) {
        setStatus("backup-required", error);
        pushState();
    }

    void markWhatsNewSeen() {
        commit(prefs.edit()
                .putString(KEY_LAST_SEEN_VERSION, installedVersionName())
                .remove(KEY_WHATS_NEW_VERSION)
                .remove(KEY_WHATS_NEW_NOTES));
        pushState();
    }

    /* ---------------- app open / boot / reconcile (B3) ---------------- */

    void onBoot() {
        reconcileStaleState();
        scheduleDailyCheck();
        if (firstStartDone() && checkDue()) scheduleSoonCheck();
        maybeNotify(false);
        pushState();
    }

    /** Called when the app opens/resumes: reconcile stale state,
        clear a completed install, arm What's new, re-arm the daily
        job only if missing, run a due check, and surface reminders.
        Crucial updates never block marking (defect 100). */
    void onAppOpened() {
        reconcileStaleState();
        scheduleDailyCheck();
        String current = installedVersionName();
        String lastSeen = prefs.getString(KEY_LAST_SEEN_VERSION, "");
        if (lastSeen == null || lastSeen.isEmpty()) {
            commit(prefs.edit().putString(KEY_LAST_SEEN_VERSION, current));
        } else if (!lastSeen.equals(current)
                && prefs.getString(KEY_WHATS_NEW_VERSION, "").isEmpty()) {
            commit(prefs.edit().putString(KEY_WHATS_NEW_VERSION, current));
        }
        maybeNotify(false);
        if (firstStartDone() && checkDue() && !busy.get()) {
            checkAsync(false);
        }
        pushState();
    }

    private boolean checkDue() {
        return UpdatePolicy.checkDue(
                prefs.getLong(KEY_LAST_CHECK, 0),
                prefs.getLong(KEY_LAST_CHECK_ELAPSED, 0),
                prefs.getLong(KEY_LAST_CHECK_BOOT, -1),
                nowWall(), nowElapsed(), bootCount());
    }

    /** Reconcile a stored transient status against the files on
        disk when no operation is live in this process. Covers
        process death, reboot, force-stop and cancel recovery. */
    void reconcileStaleState() {
        try {
            JSONObject available = available();
            long installed = installedVersionCode();
            boolean installCompleted = available != null
                    && available.optLong("versionCode", 0) <= installed;
            if (installCompleted) {
                clearAvailable();
                deleteUpdateFiles();
                cancelNotification();
                revokeInstallerGrant();
                commit(prefs.edit()
                        .remove(KEY_PENDING_INSTALL)
                        .putBoolean(KEY_INSTALL_RETRY_ARMED, false));
                setStatus("up-to-date", "");
                return;
            }
            if (busy.get()) return;
            boolean readyValid = available != null
                    && isReadyFile(available);
            if (available != null && !readyValid
                    && readyFile(available).isFile()) {
                // Corrupt/truncated ready file: never installable.
                readyFile(available).delete();
                revokeInstallerGrant();
            }
            long partBytes = 0;
            long total = 0;
            if (available != null) {
                total = available.optLong("sizeBytes", 0);
                File part = partFile(available);
                partBytes = part.isFile() ? part.length() : 0;
                if (partBytes > total && total > 0) {
                    part.delete();
                    partBytes = 0;
                }
                commit(prefs.edit().putLong(KEY_DOWNLOADED,
                        readyValid ? total : Math.min(partBytes, total)));
            }
            String reconciled = UpdatePolicy.reconcileStatus(
                    status(), false, available != null, readyValid,
                    partBytes, total, false);
            if (!reconciled.equals(status())) {
                setStatus(reconciled,
                        "paused".equals(reconciled)
                                ? "download-interrupted" : "");
            }
            if ("ready".equals(reconciled)
                    || "backup-required".equals(reconciled)) {
                // Returning from the installer without installing:
                // revoke its grant; a retry re-grants and reuses the
                // verified backup (no duplicate backup write).
                if (prefs.getLong(KEY_PENDING_INSTALL, 0) > 0
                        && !"installing".equals(status())) {
                    revokeInstallerGrant();
                }
            }
            pruneForeignUpdateFiles(available);
        } catch (Exception ignored) {}
    }

    private void pruneForeignUpdateFiles(JSONObject available) {
        try {
            File[] files = updateDir().listFiles();
            if (files == null) return;
            String keepReady = available == null ? null
                    : readyFile(available).getName();
            String keepPart = available == null ? null
                    : partFile(available).getName();
            for (File file : files) {
                if (!file.getName().equals(keepReady)
                        && !file.getName().equals(keepPart)) {
                    file.delete();
                }
            }
        } catch (Exception ignored) {}
    }

    private boolean laterActive() {
        long wall = prefs.getLong(KEY_LATER_WALL, 0);
        if (wall <= 0) {
            return nowWall() < prefs.getLong(KEY_LATER_UNTIL, 0);
        }
        long since = UpdatePolicy.durationSince(
                wall, prefs.getLong(KEY_LATER_ELAPSED, 0),
                prefs.getLong(KEY_LATER_BOOT, -1),
                nowWall(), nowElapsed(), bootCount());
        return since < UpdatePolicy.NORMAL_LATER_MS;
    }

    /* ---------------- check (B1 + fallback + crucial-only) ---------------- */

    private boolean checkNow(boolean manual) {
        int mode = UpdatePolicy.checkMode(firstStartDone(),
                prefs.getBoolean(KEY_NORMAL_ALERTS, true), manual);
        if (mode == UpdatePolicy.MODE_NONE) return true;
        reconcileStaleState();
        operationDeadlineElapsed = nowElapsed()
                + UpdatePolicy.CHECK_TOTAL_DEADLINE_MS;
        String previousStatus = status();
        if (!"ready".equals(previousStatus)
                && !"backup-required".equals(previousStatus)) {
            setStatus("checking", "");
        }
        pushState();
        try {
            return checkNowInner(manual, mode, true);
        } catch (UpdateException e) {
            return checkFailed(e.code, previousStatus);
        } catch (Exception e) {
            return checkFailed(cancelActive ? "cancelled"
                    : "check-failed", previousStatus);
        } finally {
            operationDeadlineElapsed = 0;
        }
    }

    private boolean checkFailed(String code, String previousStatus) {
        // A failed check never deletes an available/ready update and
        // never stores an ETag; the next due/manual check retries.
        JSONObject available = available();
        if (available != null && isReadyFile(available)) {
            setStatus("backup-required".equals(previousStatus)
                    ? "backup-required" : "ready", "");
        } else if ("cancelled".equals(code)) {
            setStatus(available != null ? "available" : "idle", "");
        } else {
            setStatus("error", code);
        }
        maybeNotify(false);
        pushState();
        return false;
    }

    private boolean checkNowInner(boolean manual, int mode,
                                  boolean allowEtag) throws Exception {
        JSONObject existing = available();
        boolean outcomeRepresented =
                (existing != null && "candidate".equals(
                        prefs.getString(KEY_ETAG_OUTCOME, "")))
                || (existing == null && "none".equals(
                        prefs.getString(KEY_ETAG_OUTCOME, "")));
        boolean sendEtag = allowEtag && UpdatePolicy.etagSendAllowed(
                manual,
                prefs.getInt(KEY_ETAG_MODE, -1) == mode,
                prefs.getLong(KEY_ETAG_INSTALLED, -1)
                        == installedVersionCode(),
                outcomeRepresented);
        HttpResult result = fetch(UpdatePolicy.RELEASES_API,
                UpdatePolicy.MAX_METADATA_BYTES,
                sendEtag ? prefs.getString(KEY_ETAG, "") : "",
                true);
        if (result.notModified) {
            if (!UpdatePolicy.etag304Consistent(existing != null,
                    "none".equals(prefs.getString(
                            KEY_ETAG_OUTCOME, "")))) {
                // Inconsistent 304 (state lost after ETag stored):
                // refetch unconditionally once instead of starving.
                return checkNowInner(manual, mode, false);
            }
            recordCheckTime();
            if (existing == null) setStatus("up-to-date", "");
            else if (isReadyFile(existing)) {
                if (!"backup-required".equals(status())) {
                    setStatus("ready", "");
                }
            } else {
                setStatus("available", "");
            }
            maybeNotify(manual);
            return maybeAutoDownload(existing);
        }

        JSONArray releases = parseReleaseList(result.body);
        List<JSONObject> candidates = new ArrayList<>();
        for (int i = 0; i < releases.length(); i++) {
            JSONObject release = releases.getJSONObject(i);
            String tag = release.getString("tag_name");
            if (release.getBoolean("draft")
                    || release.getBoolean("prerelease")
                    || !UpdatePolicy.isStableTag(tag)) {
                continue;
            }
            String version = tag.substring(1);
            int cmp = UpdatePolicy.compareStableVersions(
                    version, installedVersionName());
            if (cmp == Integer.MIN_VALUE || cmp <= 0) continue;
            candidates.add(release);
        }
        Collections.sort(candidates, (a, b) -> {
            try {
                return UpdatePolicy.compareStableVersions(
                        b.getString("tag_name").substring(1),
                        a.getString("tag_name").substring(1));
            } catch (Exception e) {
                return 0;
            }
        });

        JSONObject selected = null;
        boolean transientFailure = false;
        boolean brokenNewer = false;
        boolean suppressedNormal = false;
        int attempts = 0;
        for (JSONObject release : candidates) {
            if (attempts >= 10) break;
            attempts++;
            String version = release.getString("tag_name").substring(1);
            try {
                JSONObject candidate = readCandidate(release, version);
                if (mode == UpdatePolicy.MODE_CRUCIAL_ONLY
                        && !candidate.optBoolean("crucial")) {
                    // Normal alerts off: suppress normal releases,
                    // keep looking for a crucial one.
                    suppressedNormal = true;
                    continue;
                }
                selected = candidate;
                break;
            } catch (UpdateException e) {
                if (e.transientFailure) transientFailure = true;
                else brokenNewer = true;
                // Broken newest: fall back to a valid older release.
                if (cancelActive) throw e;
            }
        }

        if (selected == null) {
            if (candidates.isEmpty() || (suppressedNormal
                    && !transientFailure && !brokenNewer)) {
                // Fully validated no-candidate outcome for this mode.
                recordCheckTime();
                storeEtag(result.etag, mode, "none",
                        UpdatePolicy.etagStoreAllowed(true, true,
                                transientFailure, false));
                JSONObject current = available();
                boolean readyValid = current != null
                        && isReadyFile(current);
                if (UpdatePolicy.keepExistingReady(readyValid,
                        current == null ? 0
                                : current.optLong("versionCode", 0),
                        0, false)) {
                    // Never delete a ready verified file on no
                    // candidate (release withdrawn / mode change).
                    if (!"backup-required".equals(status())) {
                        setStatus("ready", "");
                    }
                } else if (mode == UpdatePolicy.MODE_CRUCIAL_ONLY
                        && current != null
                        && !current.optBoolean("crucial")) {
                    // Suppressed normal update stays stored, hidden.
                    setStatus("available", "");
                } else {
                    clearAvailable();
                    deleteUpdateFiles();
                    cancelNotification();
                    setStatus("up-to-date", "");
                }
                maybeNotify(false);
                pushState();
                return true;
            }
            // Broken/transient newer release, no valid fallback:
            // preserve existing available/ready, store no ETag.
            throw new UpdateException(transientFailure
                    ? "check-failed" : "bad-release", transientFailure);
        }

        JSONObject previous = available();
        boolean previousReadyValid = previous != null
                && isReadyFile(previous);
        if (UpdatePolicy.keepExistingReady(previousReadyValid,
                previous.optLong("versionCode", 0),
                selected.optLong("versionCode", 0), true)) {
            recordCheckTime();
            storeEtag(result.etag, mode, "candidate",
                    UpdatePolicy.etagStoreAllowed(true, true,
                            transientFailure, false));
            if (!"backup-required".equals(status())) {
                setStatus("ready", "");
            }
            maybeNotify(manual);
            pushState();
            return true;
        }

        applyCandidate(selected, previous);
        recordCheckTime();
        // B1: ETag only now — list parsed, selected update.json
        // fully validated, no transient failure on the way.
        storeEtag(result.etag, mode, "candidate",
                UpdatePolicy.etagStoreAllowed(true, true,
                        transientFailure, false));
        JSONObject current = available();
        if (isReadyFile(current)) {
            if (!"backup-required".equals(status())) {
                setStatus("ready", "");
            }
        } else {
            setStatus("available", "");
            commit(prefs.edit().putLong(KEY_DOWNLOADED,
                    partFile(current).isFile()
                            ? partFile(current).length() : 0));
        }
        maybeNotify(manual);
        pushState();
        return maybeAutoDownload(current);
    }

    private void recordCheckTime() {
        commit(prefs.edit()
                .putLong(KEY_LAST_CHECK, nowWall())
                .putLong(KEY_LAST_CHECK_ELAPSED, nowElapsed())
                .putLong(KEY_LAST_CHECK_BOOT, bootCount()));
    }

    private void storeEtag(String etag, int mode, String outcome,
                           boolean allowed) {
        if (!allowed || etag == null || etag.isEmpty()
                || etag.length() > 512) {
            if (!allowed) {
                // A previously stored ETag must not 304-starve a
                // state it no longer represents.
                commit(prefs.edit().remove(KEY_ETAG)
                        .remove(KEY_ETAG_OUTCOME));
            }
            return;
        }
        commit(prefs.edit()
                .putString(KEY_ETAG, etag)
                .putInt(KEY_ETAG_MODE, mode)
                .putLong(KEY_ETAG_INSTALLED, installedVersionCode())
                .putString(KEY_ETAG_OUTCOME, outcome));
    }

    private void applyCandidate(JSONObject selected, JSONObject previous)
            throws Exception {
        long now = nowWall();
        boolean sameVersion = previous != null
                && previous.optLong("versionCode", 0)
                        == selected.optLong("versionCode", 0);
        boolean sameFile = sameVersion
                && previous.optString("sha256", "")
                        .equals(selected.optString("sha256", ""))
                && previous.optLong("sizeBytes", 0)
                        == selected.optLong("sizeBytes", 0);
        boolean wasCrucial = previous != null
                && previous.optBoolean("crucial");
        boolean isCrucial = selected.optBoolean("crucial");
        SharedPreferences.Editor editor = prefs.edit()
                .putString(KEY_AVAILABLE, selected.toString());
        if (!sameVersion) {
            editor.putLong(KEY_FIRST_SEEN, now)
                    .putLong(KEY_LATER_UNTIL, 0)
                    .remove(KEY_LATER_WALL)
                    .remove(KEY_LAST_NOTIFIED_KEY)
                    .putLong(KEY_LAST_NOTIFIED, 0)
                    .putLong(KEY_DOWNLOADED, 0)
                    .remove(KEY_BACKUP_VERSION)
                    .remove(KEY_BACKUP_AT)
                    .remove(KEY_BACKUP_TOKEN)
                    .remove(KEY_BACKUP_CHECKSUM)
                    .remove(KEY_PENDING_INSTALL)
                    .putBoolean(KEY_INSTALL_RETRY_ARMED, false);
            cancelNotification();
        } else if (isCrucial && !wasCrucial) {
            // Normal -> crucial: remind now, no Later/skip.
            editor.putLong(KEY_FIRST_SEEN, now)
                    .putLong(KEY_LATER_UNTIL, 0)
                    .remove(KEY_LATER_WALL)
                    .remove(KEY_LAST_NOTIFIED_KEY)
                    .putLong(KEY_LAST_NOTIFIED, 0);
            cancelNotification();
        } else if (!isCrucial && wasCrucial) {
            editor.remove(KEY_LAST_NOTIFIED_KEY)
                    .putLong(KEY_LAST_NOTIFIED, 0);
            cancelNotification();
        }
        if (!sameFile) {
            editor.remove(KEY_BACKUP_VERSION)
                    .remove(KEY_BACKUP_AT)
                    .remove(KEY_BACKUP_TOKEN)
                    .remove(KEY_BACKUP_CHECKSUM);
        }
        commit(editor);
        if (!sameFile) {
            // Keep only files for the selected version; a re-released
            // same-version file with a new hash starts clean.
            if (sameVersion) {
                partFile(selected).delete();
                readyFile(selected).delete();
                revokeInstallerGrant();
            }
            pruneForeignUpdateFiles(selected);
        }
    }

    private boolean maybeAutoDownload(JSONObject available) {
        if (available == null || isReadyFile(available)) return true;
        if (!UpdatePolicy.autoDownloadAllowed(
                available.optBoolean("crucial"),
                prefs.getBoolean(KEY_NORMAL_ALERTS, true), false)) {
            return true;
        }
        int decision = UpdatePolicy.downloadDecision(
                networkKind(), isMetered(), isRoaming(),
                prefs.getBoolean(KEY_ALLOW_MOBILE, false), false, false);
        if (decision == UpdatePolicy.DOWNLOAD_NOW) {
            return downloadNow(false);
        }
        if (decision == UpdatePolicy.DOWNLOAD_ASK_MOBILE) {
            setStatus("awaiting-mobile", "");
            maybeNotify(true);
        } else if (decision == UpdatePolicy.DOWNLOAD_PAUSE_NETWORK) {
            setStatus("paused", "roaming");
        }
        pushState();
        return true;
    }

    private JSONArray parseReleaseList(byte[] body) throws Exception {
        JSONArray releases = new JSONArray(
                new String(body, StandardCharsets.UTF_8));
        if (releases.length() > 20) {
            throw new UpdateException("bad-release");
        }
        for (int i = 0; i < releases.length(); i++) {
            JSONObject release = releases.optJSONObject(i);
            if (release == null
                    || !(release.opt("tag_name") instanceof String)
                    || !(release.opt("draft") instanceof Boolean)
                    || !(release.opt("prerelease") instanceof Boolean)) {
                throw new UpdateException("bad-release");
            }
        }
        return releases;
    }

    private static long strictLong(JSONObject object, String key)
            throws Exception {
        Object value = object.opt(key);
        if (!(value instanceof Number)) {
            throw new UpdateException("bad-release");
        }
        double d = ((Number) value).doubleValue();
        long l = ((Number) value).longValue();
        if (d != (double) l) throw new UpdateException("bad-release");
        return l;
    }

    private static String strictString(JSONObject object, String key)
            throws Exception {
        Object value = object.opt(key);
        if (!(value instanceof String)) {
            throw new UpdateException("bad-release");
        }
        return (String) value;
    }

    private JSONObject readCandidate(JSONObject release, String version)
            throws Exception {
        String tag = release.getString("tag_name");
        JSONArray assets = release.optJSONArray("assets");
        if (assets == null || assets.length() == 0
                || assets.length() > 20) {
            throw new UpdateException("bad-release");
        }
        JSONObject apkAsset = null;
        JSONObject jsonAsset = null;
        String apkName = "Class-Attendance-v" + version + ".apk";
        java.util.Set<String> names = new java.util.HashSet<>();
        for (int i = 0; i < assets.length(); i++) {
            JSONObject asset = assets.optJSONObject(i);
            if (asset == null) throw new UpdateException("bad-release");
            String name = strictString(asset, "name");
            if (!names.add(name)) throw new UpdateException("bad-release");
            if (apkName.equals(name)) apkAsset = asset;
            else if ("update.json".equals(name)) jsonAsset = asset;
        }
        if (apkAsset == null || jsonAsset == null) {
            throw new UpdateException("bad-release");
        }
        String apkUrl = strictString(apkAsset, "browser_download_url");
        String jsonUrl = strictString(jsonAsset, "browser_download_url");
        long assetSize = strictLong(apkAsset, "size");
        long jsonSize = strictLong(jsonAsset, "size");
        if (jsonSize <= 0
                || jsonSize > UpdatePolicy.MAX_UPDATE_JSON_BYTES
                || !UpdatePolicy.isReleaseAssetUrl(apkUrl, apkName)
                || !UpdatePolicy.isReleaseAssetUrl(jsonUrl, "update.json")) {
            throw new UpdateException("bad-release");
        }
        HttpResult jsonResult = fetch(jsonUrl,
                UpdatePolicy.MAX_UPDATE_JSON_BYTES, "", false);
        if (jsonResult.body.length != jsonSize) {
            throw new UpdateException("bad-release");
        }
        JSONObject meta = new JSONObject(
                new String(jsonResult.body, StandardCharsets.UTF_8));
        long versionCode = strictLong(meta, "versionCode");
        long size = strictLong(meta, "sizeBytes");
        long minSdk = strictLong(meta, "minSdk");
        String sha = strictString(meta, "sha256");
        if (!sha.equals(sha.toLowerCase(Locale.US))) {
            throw new UpdateException("bad-release");
        }
        Object crucialValue = meta.opt("crucial");
        if (!(crucialValue instanceof Boolean)) {
            throw new UpdateException("bad-release");
        }
        if (meta.has("targetSdk")
                && strictLong(meta, "targetSdk")
                        < UpdatePolicy.MIN_TARGET_SDK) {
            throw new UpdateException("bad-release");
        }
        if (meta.has("app")) {
            String app = strictString(meta, "app");
            if (!"cr-attendance".equals(app)
                    && !"Class Attendance".equals(app)) {
                throw new UpdateException("bad-release");
            }
        }
        if (meta.has("releaseUrl")) {
            String expected = "https://github.com"
                    + UpdatePolicy.REPO_PATH + "/releases/tag/" + tag;
            if (!expected.equals(strictString(meta, "releaseUrl"))) {
                throw new UpdateException("bad-release");
            }
        }
        Object digestValue = apkAsset.opt("digest");
        if (digestValue != null && !(digestValue instanceof String)) {
            throw new UpdateException("bad-release");
        }
        String digest = digestValue == null ? ""
                : ((String) digestValue).toLowerCase(Locale.US);
        if (!digest.isEmpty()) {
            if (!digest.startsWith("sha256:")
                    || !digest.substring("sha256:".length()).equals(sha)) {
                throw new UpdateException("verification-failed");
            }
        }
        if (!UpdatePolicy.PACKAGE_NAME.equals(strictString(meta, "package"))
                || !"stable".equals(strictString(meta, "channel"))
                || size != assetSize
                || !UpdatePolicy.metadataMatches(
                        tag, false, false,
                        strictString(meta, "versionName"),
                        versionCode, installedVersionCode(),
                        strictString(meta, "apk"), size, sha,
                        (int) minSdk, Build.VERSION.SDK_INT)) {
            throw new UpdateException("bad-release");
        }
        JSONObject available = new JSONObject();
        available.put("versionName", version);
        available.put("versionCode", versionCode);
        available.put("apkName", apkName);
        available.put("apkUrl", apkUrl);
        available.put("sizeBytes", size);
        available.put("sha256", sha);
        available.put("minSdk", (int) minSdk);
        available.put("crucial", (Boolean) crucialValue);
        available.put("notes", cleanNotes(meta, release));
        return available;
    }

    private JSONArray cleanNotes(JSONObject meta, JSONObject release) {
        JSONArray out = new JSONArray();
        JSONArray changes = meta.optJSONArray("changes");
        if (changes != null) {
            for (int i = 0; i < changes.length() && out.length() < 8; i++) {
                Object value = changes.opt(i);
                if (!(value instanceof String)) continue;
                String line = cleanText((String) value, 180);
                if (!line.isEmpty()) out.put(line);
            }
        }
        if (out.length() == 0) {
            Object notesValue = meta.opt("notes");
            String notes = cleanText(notesValue instanceof String
                    ? (String) notesValue : "", 600);
            if (notes.isEmpty()) {
                Object body = release.opt("body");
                notes = cleanText(body instanceof String
                        ? (String) body : "", 600);
            }
            for (String line : notes.split("\\n")) {
                String clean = cleanText(
                        line.replaceFirst("^[-*# ]+", ""), 180);
                if (!clean.isEmpty() && out.length() < 8) out.put(clean);
            }
        }
        return out;
    }

    private static String cleanText(String value, int max) {
        if (value == null) return "";
        String clean = value.replaceAll("[\\p{Cntrl}&&[^\\n]]", " ")
                .trim();
        return clean.length() > max ? clean.substring(0, max) : clean;
    }

    /* ---------------- download + verify (B4) ---------------- */

    private boolean downloadNow(boolean userRequested) {
        JSONObject available = available();
        if (available == null) {
            setStatus("error", "no-update");
            return false;
        }
        if (!UpdatePolicy.networkAllowed(firstStartDone())
                || !UpdatePolicy.autoDownloadAllowed(
                        available.optBoolean("crucial"),
                        prefs.getBoolean(KEY_NORMAL_ALERTS, true),
                        userRequested)) {
            pushState();
            return true;
        }
        if (isReadyFile(available)) {
            if (!"backup-required".equals(status())) {
                setStatus("ready", "");
            }
            maybeNotify(userRequested);
            return true;
        }
        if (readyFile(available).isFile()) {
            readyFile(available).delete();
            revokeInstallerGrant();
        }
        long total = available.optLong("sizeBytes", 0);
        File dir = updateDir();
        File part = partFile(available);
        File done = readyFile(available);
        try {
            if (!dir.exists() && !dir.mkdirs()) {
                throw new UpdateException("storage-failed");
            }
        } catch (UpdateException e) {
            setStatus("error", e.code);
            return false;
        }
        // B4: a complete partial is verified and renamed locally —
        // no Range request, so no 416 trap. An invalid complete
        // partial is reset and downloaded fresh.
        if (part.isFile() && part.length() == total) {
            if (finishDownload(part, done, available)) return true;
            part.delete();
            commit(prefs.edit().putLong(KEY_DOWNLOADED, 0));
        } else if (part.isFile() && part.length() > total) {
            part.delete();
            commit(prefs.edit().putLong(KEY_DOWNLOADED, 0));
        }

        boolean consentMetered = userRequested && (isMetered()
                || isRoaming()
                || networkKind() == UpdatePolicy.NETWORK_MOBILE);
        int decision = UpdatePolicy.downloadDecision(
                networkKind(), isMetered(), isRoaming(),
                prefs.getBoolean(KEY_ALLOW_MOBILE, false),
                userRequested, consentMetered);
        if (decision == UpdatePolicy.DOWNLOAD_WAIT) {
            setStatus("available", "offline");
            return false;
        }
        if (decision == UpdatePolicy.DOWNLOAD_ASK_MOBILE) {
            setStatus("awaiting-mobile", "");
            maybeNotify(true);
            return true;
        }
        if (decision == UpdatePolicy.DOWNLOAD_PAUSE_NETWORK) {
            setStatus("paused", "roaming");
            return false;
        }

        cancelActive = false;
        operationDeadlineElapsed = nowElapsed()
                + UpdatePolicy.DOWNLOAD_TOTAL_DEADLINE_MS;
        setStatus("downloading", "");
        pushState();
        boolean retriedFresh = false;
        try {
            while (true) {
                long existing = part.isFile() ? part.length() : 0;
                if (existing == total) {
                    if (finishDownload(part, done, available)) {
                        return true;
                    }
                    part.delete();
                    existing = 0;
                }
                HttpURLConnection connection = openFollowingRedirects(
                        available.optString("apkUrl", ""), existing,
                        "", false);
                activeConnection = connection;
                try {
                    int code = connection.getResponseCode();
                    String contentRange =
                            connection.getHeaderField("Content-Range");
                    long[] range = UpdatePolicy
                            .parseContentRange(contentRange);
                    long rangeTotal = range == null ? -1 : range[2];
                    int rangeDecision = UpdatePolicy.rangeDecision(
                            existing, total, code, rangeTotal);
                    if (code == 416
                            || rangeDecision
                                    == UpdatePolicy.RANGE_RESET) {
                        // B4: 416 with a short partial (or a lying
                        // Content-Range) resets and retries fresh
                        // once instead of trapping forever.
                        connection.disconnect();
                        part.delete();
                        commit(prefs.edit().putLong(KEY_DOWNLOADED, 0));
                        if (retriedFresh) {
                            throw new UpdateException(
                                    "download-failed", true);
                        }
                        retriedFresh = true;
                        continue;
                    }
                    boolean resumed = rangeDecision
                            == UpdatePolicy.RANGE_RESUME;
                    if (resumed && !UpdatePolicy.contentRangeMatches(
                            contentRange, existing, total)) {
                        connection.disconnect();
                        part.delete();
                        if (retriedFresh) {
                            throw new UpdateException(
                                    "download-failed", true);
                        }
                        retriedFresh = true;
                        continue;
                    }
                    if (code != 200 && code != 206) {
                        throw new UpdateException(
                                "download-failed", true);
                    }
                    long contentLength = connection.getContentLength();
                    long expectedLength = resumed
                            ? total - existing : total;
                    if (contentLength >= 0
                            && contentLength != expectedLength) {
                        throw new UpdateException(
                                "download-failed", true);
                    }
                    long written = resumed ? existing : 0;
                    commit(prefs.edit().putLong(KEY_DOWNLOADED, written));
                    long lastNetworkCheck = nowElapsed();
                    try (InputStream in = connection.getInputStream();
                         OutputStream out = new FileOutputStream(
                                 part, resumed)) {
                        byte[] buffer = new byte[32 * 1024];
                        int n;
                        while ((n = in.read(buffer)) >= 0) {
                            if (cancelActive) {
                                out.flush();
                                setStatus("paused", "");
                                commit(prefs.edit().putLong(
                                        KEY_DOWNLOADED, written));
                                return true;
                            }
                            if (UpdatePolicy.operationDeadlineExceeded(
                                    operationDeadlineElapsed
                                            - UpdatePolicy
                                                    .DOWNLOAD_TOTAL_DEADLINE_MS,
                                    nowElapsed(),
                                    UpdatePolicy
                                            .DOWNLOAD_TOTAL_DEADLINE_MS)) {
                                out.flush();
                                setStatus("paused", "download-timeout");
                                return false;
                            }
                            long nowMs = nowElapsed();
                            if (nowMs - lastNetworkCheck >= 1000L) {
                                lastNetworkCheck = nowMs;
                                if (UpdatePolicy.handoverPause(
                                        networkKind(), isMetered(),
                                        isRoaming(),
                                        prefs.getBoolean(
                                                KEY_ALLOW_MOBILE, false),
                                        userRequested,
                                        consentMetered)) {
                                    out.flush();
                                    setStatus(isRoaming()
                                            ? "paused"
                                            : "awaiting-mobile",
                                            isRoaming() ? "roaming" : "");
                                    commit(prefs.edit().putLong(
                                            KEY_DOWNLOADED, written));
                                    maybeNotify(true);
                                    return false;
                                }
                            }
                            written += n;
                            if (written > total
                                    || written > UpdatePolicy
                                            .MAX_APK_BYTES) {
                                part.delete();
                                throw new UpdateException(
                                        "verification-failed");
                            }
                            out.write(buffer, 0, n);
                            prefs.edit().putLong(
                                    KEY_DOWNLOADED, written).apply();
                            if (nowMs - lastProgressPush > 250L) {
                                lastProgressPush = nowMs;
                                pushState();
                            }
                        }
                        out.flush();
                        if (out instanceof FileOutputStream) {
                            ((FileOutputStream) out).getFD().sync();
                        }
                    }
                    if (cancelActive) {
                        setStatus("paused", "");
                        return true;
                    }
                    if (written != total || part.length() != total) {
                        setStatus("paused", "download-interrupted");
                        commit(prefs.edit().putLong(KEY_DOWNLOADED,
                                part.isFile() ? part.length() : 0));
                        return false;
                    }
                    if (finishDownload(part, done, available)) {
                        return true;
                    }
                    // Verification failed. A resumed partial may be
                    // corrupt at the seam: reset and retry fresh
                    // once; a fresh download failing is terminal.
                    part.delete();
                    done.delete();
                    commit(prefs.edit().putLong(KEY_DOWNLOADED, 0));
                    if (resumed && !retriedFresh) {
                        retriedFresh = true;
                        continue;
                    }
                    setStatus("error", "verification-failed");
                    return false;
                } finally {
                    activeConnection = null;
                    try { connection.disconnect(); }
                    catch (Exception ignored) {}
                }
            }
        } catch (UpdateException e) {
            if ("verification-failed".equals(e.code)) {
                part.delete();
                done.delete();
                commit(prefs.edit().putLong(KEY_DOWNLOADED, 0));
            }
            setStatus("error", e.code);
            return false;
        } catch (Exception e) {
            if (cancelActive) {
                setStatus("paused", "");
                return true;
            }
            setStatus("paused", "download-interrupted");
            commit(prefs.edit().putLong(KEY_DOWNLOADED,
                    part.isFile() ? Math.min(part.length(), total) : 0));
            return false;
        } finally {
            operationDeadlineElapsed = 0;
            pushState();
        }
    }

    /** Verify a complete file and rename it to ready. */
    private boolean finishDownload(File part, File done,
                                   JSONObject available) {
        if (!verifyApk(part, available)) return false;
        if (cancelActive) {
            setStatus("paused", "");
            return true;
        }
        try {
            if (done.exists()) done.delete();
            if (!part.renameTo(done)) {
                try (InputStream in = new FileInputStream(part);
                     OutputStream out = new FileOutputStream(done)) {
                    byte[] buffer = new byte[32 * 1024];
                    int n;
                    while ((n = in.read(buffer)) >= 0) {
                        out.write(buffer, 0, n);
                    }
                    out.flush();
                    if (out instanceof FileOutputStream) {
                        ((FileOutputStream) out).getFD().sync();
                    }
                }
                if (!verifyApk(done, available)) {
                    done.delete();
                    return false;
                }
                part.delete();
            }
        } catch (Exception e) {
            return false;
        }
        commit(prefs.edit().putLong(KEY_DOWNLOADED,
                available.optLong("sizeBytes", 0)));
        if (!"backup-required".equals(status())) {
            setStatus("ready", "");
        }
        maybeNotify(true);
        pushState();
        return true;
    }

    private boolean isReadyFile(JSONObject available) {
        File done = readyFile(available);
        return done.isFile()
                && done.length() == available.optLong("sizeBytes", -1)
                && verifyApk(done, available);
    }

    private boolean verifyApk(File file, JSONObject available) {
        try {
            if (!file.isFile()
                    || file.length() != available.optLong("sizeBytes", -1)) {
                return false;
            }
            String sha = sha256(file);
            if (!available.optString("sha256", "").equals(sha)) {
                return false;
            }
            PackageManager pm = appContext.getPackageManager();
            int flags = PackageManager.GET_PERMISSIONS
                    | PackageManager.GET_ACTIVITIES
                    | PackageManager.GET_RECEIVERS
                    | PackageManager.GET_SERVICES
                    | PackageManager.GET_PROVIDERS;
            if (Build.VERSION.SDK_INT >= 28) {
                flags |= PackageManager.GET_SIGNING_CERTIFICATES;
            } else {
                flags |= PackageManager.GET_SIGNATURES;
            }
            PackageInfo archive = pm.getPackageArchiveInfo(
                    file.getAbsolutePath(), flags);
            if (archive == null || archive.applicationInfo == null) {
                return false;
            }
            long archiveCode = Build.VERSION.SDK_INT >= 28
                    ? archive.getLongVersionCode() : archive.versionCode;
            int minSdk = Build.VERSION.SDK_INT >= 24
                    ? archive.applicationInfo.minSdkVersion
                    : available.optInt("minSdk", 21);
            String cert = archiveCertSha256(archive);
            String installedCert = installedCertSha256();
            if (!UpdatePolicy.archiveMatches(
                    archive.packageName, archive.versionName, archiveCode,
                    available.optLong("versionCode", 0),
                    installedVersionCode(), minSdk, Build.VERSION.SDK_INT,
                    archive.requestedPermissions, cert, installedCert)
                    || !available.optString("versionName", "")
                            .equals(archive.versionName)) {
                return false;
            }
            ApplicationInfo app = archive.applicationInfo;
            List<String> components = new ArrayList<>();
            List<Boolean> exported = new ArrayList<>();
            if (archive.activities != null) {
                for (ActivityInfo info : archive.activities) {
                    components.add(info.name);
                    exported.add(info.exported);
                }
            }
            if (archive.receivers != null) {
                for (ActivityInfo info : archive.receivers) {
                    components.add(info.name);
                    exported.add(info.exported);
                }
            }
            if (archive.services != null) {
                for (ServiceInfo info : archive.services) {
                    components.add(info.name);
                    exported.add(info.exported);
                }
            }
            if (archive.providers != null) {
                for (ProviderInfo info : archive.providers) {
                    components.add(info.name);
                    exported.add(info.exported);
                }
            }
            boolean[] exportedArray = new boolean[exported.size()];
            for (int i = 0; i < exported.size(); i++) {
                exportedArray[i] = exported.get(i);
            }
            boolean debuggable = (app.flags
                    & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
            boolean allowBackup = (app.flags
                    & ApplicationInfo.FLAG_ALLOW_BACKUP) != 0;
            boolean cleartext = (app.flags
                    & ApplicationInfo.FLAG_USES_CLEARTEXT_TRAFFIC) != 0;
            return UpdatePolicy.archiveSecurityMatches(
                    app.targetSdkVersion, debuggable, allowBackup,
                    cleartext,
                    components.toArray(new String[0]), exportedArray,
                    hasNativeLibs(file));
        } catch (Exception e) {
            return false;
        }
    }

    private boolean hasNativeLibs(File file) throws Exception {
        try (ZipFile zip = new ZipFile(file)) {
            Enumeration<? extends ZipEntry> entries = zip.entries();
            while (entries.hasMoreElements()) {
                String name = entries.nextElement().getName();
                String lower = name.toLowerCase(Locale.US);
                if (lower.startsWith("lib/") || lower.endsWith(".so")) {
                    return true;
                }
            }
        }
        return false;
    }

    private String archiveCertSha256(PackageInfo info) throws Exception {
        List<byte[]> certs = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 28) {
            if (info.signingInfo == null
                    || info.signingInfo.hasMultipleSigners()
                    || info.signingInfo.hasPastSigningCertificates()) {
                return "";
            }
            Signature[] signatures = info.signingInfo
                    .getApkContentsSigners();
            if (signatures == null) return "";
            for (Signature signature : signatures) {
                certs.add(signature.toByteArray());
            }
        } else {
            if (info.signatures == null) return "";
            for (Signature signature : info.signatures) {
                certs.add(signature.toByteArray());
            }
        }
        if (certs.size() != 1) return "";
        return hex(MessageDigest.getInstance("SHA-256")
                .digest(certs.get(0)));
    }

    private String installedCertSha256() {
        try {
            PackageManager pm = appContext.getPackageManager();
            int flags = Build.VERSION.SDK_INT >= 28
                    ? PackageManager.GET_SIGNING_CERTIFICATES
                    : PackageManager.GET_SIGNATURES;
            PackageInfo info = pm.getPackageInfo(
                    appContext.getPackageName(), flags);
            return archiveCertSha256(info);
        } catch (Exception e) {
            return "";
        }
    }

    private static String sha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) {
            byte[] buffer = new byte[32 * 1024];
            int n;
            while ((n = in.read(buffer)) >= 0) digest.update(buffer, 0, n);
        }
        return hex(digest.digest());
    }

    private static String hex(byte[] bytes) {
        StringBuilder out = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) out.append(String.format(Locale.US, "%02x", b));
        return out.toString();
    }

    /* ---------------- install ---------------- */

    boolean backupGateSatisfied() {
        JSONObject available = available();
        return available != null
                && prefs.getLong(KEY_BACKUP_VERSION, 0)
                        == available.optLong("versionCode", -1)
                && prefs.getLong(KEY_BACKUP_AT, 0) > 0
                && !prefs.getString(KEY_BACKUP_TOKEN, "").isEmpty();
    }

    boolean backupGateSatisfied(String dataToken) {
        return backupGateSatisfied() && dataToken != null
                && dataToken.equals(
                        prefs.getString(KEY_BACKUP_TOKEN, ""));
    }

    String backupVerifiedToken() {
        return prefs.getString(KEY_BACKUP_TOKEN, "");
    }

    /** Single-flight installer entry. The verified-backup gate is
        enforced here as well as in MainActivity, so no bridge path
        can reach the installer without it. Re-entry while the
        installer is opening/open returns "busy" and never writes a
        second backup. */
    String installReady() {
        return installReady(backupVerifiedToken());
    }

    String installReady(String dataToken) {
        if (!installBusy.compareAndSet(false, true)) return "busy";
        try {
            JSONObject available = available();
            if (available == null || !isReadyFile(available)) {
                setStatus("available", "not-downloaded");
                pushState();
                return "not-downloaded";
            }
            if (!backupGateSatisfied(dataToken)) {
                setStatus("backup-required", "backup-required");
                pushState();
                return "backup-required";
            }
            if (Build.VERSION.SDK_INT >= 26
                    && !appContext.getPackageManager()
                            .canRequestPackageInstalls()) {
                commit(prefs.edit()
                        .putBoolean(KEY_INSTALL_RETRY_ARMED, true));
                setStatus("install-permission", "");
                pushState();
                return "install-permission";
            }
            File file = readyFile(available);
            Uri uri = Uri.parse("content://com.spark.crattendance.updates/"
                    + file.getName());
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri,
                    "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                    | Intent.FLAG_ACTIVITY_NEW_TASK);
            intent.setClipData(android.content.ClipData.newUri(
                    appContext.getContentResolver(),
                    "Class Attendance update", uri));
            // Explicit installer component: the verified APK goes
            // only to a system package installer, never to whatever
            // app claims the APK MIME type.
            ComponentName installer = chooseInstallerComponent(intent);
            if (installer == null) {
                setStatus("error", "installer-failed");
                pushState();
                return "installer-failed";
            }
            intent.setComponent(installer);
            intent.setPackage(installer.getPackageName());
            try {
                revokeInstallerGrant();
                appContext.grantUriPermission(
                        installer.getPackageName(), uri,
                        Intent.FLAG_GRANT_READ_URI_PERMISSION);
                commit(prefs.edit()
                        .putLong(KEY_PENDING_INSTALL,
                                available.optLong("versionCode", 0))
                        .putString(KEY_INSTALLER_PACKAGE,
                                installer.getPackageName())
                        .putBoolean(KEY_INSTALL_RETRY_ARMED, false)
                        .putString(KEY_WHATS_NEW_VERSION,
                                available.optString("versionName", ""))
                        .putString(KEY_WHATS_NEW_NOTES,
                                available.optJSONArray("notes") == null
                                        ? "[]"
                                        : available.optJSONArray("notes")
                                                .toString()));
                setStatus("installing", "");
                appContext.startActivity(intent);
                pushState();
                return "installer-opened";
            } catch (Exception e) {
                revokeInstallerGrant();
                setStatus("error", "installer-failed");
                pushState();
                return "installer-failed";
            }
        } finally {
            installBusy.set(false);
        }
    }

    private ComponentName chooseInstallerComponent(Intent intent) {
        try {
            PackageManager pm = appContext.getPackageManager();
            List<ResolveInfo> resolved = pm.queryIntentActivities(
                    intent, PackageManager.MATCH_DEFAULT_ONLY);
            if (resolved == null || resolved.isEmpty()) return null;
            String[] packages = new String[resolved.size()];
            boolean[] system = new boolean[resolved.size()];
            for (int i = 0; i < resolved.size(); i++) {
                ActivityInfo info = resolved.get(i).activityInfo;
                packages[i] = info == null ? null : info.packageName;
                system[i] = info != null && info.applicationInfo != null
                        && (info.applicationInfo.flags
                                & ApplicationInfo.FLAG_SYSTEM) != 0;
            }
            int index = UpdatePolicy.chooseInstaller(packages, system);
            if (index < 0) return null;
            ActivityInfo chosen = resolved.get(index).activityInfo;
            return new ComponentName(chosen.packageName, chosen.name);
        } catch (Exception e) {
            return null;
        }
    }

    private void revokeInstallerGrant() {
        try {
            JSONObject available = available();
            if (available != null) {
                Uri uri = Uri.parse(
                        "content://com.spark.crattendance.updates/"
                                + readyFile(available).getName());
                appContext.revokeUriPermission(uri,
                        Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }
        } catch (Exception ignored) {}
    }

    void openInstallPermissionSettings() {
        commit(prefs.edit().putBoolean(KEY_INSTALL_RETRY_ARMED, true));
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= 26) {
                intent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:"
                                + appContext.getPackageName()));
            } else {
                intent = new Intent(
                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:"
                                + appContext.getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            appContext.startActivity(intent);
        } catch (Exception ignored) {}
    }

    /** Returning from unknown-apps settings with permission granted
        does NOT reuse the earlier backup: records may have changed
        and the file may be gone. It returns to backup-required so
        the next Install tap writes a truly fresh verified backup
        for the current data before the installer opens. */
    boolean maybeRetryInstallAfterPermission() {
        if (!prefs.getBoolean(KEY_INSTALL_RETRY_ARMED, false)) {
            return false;
        }
        if (!"install-permission".equals(status())) return false;
        if (Build.VERSION.SDK_INT >= 26
                && !appContext.getPackageManager()
                        .canRequestPackageInstalls()) {
            return false;
        }
        commit(prefs.edit().putBoolean(KEY_INSTALL_RETRY_ARMED, false)
                .remove(KEY_BACKUP_VERSION)
                .remove(KEY_BACKUP_AT)
                .remove(KEY_BACKUP_TOKEN)
                .remove(KEY_BACKUP_CHECKSUM));
        setStatus("backup-required", "backup-required");
        pushState();
        return false;
    }

    /* ---------------- notifications ---------------- */

    private boolean notificationsAllowed() {
        boolean permission = Build.VERSION.SDK_INT < 33
                || appContext.checkSelfPermission(
                        "android.permission.POST_NOTIFICATIONS")
                        == PackageManager.PERMISSION_GRANTED;
        boolean systemEnabled = true;
        boolean channelBlocked = false;
        try {
            NotificationManager manager = (NotificationManager)
                    appContext.getSystemService(
                            Context.NOTIFICATION_SERVICE);
            if (manager == null) return false;
            if (Build.VERSION.SDK_INT >= 24) {
                systemEnabled = manager.areNotificationsEnabled();
            }
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel channel =
                        manager.getNotificationChannel(CHANNEL_ID);
                channelBlocked = channel != null
                        && channel.getImportance()
                                == NotificationManager.IMPORTANCE_NONE;
            }
        } catch (Exception ignored) {}
        return UpdatePolicy.notificationPostAllowed(
                permission, systemEnabled, channelBlocked);
    }

    private void recordNotified(JSONObject available) {
        boolean ready = "ready".equals(status())
                || "backup-required".equals(status())
                || "install-permission".equals(status());
        commit(prefs.edit()
                .putLong(KEY_LAST_NOTIFIED, nowWall())
                .putLong(KEY_LAST_NOTIFIED_WALL, nowWall())
                .putLong(KEY_LAST_NOTIFIED_ELAPSED, nowElapsed())
                .putLong(KEY_LAST_NOTIFIED_BOOT, bootCount())
                .putString(KEY_LAST_NOTIFIED_KEY,
                        UpdatePolicy.notificationKey(
                                available.optLong("versionCode", 0),
                                available.optBoolean("crucial"), ready)));
    }

    private void maybeNotify(boolean force) {
        JSONObject available = available();
        if (available == null || !firstStartDone()) return;
        boolean crucial = available.optBoolean("crucial");
        boolean visible = UpdatePolicy.alertVisible(true, crucial,
                prefs.getBoolean(KEY_NORMAL_ALERTS, true),
                laterActive() ? nowWall() + 1 : 0, nowWall());
        if (!visible) {
            if (!crucial) cancelNotification();
            return;
        }
        boolean ready = "ready".equals(status())
                || "backup-required".equals(status())
                || "install-permission".equals(status());
        String key = UpdatePolicy.notificationKey(
                available.optLong("versionCode", 0), crucial, ready);
        boolean unseen = UpdatePolicy.notificationUnseen(
                prefs.getString(KEY_LAST_NOTIFIED_KEY, ""), key);
        long sinceNotified = UpdatePolicy.durationSince(
                prefs.getLong(KEY_LAST_NOTIFIED_WALL, 0),
                prefs.getLong(KEY_LAST_NOTIFIED_ELAPSED, 0),
                prefs.getLong(KEY_LAST_NOTIFIED_BOOT, -1),
                nowWall(), nowElapsed(), bootCount());
        boolean due = unseen || UpdatePolicy.reminderDueDuration(
                true, crucial, sinceNotified,
                prefs.getLong(KEY_LAST_NOTIFIED_WALL, 0) > 0);
        if (!due && !force) return;
        if (!due && force && !unseen) return;
        if (!notificationsAllowed()) {
            // Denied/blocked: stay unseen, never mark notified.
            return;
        }
        try {
            NotificationManager manager = (NotificationManager)
                    appContext.getSystemService(
                            Context.NOTIFICATION_SERVICE);
            if (manager == null) return;
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel channel = new NotificationChannel(
                        CHANNEL_ID, "Updates",
                        NotificationManager.IMPORTANCE_DEFAULT);
                channel.setDescription(
                        "Class Attendance update alerts");
                manager.createNotificationChannel(channel);
                NotificationChannel created =
                        manager.getNotificationChannel(CHANNEL_ID);
                if (created != null && created.getImportance()
                        == NotificationManager.IMPORTANCE_NONE) {
                    return;
                }
            }
            long versionCode = available.optLong("versionCode", 0);
            Intent open = new Intent(appContext, MainActivity.class);
            open.putExtra(EXTRA_OPEN_UPDATES, true);
            open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT
                    | (Build.VERSION.SDK_INT >= 23
                            ? PendingIntent.FLAG_IMMUTABLE : 0);
            PendingIntent content = PendingIntent.getActivity(
                    appContext, 1, open, pendingFlags);
            Intent dismissed = new Intent(appContext,
                    UpdateActionReceiver.class);
            dismissed.setAction(ACTION_DISMISSED);
            dismissed.putExtra(EXTRA_VERSION_CODE, versionCode);
            PendingIntent deleteIntent = PendingIntent.getBroadcast(
                    appContext, 4, dismissed, pendingFlags);
            String version = available.optString("versionName", "");
            String title = crucial
                    ? "Crucial update required" : "Update available";
            String text = ready
                    ? "Version " + version + " is ready to install."
                    : "Version " + version + " is available.";
            if (crucial) {
                text += " Please update soon. Attendance keeps"
                        + " working until you do.";
            }
            Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                    ? new Notification.Builder(appContext, CHANNEL_ID)
                    : new Notification.Builder(appContext);
            builder.setSmallIcon(R.drawable.ic_stat_update)
                    .setContentTitle(title)
                    .setContentText(text)
                    .setStyle(new Notification.BigTextStyle()
                            .bigText(text))
                    .setContentIntent(content)
                    .setDeleteIntent(deleteIntent)
                    .setAutoCancel(true)
                    .setOnlyAlertOnce(false);
            if (!ready) {
                Intent download = new Intent(appContext,
                        UpdateActionReceiver.class);
                download.setAction(ACTION_DOWNLOAD);
                download.putExtra(EXTRA_VERSION_CODE, versionCode);
                builder.addAction(0, downloadLabel(),
                        PendingIntent.getBroadcast(appContext, 2,
                                download, pendingFlags));
            }
            if (!crucial) {
                Intent later = new Intent(appContext,
                        UpdateActionReceiver.class);
                later.setAction(ACTION_LATER);
                later.putExtra(EXTRA_VERSION_CODE, versionCode);
                builder.addAction(0, "Later",
                        PendingIntent.getBroadcast(appContext, 3,
                                later, pendingFlags));
            }
            manager.notify(NOTIFICATION_ID, builder.build());
            if (UpdatePolicy.notificationMarkSeen(true)) {
                recordNotified(available);
            }
        } catch (Exception ignored) {}
    }

    /** Notification Download on a costly network is metered
        consent, so the action says so; on Wi-Fi it is plain. */
    private String downloadLabel() {
        boolean costly = isMetered() || isRoaming()
                || networkKind() == UpdatePolicy.NETWORK_MOBILE;
        return costly ? "Download on mobile data" : "Download";
    }

    private void cancelNotification() {
        try {
            NotificationManager manager = (NotificationManager)
                    appContext.getSystemService(
                            Context.NOTIFICATION_SERVICE);
            if (manager != null) manager.cancel(NOTIFICATION_ID);
        } catch (Exception ignored) {}
    }

    /* ---------------- state ---------------- */

    String status() {
        return prefs.getString(KEY_STATUS, "idle");
    }

    private void setStatus(String status, String error) {
        commit(prefs.edit()
                .putString(KEY_STATUS, status)
                .putString(KEY_ERROR, error == null ? "" : error));
    }

    JSONObject available() {
        String raw = prefs.getString(KEY_AVAILABLE, "");
        if (raw == null || raw.isEmpty()) return null;
        try {
            return new JSONObject(raw);
        } catch (Exception e) {
            return null;
        }
    }

    private void clearAvailable() {
        commit(prefs.edit()
                .remove(KEY_AVAILABLE)
                .remove(KEY_FIRST_SEEN)
                .remove(KEY_LATER_UNTIL)
                .remove(KEY_LATER_WALL)
                .remove(KEY_LAST_NOTIFIED_KEY)
                .remove(KEY_BACKUP_VERSION)
                .remove(KEY_BACKUP_AT)
                .remove(KEY_BACKUP_TOKEN)
                .remove(KEY_BACKUP_CHECKSUM)
                .putLong(KEY_DOWNLOADED, 0));
    }

    String stateJson() {
        try {
            JSONObject state = new JSONObject();
            JSONObject available = available();
            long now = nowWall();
            boolean crucial = available != null
                    && available.optBoolean("crucial");
            boolean alert = available != null
                    && UpdatePolicy.alertVisible(true, crucial,
                            prefs.getBoolean(KEY_NORMAL_ALERTS, true),
                            laterActive() ? now + 1 : 0, now);
            state.put("currentVersion", installedVersionName());
            state.put("currentVersionCode", installedVersionCode());
            state.put("status", status());
            state.put("error", prefs.getString(KEY_ERROR, ""));
            state.put("busy", busy.get());
            state.put("lastCheckedAt", prefs.getLong(KEY_LAST_CHECK, 0));
            state.put("firstStartDone", firstStartDone());
            state.put("normalAlerts",
                    prefs.getBoolean(KEY_NORMAL_ALERTS, true));
            state.put("allowMobileDownload",
                    prefs.getBoolean(KEY_ALLOW_MOBILE, false));
            long laterWall = prefs.getLong(KEY_LATER_WALL, 0);
            state.put("laterUntil", !laterActive() ? 0
                    : laterWall <= 0
                            ? prefs.getLong(KEY_LATER_UNTIL, 0)
                            : now + Math.max(0L,
                                    UpdatePolicy.NORMAL_LATER_MS
                                            - UpdatePolicy.durationSince(
                                                    laterWall,
                                                    prefs.getLong(
                                                            KEY_LATER_ELAPSED,
                                                            0),
                                                    prefs.getLong(
                                                            KEY_LATER_BOOT,
                                                            -1),
                                                    now, nowElapsed(),
                                                    bootCount())));
            state.put("alertVisible", alert);
            state.put("dotVisible", alert);
            // Defect 100: crucial never blocks; no blocked state.
            state.put("blocked", false);
            state.put("backupVerified", backupGateSatisfied());
            state.put("hasBackupFolder", hasBackupFolder());
            state.put("notificationsAllowed", notificationsAllowed());
            state.put("installPermissionNeeded",
                    Build.VERSION.SDK_INT >= 26
                            && !appContext.getPackageManager()
                                    .canRequestPackageInstalls());
            if (available != null) {
                JSONObject copy = new JSONObject(available.toString());
                copy.remove("apkUrl");
                state.put("available", copy);
                long total = available.optLong("sizeBytes", 0);
                long downloaded;
                String currentStatus = status();
                if ("ready".equals(currentStatus)
                        || "backup-required".equals(currentStatus)
                        || "install-permission".equals(currentStatus)
                        || "installing".equals(currentStatus)) {
                    downloaded = total;
                } else if (partFile(available).isFile()) {
                    downloaded = Math.min(
                            partFile(available).length(), total);
                } else {
                    downloaded = prefs.getLong(KEY_DOWNLOADED, 0);
                }
                state.put("downloadedBytes", downloaded);
                state.put("progress", total <= 0 ? 0
                        : Math.min(100L, downloaded * 100L / total));
            } else {
                state.put("available", JSONObject.NULL);
                state.put("downloadedBytes", 0);
                state.put("progress", 0);
            }
            state.put("whatsNewVersion",
                    prefs.getString(KEY_WHATS_NEW_VERSION, ""));
            JSONArray notes;
            try {
                notes = new JSONArray(
                        prefs.getString(KEY_WHATS_NEW_NOTES, "[]"));
            } catch (Exception e) {
                notes = new JSONArray();
            }
            state.put("whatsNewNotes", notes);
            return state.toString();
        } catch (Exception e) {
            return "{\"status\":\"error\",\"error\":\"state-failed\"}";
        }
    }

    private boolean hasBackupFolder() {
        try {
            SharedPreferences nativePrefs =
                    appContext.getSharedPreferences(
                            "cr-attendance-native", Context.MODE_PRIVATE);
            String tree = nativePrefs.getString("safTreeUri", null);
            if (tree == null) return false;
            Uri uri = Uri.parse(tree);
            for (android.content.UriPermission permission
                    : appContext.getContentResolver()
                            .getPersistedUriPermissions()) {
                if (permission.isWritePermission()
                        && uri.equals(permission.getUri())) {
                    return true;
                }
            }
        } catch (Exception ignored) {}
        return false;
    }

    private void pushState() {
        Listener current = listener;
        if (current != null) current.onUpdateState(stateJson());
    }

    /* ---------------- network helpers ---------------- */

    private NetworkInfo activeNetworkInfo() {
        try {
            ConnectivityManager manager = (ConnectivityManager)
                    appContext.getSystemService(
                            Context.CONNECTIVITY_SERVICE);
            return manager == null ? null
                    : manager.getActiveNetworkInfo();
        } catch (Exception e) {
            return null;
        }
    }

    private int networkKind() {
        NetworkInfo info = activeNetworkInfo();
        if (info == null || !info.isConnected()) {
            return UpdatePolicy.NETWORK_NONE;
        }
        if (info.getType() == ConnectivityManager.TYPE_WIFI) {
            return UpdatePolicy.NETWORK_WIFI;
        }
        if (info.getType() == ConnectivityManager.TYPE_MOBILE) {
            return UpdatePolicy.NETWORK_MOBILE;
        }
        return UpdatePolicy.NETWORK_OTHER;
    }

    private boolean isMetered() {
        try {
            ConnectivityManager manager = (ConnectivityManager)
                    appContext.getSystemService(
                            Context.CONNECTIVITY_SERVICE);
            return manager == null || manager.isActiveNetworkMetered();
        } catch (Exception e) {
            return true;
        }
    }

    private boolean isRoaming() {
        try {
            if (Build.VERSION.SDK_INT >= 23) {
                ConnectivityManager manager = (ConnectivityManager)
                        appContext.getSystemService(
                                Context.CONNECTIVITY_SERVICE);
                if (manager != null) {
                    Network network = manager.getActiveNetwork();
                    NetworkCapabilities caps = network == null ? null
                            : manager.getNetworkCapabilities(network);
                    if (caps != null) {
                        return !caps.hasCapability(NetworkCapabilities
                                .NET_CAPABILITY_NOT_ROAMING);
                    }
                }
            }
            NetworkInfo info = activeNetworkInfo();
            return info != null && info.isRoaming();
        } catch (Exception e) {
            return false;
        }
    }

    private static final class HttpResult {
        byte[] body;
        String etag;
        boolean notModified;
    }

    private static final class UpdateException extends Exception {
        final String code;
        final boolean transientFailure;
        UpdateException(String code) {
            this(code, false);
        }
        UpdateException(String code, boolean transientFailure) {
            super(code);
            this.code = code;
            this.transientFailure = transientFailure;
        }
    }

    private void checkDeadlineAndCancel() throws UpdateException {
        if (cancelActive) {
            throw new UpdateException("cancelled", true);
        }
        if (operationDeadlineElapsed > 0
                && nowElapsed() >= operationDeadlineElapsed) {
            throw new UpdateException("check-timeout", true);
        }
    }

    private HttpResult fetch(String url, int cap, String etag,
                             boolean metadata) throws Exception {
        HttpURLConnection connection =
                openFollowingRedirects(url, 0, etag, metadata);
        activeConnection = connection;
        try {
            int code = connection.getResponseCode();
            if (code == 304) {
                HttpResult result = new HttpResult();
                result.notModified = true;
                result.body = new byte[0];
                return result;
            }
            if (code == 403 || code == 429) {
                throw new UpdateException("rate-limited", true);
            }
            if (code != 200) {
                throw new UpdateException("check-failed", code >= 500);
            }
            long contentLength = connection.getContentLength();
            if (contentLength > cap) {
                throw new UpdateException("bad-release");
            }
            HttpResult result = new HttpResult();
            result.etag = connection.getHeaderField("ETag");
            try (InputStream in = connection.getInputStream();
                 ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[16 * 1024];
                int total = 0;
                int n;
                while ((n = in.read(buffer)) >= 0) {
                    checkDeadlineAndCancel();
                    total += n;
                    if (total > cap) {
                        throw new UpdateException("bad-release");
                    }
                    out.write(buffer, 0, n);
                }
                result.body = out.toByteArray();
            }
            return result;
        } catch (java.io.IOException e) {
            if (cancelActive) throw new UpdateException("cancelled", true);
            throw new UpdateException("check-failed", true);
        } finally {
            activeConnection = null;
            connection.disconnect();
        }
    }

    private HttpURLConnection openFollowingRedirects(String url,
                                                     long rangeFrom,
                                                     String etag,
                                                     boolean metadata)
            throws Exception {
        String current = url;
        for (int hop = 0; hop <= 5; hop++) {
            checkDeadlineAndCancel();
            boolean allowed;
            if (metadata) {
                allowed = UpdatePolicy.isMetadataUrl(current);
            } else if (hop == 0) {
                // First hop must be the exact release asset URL;
                // the asset name is re-derived from the path tail.
                String tail = current.substring(
                        current.lastIndexOf('/') + 1);
                allowed = UpdatePolicy.isReleaseAssetUrl(current, tail);
            } else {
                allowed = UpdatePolicy.isRedirectUrl(current);
            }
            if (!allowed) throw new UpdateException("bad-release");
            HttpURLConnection connection =
                    (HttpURLConnection) new URL(current).openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(10 * 1000);
            connection.setReadTimeout(30 * 1000);
            connection.setRequestProperty("Accept",
                    "application/vnd.github+json");
            connection.setRequestProperty("X-GitHub-Api-Version",
                    "2022-11-28");
            connection.setRequestProperty("User-Agent",
                    "ClassAttendance/" + installedVersionName());
            if (hop == 0 && etag != null && !etag.isEmpty()
                    && metadata) {
                connection.setRequestProperty("If-None-Match", etag);
            }
            if (rangeFrom > 0) {
                connection.setRequestProperty("Range",
                        "bytes=" + rangeFrom + "-");
            }
            if (connection instanceof HttpsURLConnection) {
                enableModernTls((HttpsURLConnection) connection);
            }
            int code;
            try {
                code = connection.getResponseCode();
            } catch (java.io.IOException e) {
                connection.disconnect();
                if (cancelActive) {
                    throw new UpdateException("cancelled", true);
                }
                throw new UpdateException("check-failed", true);
            }
            if (code == 301 || code == 302 || code == 303
                    || code == 307 || code == 308) {
                String location = connection.getHeaderField("Location");
                connection.disconnect();
                if (location == null) {
                    throw new UpdateException("bad-release");
                }
                if (metadata) {
                    if (!UpdatePolicy.isMetadataUrl(location)) {
                        throw new UpdateException("bad-release");
                    }
                } else if (!UpdatePolicy.isRedirectUrl(location)) {
                    throw new UpdateException("bad-release");
                }
                current = location;
                continue;
            }
            return connection;
        }
        throw new UpdateException("bad-release");
    }

    private static void enableModernTls(HttpsURLConnection connection) {
        if (Build.VERSION.SDK_INT >= 22) return;
        try {
            SSLContext context = SSLContext.getInstance("TLSv1.2");
            context.init(null, null, null);
            final SSLSocketFactory factory = context.getSocketFactory();
            connection.setSSLSocketFactory(new SSLSocketFactory() {
                @Override public String[] getDefaultCipherSuites() {
                    return factory.getDefaultCipherSuites();
                }
                @Override public String[] getSupportedCipherSuites() {
                    return factory.getSupportedCipherSuites();
                }
                @Override public java.net.Socket createSocket(
                        java.net.Socket socket, String host, int port,
                        boolean autoClose) throws java.io.IOException {
                    return enable(factory.createSocket(
                            socket, host, port, autoClose));
                }
                @Override public java.net.Socket createSocket(
                        String host, int port)
                        throws java.io.IOException {
                    return enable(factory.createSocket(host, port));
                }
                @Override public java.net.Socket createSocket(
                        String host, int port,
                        java.net.InetAddress localHost, int localPort)
                        throws java.io.IOException {
                    return enable(factory.createSocket(
                            host, port, localHost, localPort));
                }
                @Override public java.net.Socket createSocket(
                        java.net.InetAddress host, int port)
                        throws java.io.IOException {
                    return enable(factory.createSocket(host, port));
                }
                @Override public java.net.Socket createSocket(
                        java.net.InetAddress address, int port,
                        java.net.InetAddress localAddress, int localPort)
                        throws java.io.IOException {
                    return enable(factory.createSocket(
                            address, port, localAddress, localPort));
                }
                private java.net.Socket enable(java.net.Socket socket) {
                    if (socket instanceof SSLSocket) {
                        ((SSLSocket) socket).setEnabledProtocols(
                                new String[]{"TLSv1.2"});
                    }
                    return socket;
                }
            });
        } catch (Exception ignored) {}
    }

    /* ---------------- files / installed version ---------------- */

    private File updateDir() {
        return new File(appContext.getCacheDir(), "updates");
    }

    private File readyFile(JSONObject available) {
        return new File(updateDir(), "update-"
                + available.optLong("versionCode", 0) + ".apk");
    }

    private File partFile(JSONObject available) {
        return new File(updateDir(), "update-"
                + available.optLong("versionCode", 0) + ".apk.part");
    }

    private void deleteUpdateFiles() {
        try {
            File[] files = updateDir().listFiles();
            if (files != null) {
                for (File file : files) file.delete();
            }
        } catch (Exception ignored) {}
    }

    private String installedVersionName() {
        try {
            PackageInfo info = appContext.getPackageManager()
                    .getPackageInfo(appContext.getPackageName(), 0);
            return info.versionName == null ? "0.0.0" : info.versionName;
        } catch (Exception e) {
            return "0.0.0";
        }
    }

    private long installedVersionCode() {
        try {
            PackageInfo info = appContext.getPackageManager()
                    .getPackageInfo(appContext.getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28
                    ? info.getLongVersionCode() : info.versionCode;
        } catch (Exception e) {
            return 0;
        }
    }
}
