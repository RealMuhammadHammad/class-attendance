package com.spark.crattendance;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.UriPermission;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.net.http.SslError;
import android.webkit.JavascriptInterface;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashSet;
import java.util.Iterator;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.Locale;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Class Attendance — local-first WebView shell.
 * The native updater is the only network client; this WebView is
 * blocked from the network. No accounts, no sync. Records live in
 * app-private storage, mirrored to an internal file on every save.
 * Once a day (when records exist) an automatic backup copy is also
 * written OUTSIDE the app folder, but ONLY to a folder the user has
 * explicitly chosen (SAF, persisted permission) — never to Downloads
 * or any shared location by default. Without a chosen folder the
 * user is prompted (at most weekly) and nothing is written. The
 * chosen-folder file is readable by anyone with access to that
 * folder: the PIN lock is not encryption. Nothing is ever uploaded.
 * Manual, explicit Save to Downloads remains available.
 */
public class MainActivity extends Activity {

    private WebView webView;
    private UpdateManager updateManager;
    private volatile boolean pendingOpenUpdates;
    private static final int NOTIFICATION_PERMISSION_REQUEST = 1003;
    private ValueCallback<Uri[]> filePathCallback;
    private static final int FILE_CHOOSER_REQUEST = 1001;
    private static final int SAF_TREE_REQUEST = 1002;
    private static final String MIRROR_FILE = "state-mirror.json";
    private static final String PREFS = "cr-attendance-native";
    private static final String PREF_LAST_AUTO_BACKUP = "lastAutoBackupAt";
    private static final String PREF_LAST_AUTO_ATTEMPT = "lastAutoAttemptAt";
    private static final String PREF_LAST_AUTO_PROMPT = "lastAutoPromptAt";
    private static final String PREF_LAST_AUTO_STATUS = "lastAutoBackupStatus";
    private static final String PREF_LAST_AUTO_STATUS_AT = "lastAutoBackupStatusAt";
    private static final String PREF_SAF_TREE_URI = "safTreeUri";
    private static final String PREF_LAST_AUTO_REASON = "lastAutoBackupReason";
    private static final String PREF_LAST_AUTO_HASH = "lastAutoBackupHash";
    private static final String PREF_APP_LOG = "appLogV1";
    private final Object appLogLock = new Object();
    private static final long WEEK_MS = 7L * 24 * 60 * 60 * 1000;
    private static final long RETRY_MS = 60L * 60 * 1000;
    private static final int AUTO_BACKUPS_KEPT = 7;
    // Distinct auto prefix: pruning matches ONLY this prefix, so a
    // manual Class-Attendance-Backup-* file can never be pruned.
    private static final String AUTO_BACKUP_PREFIX = "Class-Attendance-Auto-Backup-";
    private static final String BACKUP_EXT = ".cabackup";
    private static final String BACKUP_MIME = "application/octet-stream";
    private static final String BACKUP_MAGIC = "CLASS-ATTENDANCE-BACKUP";
    private SharedPreferences prefs;
    // True only when this activity instance is a recreation with
    // saved state (process death / recents restore); false on a
    // fresh launcher cold start. Read by the web boot script via
    // AndroidBridge.isRestoreLaunch() before first paint, so a
    // restore never flashes the splash over the restored screen
    // while a cold start still shows it. Set in onCreate before
    // the bridge is registered and before loadUrl, so the value
    // is available synchronously when the page boots.
    private volatile boolean restoreLaunch;
    private volatile boolean resumed;
    private volatile String pendingAutoBackupJson;
    // Backup-folder generation guard: clear-folder, clear-all and
    // rechoose each advance the generation, cancelling any pending
    // automatic backup, queued auto write or stale picker result
    // from before them. A pending auto backup awaiting the picker
    // is re-stamped to the picker's generation so choosing a
    // folder still completes it — into the NEW folder only.
    private final Object backupFolderLock = new Object();
    private volatile long backupFolderGeneration;
    private volatile long pendingAutoBackupGeneration;
    private volatile String pendingAutoBackupHash;
    private volatile String pendingAutoStateJson;
    private volatile String pendingAutoStateHash;
    private ScheduledFuture<?> pendingAutoBackupTask;
    private volatile long folderPickerGeneration;
    // Clear-all-data guards: a queued/in-flight mirror write or the
    // onPause mirror flush must never resurrect wiped data.
    // suppressPauseCapture is set by clearAllData and cleared by the
    // next bridge mirrorState() (the fresh first-run save).
    private volatile boolean suppressPauseCapture;
    private volatile long clearGeneration;
    private final Object mirrorFileLock = new Object();

    // Mirror debounce: coalesce per-tap mirror writes into one write
    // after ~1s idle; flushed immediately onPause/onDestroy.
    private final ScheduledExecutorService mirrorExecutor =
            Executors.newSingleThreadScheduledExecutor();
    private ScheduledFuture<?> pendingMirrorWrite;
    private volatile String pendingMirrorJson;
    private final Object mirrorLock = new Object();
    // Mirror sequencing: every payload gets a monotonic sequence;
    // only the newest may land. A replayed older payload (e.g. an
    // onPause flush of a superseded save) is recognised by hash and
    // never overwrites the newer durable mirror.
    private long mirrorSeqCounter;
    private long pendingMirrorSeq;
    private long lastWrittenMirrorSeq;
    private String lastWrittenMirrorHash;
    private final LinkedHashSet<String> supersededMirrorHashes =
            new LinkedHashSet<>();

    // Backup-confirmation contract with the web layer:
    // window.__backupConfirmed(filename, success, where, detail)
    // where: "folder" | "downloads" (older direct-write
    // callers may report "chosen-folder"). Fired ONLY after a direct
    // chosen-folder/Downloads write is read back and verified.
    // Sharing a backup never fires it and never moves Last backup;
    // cancelling a share sheet confirms nothing.
    private static final String ACTION_SHARE_CHOSEN =
            "com.spark.crattendance.SHARE_CHOSEN";
    // Pending share confirmations keyed by a per-share token carried
    // in the explicit callback intent, so two quick shares cannot
    // race on shared scalar fields.
    private static final class PendingShare {
        final ArrayList<Uri> uris;
        final long createdAt;
        PendingShare(ArrayList<Uri> u) {
            uris = u;
            createdAt = System.currentTimeMillis();
        }
    }
    private final ConcurrentHashMap<String, PendingShare> pendingShares =
            new ConcurrentHashMap<>();
    private final AtomicInteger shareRequestSeq = new AtomicInteger();
    // Share-app preparation (APK copy + backup write) runs here,
    // never on the JS bridge thread or UI thread.
    private final ExecutorService shareExecutor =
            Executors.newSingleThreadExecutor();
    private final AtomicBoolean shareAppBusy = new AtomicBoolean(false);
    private final AtomicBoolean shareBackupBusy = new AtomicBoolean(false);
    // Pre-install backup gate single-flight: re-entry (double tap,
    // unknown-apps retry, installer cancel retry) never writes a
    // second backup for the same verified snapshot.
    private final AtomicBoolean installBackupBusy = new AtomicBoolean(false);
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final SecureRandom secureRandom = new SecureRandom();
    // Last native haptic attempt, for Copy diagnostics. Counts/state
    // only — never user data. Updated on the UI thread.
    private volatile String lastHapticStatus = "not tried";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        restoreLaunch = savedInstanceState != null;
        prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        updateManager = UpdateManager.get(this);
        pendingOpenUpdates = getIntent() != null
                && getIntent().getBooleanExtra(
                        UpdateManager.EXTRA_OPEN_UPDATES, false);
        pruneShareCache(10 * 60 * 1000L); // stale shared Excel/APK copies; fresh shares kept
        ShareChosenReceiver.setListener(this::onShareChosen);

        applySystemBars();

        webView = new WebView(this);
        webView.setBackgroundColor(isNightMode() ? Color.BLACK : Color.parseColor("#F2F2F7"));
        // The web Preferences toggle gates every haptic call. Keep the
        // native views explicitly enabled so an OEM WebView/theme
        // default cannot silently swallow feedback (Samsung report:
        // system vibrations worked, app haptics did not). The global
        // touch-haptics setting is still respected in haptic().
        webView.setHapticFeedbackEnabled(true);
        setContentView(webView);
        try {
            getWindow().getDecorView().setHapticFeedbackEnabled(true);
        } catch (Exception ignored) {}
        if (Build.VERSION.SDK_INT >= 33) {
            // Predictive-back path; onBackPressed remains the <33 path.
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    this::handleBack);
        }

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        // DOM storage lives in app-private storage: clearing browser
        // data cannot touch it. Only uninstalling / clearing THIS
        // app's storage removes it.
        settings.setDomStorageEnabled(true);
        // Single bundled asset, nothing to HTTP-cache: keep the
        // WebView cache from growing (storage audit v2.8.7).
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        // Updater-build hardening: the page is one bundled asset and
        // must never reach the network or arbitrary files, even
        // though the native updater now holds INTERNET permission.
        settings.setDatabaseEnabled(false);
        // Defect 134 (code96): file access off. The bundled asset
        // still loads: file:///android_asset (and android_res)
        // remain accessible with file access disabled, per
        // WebSettings docs; shouldInterceptRequest still only
        // allows the bundled asset + data/blob. Updater, backup
        // and share are native (SAF/content URIs), never file://
        // in the WebView, so they are unaffected.
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(
                WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setSavePassword(false);
        settings.setSaveFormData(false);
        if (Build.VERSION.SDK_INT >= 26) {
            settings.setSafeBrowsingEnabled(true);
        }
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setBuiltInZoomControls(false);
        settings.setSupportZoom(false);
        // Large-font accessibility: honour the system font scale
        // (clamped so grouped rows stay usable), instead of pinning
        // 100% and ignoring the user's accessibility setting.
        applyTextZoom();

        webView.addJavascriptInterface(new Bridge(), "AndroidBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(
                    WebView view, WebResourceRequest request) {
                return shouldOverrideUrlLoading(view,
                        request == null || request.getUrl() == null
                                ? null : request.getUrl().toString());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                // Only the bundled asset may load in-app. The two
                // credit links open externally, matched by exact
                // scheme/host/path segments — never by prefix, so a
                // lookalike profile cannot ride the allowlist.
                if (isBundledAssetUrl(url)) return false;
                Uri uri = url == null ? null : Uri.parse(url);
                if (uri != null
                        && "https".equalsIgnoreCase(uri.getScheme())
                        && uri.getUserInfo() == null
                        && (uri.getPort() == -1 || uri.getPort() == 443)
                        && isAllowedCreditLink(uri)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                        // No browser available: stay in the app.
                    }
                }
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(
                    WebView view, WebResourceRequest request) {
                String url = request == null || request.getUrl() == null
                        ? null : request.getUrl().toString();
                return interceptWebRequest(url);
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(
                    WebView view, String url) {
                return interceptWebRequest(url);
            }

            // Defect 131 (code96): renderer process death (OOM /
            // GPU crash) must not crash the app or lose records.
            // Records live in DOM storage + the native mirror, so
            // recreating the activity reloads the bundled asset
            // with records intact. A prefs-backed guard stops a
            // crash loop: more than 2 recoveries in 60s ends the
            // app plainly instead of recreating forever.
            @Override
            public boolean onRenderProcessGone(WebView view,
                                               RenderProcessGoneDetail detail) {
                long now = System.currentTimeMillis();
                long windowStart = prefs.getLong(
                        "renderGoneWindowStart", 0L);
                int count = prefs.getInt("renderGoneCount", 0);
                if (now - windowStart > 60_000L) {
                    windowStart = now;
                    count = 0;
                }
                count++;
                prefs.edit()
                        .putLong("renderGoneWindowStart", windowStart)
                        .putInt("renderGoneCount", count)
                        .apply();
                if (count > 2) {
                    Toast.makeText(MainActivity.this,
                            "Class Attendance could not recover. "
                                    + "Your records are saved on this phone.",
                            Toast.LENGTH_LONG).show();
                    finish();
                    return true;
                }
                recreate();
                return true;
            }

            @Override
            public void onReceivedSslError(WebView view,
                                           SslErrorHandler handler,
                                           SslError error) {
                // Never proceed past a certificate error.
                if (handler != null) handler.cancel();
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view,
                                             ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                // Accept every file type: a renamed .cabackup must
                // stay selectable. The web layer validates
                // magic/format/checksum/counts from the content,
                // so the picker must not filter by extension/MIME.
                intent.setType("*/*");
                try {
                    startActivityForResult(
                            Intent.createChooser(intent, "Choose backup file"),
                            FILE_CHOOSER_REQUEST);
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
                return true;
            }
        });

        // Only a genuine recreation/process-death reaches onCreate
        // again (singleTask reuses the live activity for launcher
        // taps — see onNewIntent). Restore the WebView history if
        // there is any; if restore yields nothing, load the asset
        // instead of leaving a blank page. The web layer restores
        // its own UI state from storage either way.
        android.webkit.WebBackForwardList restored =
                savedInstanceState == null ? null
                        : webView.restoreState(savedInstanceState);
        if (restored == null || restored.getSize() == 0) {
            webView.loadUrl("file:///android_asset/index.html");
        }
        updateManager.setListener(this::pushUpdateState);
        updateManager.onAppOpened();
        if (pendingOpenUpdates) {
            pendingOpenUpdates = false;
            mainHandler.postDelayed(this::openUpdatesInPage, 700);
        }
    }


    private static boolean isBundledAssetUrl(String url) {
        if (url == null) return false;
        try {
            Uri uri = Uri.parse(url);
            if (!"file".equalsIgnoreCase(uri.getScheme())) return false;
            String path = uri.getPath();
            return path != null
                    && path.startsWith("/android_asset/")
                    && !path.contains("..")
                    && !path.contains("\\");
        } catch (Exception e) {
            return false;
        }
    }

    private static boolean isAllowedCreditLink(Uri uri) {
        String host = uri.getHost();
        java.util.List<String> parts = uri.getPathSegments();
        if (host == null || parts == null) return false;
        if (("www.linkedin.com".equalsIgnoreCase(host)
                || "linkedin.com".equalsIgnoreCase(host))
                && parts.size() >= 2
                && "in".equals(parts.get(0))
                && "mhammadpk".equals(parts.get(1))) {
            return true;
        }
        return "github.com".equalsIgnoreCase(host)
                && !parts.isEmpty()
                && "RealMuhammadHammad".equals(parts.get(0));
    }

    /** The WebView gets no network at all. Only the bundled asset
        and in-page data/blob URLs (Excel generation) may load. */
    private WebResourceResponse interceptWebRequest(String url) {
        if (isBundledAssetUrl(url)
                || (url != null && (url.startsWith("data:")
                        || url.startsWith("blob:")))) {
            return null;
        }
        return new WebResourceResponse(
                "text/plain", "utf-8", 403, "Blocked",
                null, new ByteArrayInputStream(new byte[0]));
    }

    private void pushUpdateState(String stateJson) {
        if (webView == null) return;
        String js = "(function(){try{if(window.__updateState)"
                + "window.__updateState(" + JSONObject.quote(stateJson)
                + ");}catch(e){}})()";
        runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(js, null);
        });
    }

    private void openUpdatesInPage() {
        if (webView == null) return;
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(
                        "(function(){try{if(window.__openUpdates)"
                                + "window.__openUpdates();}catch(e){}})()",
                        null);
            }
        });
    }

    private boolean isNightMode() {
        int mode = getResources().getConfiguration().uiMode
                & Configuration.UI_MODE_NIGHT_MASK;
        return mode == Configuration.UI_MODE_NIGHT_YES;
    }

    /** System bars follow the theme: Apple grouped-grey bars + dark
        icons in light mode, black bars + light icons in dark mode.
        Runtime calls override styles.xml, so keep both in sync. */
    private void applySystemBars() {
        boolean night = isNightMode();
        int bar = night ? Color.BLACK : Color.parseColor("#F2F2F7");
        Window window = getWindow();
        window.setStatusBarColor(bar);
        window.setNavigationBarColor(bar);
        window.setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(bar));
        int systemUi = 0;
        if (!night) {
            if (Build.VERSION.SDK_INT >= 23) {
                systemUi |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            }
            if (Build.VERSION.SDK_INT >= 26) {
                systemUi |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
        }
        window.getDecorView().setSystemUiVisibility(systemUi);
        if (Build.VERSION.SDK_INT >= 30) {
            android.view.WindowInsetsController controller =
                    window.getInsetsController();
            if (controller != null) {
                int light = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(night ? 0 : light, light);
            }
        }
        if (webView != null) webView.setBackgroundColor(bar);
    }

    private void applyTextZoom() {
        if (webView == null) return;
        float scale = getResources().getConfiguration().fontScale;
        int zoom = Math.round(scale * 100f);
        if (zoom < 100) zoom = 100;
        if (zoom > 140) zoom = 140;
        webView.getSettings().setTextZoom(zoom);
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        applySystemBars();
        applyTextZoom();
        if (webView != null) {
            webView.setBackgroundColor(
                    isNightMode() ? Color.BLACK : Color.parseColor("#F2F2F7"));
        }
    }

    /** Chooser callback: user actually picked a share target.
        F-01: the explicit read grant goes ONLY to that chosen
        package, for exactly the shared URIs. Never grant to every
        app that merely resolves the share intent: a plaintext
        backup must not become readable by unchosen apps. The
        intent flag + ClipData already grant the chosen target;
        this explicit grant only covers OEM choosers that drop
        ClipData grants for ACTION_SEND_MULTIPLE. Grants are
        revoked when the cache file is pruned/deleted. */
    private void onShareChosen(String token, ComponentName chosen) {
        PendingShare pending = token == null ? null : pendingShares.remove(token);
        if (pending == null) return;
        if (chosen != null) {
            for (Uri uri : pending.uris) {
                try {
                    grantUriPermission(chosen.getPackageName(), uri,
                            Intent.FLAG_GRANT_READ_URI_PERMISSION);
                } catch (Exception ignored) {}
            }
        }
    }

    /* Privacy-safe on-phone log (defect 37): fixed action/result/
       reason codes only, last 200, never names, rolls, records,
       PIN/recovery or backup contents. Copy/share is user-chosen
       in the web layer; nothing is sent automatically. */
    private static String safeLogCode(String v, String fallback) {
        if (v == null) return fallback;
        String s = v.toLowerCase(Locale.US).replaceAll("[^a-z0-9-]", "-");
        return s.length() > 48 ? s.substring(0, 48) : s;
    }
    private void logAppEvent(String action, String result, String reason) {
        try {
            synchronized (appLogLock) {
                JSONArray arr;
                try { arr = new JSONArray(prefs.getString(PREF_APP_LOG, "[]")); }
                catch (Exception e) { arr = new JSONArray(); }
                JSONObject e = new JSONObject();
                e.put("t", System.currentTimeMillis());
                e.put("action", safeLogCode(action, "app"));
                e.put("result", safeLogCode(result, "info"));
                e.put("reason", safeLogCode(reason, ""));
                arr.put(e);
                while (arr.length() > 200) arr.remove(0);
                prefs.edit().putString(PREF_APP_LOG, arr.toString()).apply();
            }
        } catch (Exception ignored) {}
    }
    private void pushBackupFolderState() {
        if (webView == null) return;
        final boolean chosen = validSafTreeUri() != null;
        runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(
                "(function(){try{window.__backupFolderChanged&&"
                + "window.__backupFolderChanged(" + chosen + ");}catch(e){}})()",
                null);
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == SAF_TREE_REQUEST) {
            final long pickerGen;
            synchronized (backupFolderLock) {
                pickerGen = folderPickerGeneration;
                folderPickerGeneration = 0;
            }
            // Stale picker (clear-folder / clear-all / a newer
            // rechoose happened after it launched): take no grant,
            // save no folder, write no pending backup.
            if (pickerGen == 0 || pickerGen != backupFolderGeneration) {
                return;
            }
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                Uri tree = data.getData();
                try {
                    int flags = data.getFlags()
                            & (Intent.FLAG_GRANT_READ_URI_PERMISSION
                               | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    if ((flags & Intent.FLAG_GRANT_WRITE_URI_PERMISSION) == 0) {
                        throw new SecurityException("no write permission for folder");
                    }
                    String oldTreeStr = prefs.getString(PREF_SAF_TREE_URI, null);
                    getContentResolver().takePersistableUriPermission(tree, flags);
                    prefs.edit().putString(PREF_SAF_TREE_URI, tree.toString())
                            // Defect 88: a Failed status from the old
                            // folder (or an older version that saved
                            // no reason) must not haunt the new one.
                            .remove(PREF_LAST_AUTO_STATUS)
                            .remove(PREF_LAST_AUTO_STATUS_AT)
                            .remove(PREF_LAST_AUTO_REASON).apply();
                    // Successful rechoose releases the OLD folder
                    // grant; a failed/cancelled rechoose never
                    // reaches here, so the old folder stays intact.
                    if (oldTreeStr != null
                            && !oldTreeStr.equals(tree.toString())) {
                        try {
                            getContentResolver()
                                    .releasePersistableUriPermission(
                                            Uri.parse(oldTreeStr),
                                            Intent.FLAG_GRANT_READ_URI_PERMISSION
                                                    | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                        } catch (Exception ignored) {}
                    }
                    if (updateManager != null) {
                        pushUpdateState(updateManager.stateJson());
                    }
                    logAppEvent("folder", "ok", "chosen");
                    pushBackupFolderState();
                    String json = null;
                    synchronized (backupFolderLock) {
                        if (pendingAutoBackupGeneration == pickerGen) {
                            json = pendingAutoBackupJson;
                        }
                        pendingAutoBackupJson = null;
                    }
                    if (json != null) {
                        final String pendingJson = json;
                        final String pendingHash = pendingAutoBackupHash;
                        new Thread(() -> writeAutoBackup(
                                pendingJson, pickerGen, pendingHash)).start();
                    } else {
                        Toast.makeText(this, "Backup folder saved.",
                                Toast.LENGTH_SHORT).show();
                    }
                } catch (Exception e) {
                    synchronized (backupFolderLock) {
                        pendingAutoBackupJson = null;
                    }
                    logAppEvent("folder", "failed",
                            e instanceof SecurityException
                                    ? "folder-permission" : "folder-unavailable");
                    pushBackupFolderState();
                    requestNativePrompt("storage-error");
                }
            } else {
                boolean hadPending;
                synchronized (backupFolderLock) {
                    hadPending = pendingAutoBackupJson != null
                            && pendingAutoBackupGeneration == pickerGen;
                    pendingAutoBackupJson = null;
                }
                logAppEvent("folder", "info", "picker-cancelled");
                pushBackupFolderState();
                if (hadPending) {
                    // Picker cancelled after the automatic-backup
                    // sheet: explain once in the web sheet. An
                    // explicit Choose-folder tap cancelled stays
                    // silent.
                    requestNativePrompt("picker-cancelled");
                }
            }
            return;
        }
        if (requestCode == FILE_CHOOSER_REQUEST) {
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                results = new Uri[]{data.getData()};
            }
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    /** Launcher tap while the task is alive: singleTask delivers
        the intent here instead of stacking a fresh MainActivity
        (which would replay the splash and reset the page to
        Today). Deliberately no reload — the existing WebView,
        page and scroll/tab state are exactly as left. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null && intent.getBooleanExtra(
                UpdateManager.EXTRA_OPEN_UPDATES, false)) {
            openUpdatesInPage();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode,
                                           String[] permissions,
                                           int[] grantResults) {
        super.onRequestPermissionsResult(
                requestCode, permissions, grantResults);
        if (requestCode == NOTIFICATION_PERMISSION_REQUEST
                && updateManager != null) {
            updateManager.markNotificationAsked();
            pushUpdateState(updateManager.stateJson());
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        if (updateManager != null) {
            updateManager.onAppOpened();
            // Returning from unknown-apps settings with permission
            // granted retries the installer once, reusing the
            // verified backup (no duplicate backup write).
            updateManager.maybeRetryInstallAfterPermission();
        }
        // No reload, no splash on resume: returning from recents,
        // share sheet, file chooser or another app must show the
        // page exactly as it was left.
    }

    @Override
    protected void onPause() {
        resumed = false;
        super.onPause();
        // Flush any debounced native mirror write now, then ask the
        // page to flush ITS latest serialized state. Never capture
        // localStorage here: after a failed browser-store save the
        // mirror already holds the newer mark while localStorage is
        // stale, and queueing that stale copy would overwrite the
        // safety mirror and lose the mark on restart (v2.8.14
        // external-QA data-loss blocker). __flushMirror only sends
        // the last verified/failed-save mirror payload, never a
        // recovery placeholder.
        flushMirror();
        flushAutoBackup();
        if (webView != null && !suppressPauseCapture) {
            webView.evaluateJavascript(
                    "(function(){try{if(window.__flushMirror)window.__flushMirror();}catch(e){}})()",
                    null);
        }
    }

    @Override
    protected void onDestroy() {
        flushMirror();
        mirrorExecutor.shutdown();
        try {
            // Bounded wait so the last mirror write lands before the
            // process can be reaped; never hang teardown indefinitely.
            mirrorExecutor.awaitTermination(2, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        ShareChosenReceiver.clearListener();
        if (webView != null) {
            // Real teardown only (finish/process death path):
            // detach and destroy so no stale WebView or JS bridge
            // outlives the activity. Mirror writes above are
            // already flushed to the executor/file.
            try {
                webView.stopLoading();
                android.view.ViewParent parent = webView.getParent();
                if (parent instanceof android.view.ViewGroup) {
                    ((android.view.ViewGroup) parent).removeView(webView);
                }
                webView.removeJavascriptInterface("AndroidBridge");
                webView.destroy();
            } catch (Exception ignored) {}
            webView = null;
        }
        super.onDestroy();
    }

    /** evaluateJavascript returns a JSON-quoted string; decode it. */
    private String unquoteJsString(String value) {
        if (value == null || value.equals("null")) return null;
        try {
            return new org.json.JSONTokener(value).nextValue().toString();
        } catch (Exception e) {
            return null;
        }
    }

    @Override
    public void onBackPressed() {
        handleBack();
    }

    private void handleBack() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        // Ask the page first: it closes an open modal, then an open
        // popup page, and returns true when it handled the press.
        // Only exit when it returns false (or is absent/errors).
        webView.evaluateJavascript(
                "(function(){try{return !!(window.handleAndroidBack"
                        + "&&window.handleAndroidBack());}"
                        + "catch(e){return false;}})()",
                value -> {
                    if (!"true".equals(unquoteJsString(value))) {
                        MainActivity.super.onBackPressed();
                    }
                });
    }


    /* ---------- Automatic daily backup outside the app folder ----------
       Survives uninstall / clear-storage, but ONLY in a folder the
       user explicitly chose once via SAF (persisted permission).
       Automatic backup NEVER writes Downloads/shared storage on its
       own, on any Android version; until a folder is chosen the
       user is prompted at most weekly and nothing is written. The
       file contains student names/attendance and is readable by
       anyone with access to that folder (PIN lock != encryption).
       PIN/recovery hashes are stripped, matching manual backups.
       Manual explicit Save to Downloads is a separate path below. */


    /* ---------- .cabackup naming/MIME (v2.8.20) ----------
       Every new backup file is .cabackup + application/octet-stream:
       manual save, Share app + backup, automatic/daily, chosen
       folder and Downloads. Same-day collisions suffix -2, -3
       before the extension, never a silent overwrite. The wrapper
       is the only backup file format accepted or written.
       .cabackup is a wrapper format, not encryption. */
    private static boolean isBackupFilename(String name) {
        if (name == null) return false;
        String lower = name.toLowerCase(Locale.US);
        return lower.contains("backup") && lower.endsWith(BACKUP_EXT);
    }

    private String ensureBackupFilename(String filename) {
        String safe = safeShareFilename(filename == null || filename.isEmpty()
                ? "Class-Attendance-Backup.cabackup" : filename);
        String lower = safe.toLowerCase(Locale.US);
        if (lower.endsWith(BACKUP_EXT)) return safe;
        int dot = safe.lastIndexOf('.');
        if (dot > 0) safe = safe.substring(0, dot);
        return safe + BACKUP_EXT;
    }

    private static boolean containsName(Set<String> existing, String name) {
        if (existing == null) return false;
        for (String e : existing) if (e != null && e.equalsIgnoreCase(name)) return true;
        return false;
    }

    private static String uniqueBackupFilename(String filename,
                                               Set<String> existing) {
        if (!containsName(existing, filename)) return filename;
        int dot = filename.lastIndexOf('.');
        String base = dot > 0 ? filename.substring(0, dot) : filename;
        String ext = dot > 0 ? filename.substring(dot) : BACKUP_EXT;
        for (int i = 2; i < 10000; i++) {
            String candidate = base + "-" + i + ext;
            if (!containsName(existing, candidate)) return candidate;
        }
        return base + "-" + System.currentTimeMillis() + ext;
    }

    private static boolean isAutoBackupName(String name) {
        if (name == null) return false;
        String lower = name.toLowerCase(Locale.US);
        // ONLY the distinct auto prefix is prunable. Manual
        // Class-Attendance-Backup-* (and any legacy name) is never
        // matched, so pruning can never delete a manual backup.
        return name.startsWith(AUTO_BACKUP_PREFIX)
                && lower.endsWith(BACKUP_EXT);
    }

    /** JS simpleHash twin, so a native-built fallback payload can be
        wrapped with a checksum the web restore accepts. JS charCodeAt
        iterates UTF-16 code units; Java charAt does the same. */
    private static String simpleHash(String str) {
        long h1 = 5381L;
        long h2 = 2166136261L;
        for (int i = 0; i < str.length(); i++) {
            int c = str.charAt(i);
            h1 = (((h1 << 5) + h1) + c) & 0xffffffffL;
            h2 ^= c;
            h2 = (h2 * 16777619L) & 0xffffffffL;
        }
        return String.format(Locale.US, "%08x%08x", h1, h2);
    }

    /** Wrap a schema-v3 payload object in the .cabackup envelope.
        Payload is serialized once; the checksum covers exactly that
        serialization, matching web wrapBackupObject semantics as
        closely as org.json allows (restore re-stringifies the parsed
        payload in JS, so key order must survive: org.json preserves
        insertion order on Android, and JS JSON.parse/stringify
        preserves document order for string keys). */
    private static Object normalizeJsonNumbers(Object v) throws Exception {
        if (v instanceof JSONObject) {
            JSONObject o = (JSONObject) v;
            JSONArray names = o.names();
            if (names != null) {
                for (int i = 0; i < names.length(); i++) {
                    String k = names.getString(i);
                    o.put(k, normalizeJsonNumbers(o.get(k)));
                }
            }
            return o;
        }
        if (v instanceof JSONArray) {
            JSONArray a = (JSONArray) v;
            for (int i = 0; i < a.length(); i++) {
                a.put(i, normalizeJsonNumbers(a.get(i)));
            }
            return a;
        }
        if (v instanceof Double) {
            double d = (Double) v;
            // JS JSON.stringify(75.0) is "75"; match it so the
            // wrapper checksum survives the web re-stringify.
            if (d == Math.floor(d) && !Double.isInfinite(d)
                    && Math.abs(d) < 9007199254740992.0) {
                return (long) d;
            }
        }
        return v;
    }

    private String wrapBackupPayload(JSONObject payload) throws Exception {
        normalizeJsonNumbers(payload);
        String payloadText = payload.toString();
        JSONObject wrapper = new JSONObject();
        wrapper.put("magic", BACKUP_MAGIC);
        wrapper.put("format", "cabackup");
        wrapper.put("formatVersion", 1);
        wrapper.put("app", "cr-attendance");
        wrapper.put("exportedAt", payload.optString("exportedAt", ""));
        if (payload.has("counts")) wrapper.put("counts", payload.get("counts"));
        wrapper.put("checksum", simpleHash(jsCanonicalJson(payload, false)));
        wrapper.put("payload", new JSONObject(payloadText));
        return wrapper.toString(2);
    }

    /* Defect 94: today's automatic backup REFRESHES whenever the
       records change. The old one-success-per-day rule froze the
       day's copy at the first (all-present) save, so a restore
       turned absentees present and dropped later classes. Now:
       content-hash decides, taps debounce 15s, pause/background
       flushes immediately, write is readback-verified before any
       success is recorded, pruning keeps the newest copy of each
       of the latest 7 days (manual backups never match the auto
       prefix and are never touched). */
    private void maybeAutoBackup(String stateJson) {
        try {
            if (stateJson == null) return;
            String hash = mirrorHash(stateJson);
            if (hash.equals(prefs.getString(PREF_LAST_AUTO_HASH, ""))
                    && "ok".equals(prefs.getString(
                            PREF_LAST_AUTO_STATUS, ""))) {
                return; // today's copy already holds exactly this
            }
            long now = System.currentTimeMillis();
            long lastAttempt = prefs.getLong(PREF_LAST_AUTO_ATTEMPT, 0);
            if (lastAttempt > 0 && now - lastAttempt < RETRY_MS
                    && "failed".equals(prefs.getString(
                            PREF_LAST_AUTO_STATUS, ""))
                    && hash.equals(pendingAutoStateHash)) return;
            synchronized (backupFolderLock) {
                pendingAutoStateJson = stateJson;
                pendingAutoStateHash = hash;
                if (pendingAutoBackupTask != null) {
                    pendingAutoBackupTask.cancel(false);
                    pendingAutoBackupTask = null;
                }
            }
            if (!resumed) { flushAutoBackup(); return; }
            synchronized (backupFolderLock) {
                if (mirrorExecutor.isShutdown()) return;
                pendingAutoBackupTask = mirrorExecutor.schedule(
                        this::flushAutoBackup, 15, TimeUnit.SECONDS);
            }
        } catch (Exception ignored) {
            // Auto-backup must never break marking; manual backup remains.
        }
    }

    private void flushAutoBackup() {
        final String stateJson;
        final String hash;
        synchronized (backupFolderLock) {
            if (pendingAutoBackupTask != null) {
                pendingAutoBackupTask.cancel(false);
                pendingAutoBackupTask = null;
            }
            stateJson = pendingAutoStateJson;
            hash = pendingAutoStateHash;
            pendingAutoStateJson = null;
        }
        if (stateJson == null) return;
        try {
            if (webView != null) {
                runOnUiThread(() -> {
                    try {
                        webView.evaluateJavascript(
                            "(function(){try{return window.__getBackupJson"
                            + "?window.__getBackupJson():'';}catch(e){return '';}})()",
                            value -> {
                                String backup = unquoteJsString(value);
                                if (!isUsableBackupJson(backup)) {
                                    backup = buildAutoBackupJson(stateJson);
                                }
                                if (backup != null) {
                                    proceedAutoBackup(backup, hash);
                                }
                            });
                    } catch (Exception e) {
                        String backup = buildAutoBackupJson(stateJson);
                        if (backup != null) proceedAutoBackup(backup, hash);
                    }
                });
            } else {
                String backup = buildAutoBackupJson(stateJson);
                if (backup != null) proceedAutoBackup(backup, hash);
            }
        } catch (Exception ignored) {}
    }

    /** A verbatim JS backup is usable only as a .cabackup wrapper
        (magic + format + formatVersion 1 + schema-v3 payload) with
        records (empty app: skip). A bare payload is refused. */
    private boolean isUsableBackupJson(String backup) {
        if (backup == null || backup.length() < 2) return false;
        try {
            JSONObject wrapper = parseBackupWrapper(
                    backup.getBytes(StandardCharsets.UTF_8));
            if (wrapper == null) return false;
            JSONObject counts = wrapper.optJSONObject("counts");
            return counts != null
                    && counts.optInt("students", 0)
                    + counts.optInt("subjects", 0)
                    + counts.optInt("lectures", 0) > 0;
        } catch (Exception e) {
            return false;
        }
    }

    private void proceedAutoBackup(String backup, String stateHash) {
        try {
            long now = System.currentTimeMillis();
            prefs.edit().putLong(PREF_LAST_AUTO_ATTEMPT, now).apply();
            if (validSafTreeUri() != null) {
                // IO + readback verify off the UI thread: the
                // evaluateJavascript callback that reaches here
                // runs on UI and must never block marking. The
                // generation stamp cancels this queued write if
                // the folder is cleared/rechosen before it runs.
                final long gen = backupFolderGeneration;
                shareExecutor.execute(() -> writeAutoBackup(backup, gen, stateHash));
            } else if (resumed) {
                // No explicitly chosen folder: write NOTHING (never
                // Downloads/shared by default); prompt at most
                // weekly so the user can choose a folder.
                long lastPrompt = prefs.getLong(PREF_LAST_AUTO_PROMPT, 0);
                if (now - lastPrompt < WEEK_MS) return;
                prefs.edit().putLong(PREF_LAST_AUTO_PROMPT, now).apply();
                synchronized (backupFolderLock) {
                    pendingAutoBackupJson = backup;
                    pendingAutoBackupHash = stateHash;
                    pendingAutoBackupGeneration = backupFolderGeneration;
                }
                runOnUiThread(this::promptForBackupFolder);
            }
        } catch (Exception ignored) {}
    }

    /** Wrap raw state in the same restorable schema-v3 format as
        manual backups: FULL data (undoOps, changeLog, teachers and
        settings.nextStudentN/seq/haptics included, PIN/recovery
        hashes stripped exactly like the manual backup). Dropping
        nextStudentN/seq previously let a restored auto-backup reuse
        a deleted student's id and inherit their marks, so both are
        also raised past every id/seq actually present. Wrapped as .cabackup with a simpleHash checksum (Java twin
        of the JS hash). Null for an empty app. */
    private String buildAutoBackupJson(String stateJson) {
        try {
            JSONObject st = new JSONObject(stateJson);
            JSONArray students = st.optJSONArray("students");
            JSONArray subjects = st.optJSONArray("subjects");
            JSONArray lectures = st.optJSONArray("lectures");
            int nStudents = students == null ? 0 : students.length();
            int nSubjects = subjects == null ? 0 : subjects.length();
            int nLectures = lectures == null ? 0 : lectures.length();
            if (nStudents == 0 && nSubjects == 0 && nLectures == 0) return null;

            JSONObject data = new JSONObject();
            data.put("version", 3);
            String[] keys = {"semesters", "currentSemesterId", "selectedSemesterId",
                    "students", "subjects", "lectures", "timetable", "skipped",
                    "undoOps", "changeLog", "teachers"};
            for (String k : keys) {
                if (st.has(k) && !st.isNull(k)) data.put(k, st.get(k));
            }
            if (!data.has("undoOps")) data.put("undoOps", new JSONArray());
            if (!data.has("changeLog")) data.put("changeLog", new JSONArray());
            if (!data.has("teachers")) data.put("teachers", new JSONArray());

            JSONObject stSettings = st.optJSONObject("settings");
            long maxN = 0, maxSeq = 0;
            if (students != null) {
                for (int i = 0; i < students.length(); i++) {
                    JSONObject x = students.optJSONObject(i);
                    if (x == null) continue;
                    maxN = Math.max(maxN, x.optLong("n", 0));
                    maxSeq = Math.max(maxSeq, x.optLong("addedSeq", 0));
                }
            }
            if (lectures != null) {
                for (int i = 0; i < lectures.length(); i++) {
                    JSONObject x = lectures.optJSONObject(i);
                    if (x != null) maxSeq = Math.max(maxSeq, x.optLong("createdSeq", 0));
                }
            }
            long nextN = stSettings == null ? 0 : stSettings.optLong("nextStudentN", 0);
            long seq = stSettings == null ? 0 : stSettings.optLong("seq", 0);
            JSONObject settings = new JSONObject();
            settings.put("rollPrefix", stSettings == null ? "2026-SE-"
                    : stSettings.optString("rollPrefix", "2026-SE-"));
            settings.put("nextStudentN", Math.max(nextN, maxN + 1));
            settings.put("seq", Math.max(seq, maxSeq));
            settings.put("haptics", stSettings == null
                    || stSettings.optBoolean("haptics", true));
            // Global Preferences ride along too: a fallback backup
            // must not silently reset roll digits / thresholds.
            if (stSettings != null) {
                String[] prefKeys = {"rollDigits", "eligibilityPct",
                        "warningPct", "minLectures"};
                for (String k : prefKeys) {
                    if (stSettings.has(k) && !stSettings.isNull(k)) {
                        settings.put(k, stSettings.get(k));
                    }
                }
            }
            data.put("settings", settings);

            JSONArray semesters = st.optJSONArray("semesters");
            JSONObject counts = new JSONObject();
            counts.put("semesters", semesters == null ? 0 : semesters.length());
            counts.put("students", nStudents);
            counts.put("subjects", nSubjects);
            counts.put("lectures", nLectures);

            SimpleDateFormat iso = new SimpleDateFormat(
                    "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
            iso.setTimeZone(TimeZone.getTimeZone("UTC"));
            JSONObject backup = new JSONObject();
            backup.put("app", "cr-attendance");
            backup.put("version", 3);
            backup.put("schemaVersion", 3);
            backup.put("autoBackup", true);
            backup.put("exportedAt", iso.format(new Date()));
            backup.put("counts", counts);
            // Defect 38 root cause: fallback payload omitted its
            // data checksum, so readback verification always
            // rejected the pending daily backup after folder choice.
            backup.put("checksum", simpleHash(jsCanonicalJson(data, false)));
            backup.put("data", data);
            // Same .cabackup wrapper as web backups; checksum via
            // the JS simpleHash twin above.
            return wrapBackupPayload(backup);
        } catch (Exception e) {
            return null;
        }
    }

    private String autoBackupFilename() {
        // Timestamped (not just dated): each write lands under a new
        // name first and older backups are pruned only after it is
        // verified, so a failed write can never destroy the last
        // good backup.
        return AUTO_BACKUP_PREFIX
                + new SimpleDateFormat("yyyy-MM-dd-HHmmss", Locale.US).format(new Date())
                + BACKUP_EXT;
    }

    private void writeAutoBackup(String backupJson, long generation,
                                 String stateHash) {
        if (generation != backupFolderGeneration) return;
        String reason = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            try { reason = writeAutoBackupSaf(backupJson, generation); }
            catch (SecurityException e) { reason = "folder-permission"; }
            catch (java.io.IOException e) { reason = "write-failed"; }
            catch (Exception e) { reason = "folder-unavailable"; }
            if (reason == null || generation != backupFolderGeneration) break;
            // One immediate retry for transient provider/write/
            // verify failures; permission/invalid data cannot heal.
            if ("folder-permission".equals(reason)
                    || "invalid-backup".equals(reason)
                    || "folder-unavailable".equals(reason)) break;
            try { Thread.sleep(750); } catch (Exception ignored) {}
        }
        if (generation != backupFolderGeneration) return;
        long doneAt = System.currentTimeMillis();
        if (reason == null) {
            prefs.edit().putLong(PREF_LAST_AUTO_BACKUP, doneAt)
                    .putString(PREF_LAST_AUTO_HASH,
                            stateHash == null ? "" : stateHash)
                    .putString(PREF_LAST_AUTO_STATUS, "ok")
                    .putLong(PREF_LAST_AUTO_STATUS_AT, doneAt)
                    .remove(PREF_LAST_AUTO_REASON).apply();
            logAppEvent("backup", "ok", "daily");
        } else {
            prefs.edit().putString(PREF_LAST_AUTO_STATUS, "failed")
                    .putLong(PREF_LAST_AUTO_STATUS_AT, doneAt)
                    .putString(PREF_LAST_AUTO_REASON, reason).apply();
            logAppEvent("backup", "failed", reason);
        }
        final boolean ok = reason == null;
        final String finalReason = reason == null ? "" : reason;
        runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(
                "(function(){try{window.__autoBackupResult&&"
                + "window.__autoBackupResult(" + ok + ","
                + JSONObject.quote(finalReason) + ");}catch(e){}})()",
                null);
        });
    }

    /** User-chosen folder via SAF persisted permission (any version;
        the only route on Android 5–9). Same write-first rule. */
    private String writeAutoBackupSaf(String backupJson, long generation) throws Exception {
        if (!isUsableBackupJson(backupJson)) return "invalid-backup";
        Uri tree = validSafTreeUri();
        if (tree == null) return "folder-unavailable";
        ContentResolver resolver = getContentResolver();
        String treeDocId = DocumentsContract.getTreeDocumentId(tree);
        Uri parentUri = DocumentsContract.buildDocumentUriUsingTree(tree, treeDocId);
        Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(
                tree, treeDocId);
        Set<String> existingNames = new HashSet<>();
        try (Cursor c = resolver.query(childrenUri,
                new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME},
                null, null, null)) {
            if (c != null) {
                while (c.moveToNext()) {
                    String n = c.getString(0);
                    if (n != null) existingNames.add(n);
                }
            }
        }
        String filename = uniqueBackupFilename(
                autoBackupFilename(), existingNames);

        if (generation != backupFolderGeneration) return "cancelled";
        Uri doc = DocumentsContract.createDocument(
                resolver, parentUri, BACKUP_MIME, filename);
        if (doc == null) return "create-failed";
        try (OutputStream out = resolver.openOutputStream(doc, "wt")) {
            if (out == null) {
                try { DocumentsContract.deleteDocument(resolver, doc); }
                catch (Exception ignored) {}
                return "write-failed";
            }
            out.write(backupJson.getBytes(StandardCharsets.UTF_8));
            out.flush();
            if (out instanceof FileOutputStream) {
                ((FileOutputStream) out).getFD().sync();
            }
        }

        if (!verifyWrittenBackup(doc,
                backupJson.getBytes(StandardCharsets.UTF_8))
                || generation != backupFolderGeneration) {
            // Unverified, or the folder was cleared/rechosen
            // mid-write: remove the copy just made.
            try { DocumentsContract.deleteDocument(resolver, doc); }
            catch (Exception ignored) {}
            return generation != backupFolderGeneration
                    ? "cancelled" : "verify-failed";
        }
        List<Object[]> existing = new ArrayList<>(); // [docUri, lastModified]
        try (Cursor c = resolver.query(childrenUri,
                new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                        DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                        DocumentsContract.Document.COLUMN_LAST_MODIFIED},
                null, null, null)) {
            if (c != null) {
                while (c.moveToNext()) {
                    String name = c.getString(1);
                    if (!isAutoBackupName(name)) continue;
                    existing.add(new Object[]{
                            DocumentsContract.buildDocumentUriUsingTree(tree, c.getString(0)),
                            c.getLong(2), name});
                }
            }
        }
        // Keep the newest verified copy of each of the latest 7
        // days; today's refreshed copy supersedes today's older
        // ones only after it verified above. Manual backups never
        // match the auto prefix, so they are never pruned.
        existing.sort((a, b) -> Long.compare((Long) b[1], (Long) a[1]));
        Set<String> keptDays = new HashSet<>();
        for (Object[] item : existing) {
            String name = (String) item[2];
            String day = name != null
                    && name.length() > AUTO_BACKUP_PREFIX.length() + 10
                    ? name.substring(AUTO_BACKUP_PREFIX.length(),
                            AUTO_BACKUP_PREFIX.length() + 10) : name;
            boolean keep = keptDays.contains(day)
                    ? false
                    : keptDays.size() < AUTO_BACKUPS_KEPT
                            && keptDays.add(day);
            if (!keep) {
                try {
                    DocumentsContract.deleteDocument(resolver, (Uri) item[0]);
                } catch (Exception ignored) { /* extra copy only */ }
            }
        }
        return null;
    }

    /** The chosen SAF tree, only while a persisted WRITE grant for it
        actually exists; a revoked grant clears the preference so
        callers prompt for a folder instead of writing anywhere. */
    private Uri validSafTreeUri() {
        String treeStr = prefs.getString(PREF_SAF_TREE_URI, null);
        if (treeStr == null) return null;
        Uri tree = Uri.parse(treeStr);
        for (UriPermission perm : getContentResolver().getPersistedUriPermissions()) {
            if (perm.isWritePermission() && tree.equals(perm.getUri())) return tree;
        }
        prefs.edit().remove(PREF_SAF_TREE_URI).apply();
        return null;
    }

    /** A verified manual backup in the chosen folder satisfies
        today's daily backup: no second automatic attempt minutes
        later, and no stale Failed row beside a fresh Last backup
        (defect 88). */
    private void markDailySatisfiedByVerifiedBackup() {
        long now = System.currentTimeMillis();
        String hash;
        synchronized (mirrorLock) { hash = lastWrittenMirrorHash; }
        prefs.edit().putLong(PREF_LAST_AUTO_BACKUP, now)
                .putString(PREF_LAST_AUTO_HASH, hash == null ? "" : hash)
                .putString(PREF_LAST_AUTO_STATUS, "ok")
                .putLong(PREF_LAST_AUTO_STATUS_AT, now)
                .remove(PREF_LAST_AUTO_REASON).apply();
    }

    /** Display name of the chosen folder (e.g. "Class
        Attendance"), so Backup can show WHICH folder, not just
        "Chosen" (defect 87). Name only, never a path. */
    private String backupFolderDisplayName() {
        try {
            Uri tree = validSafTreeUri();
            if (tree == null) return "";
            Uri doc = DocumentsContract.buildDocumentUriUsingTree(
                    tree, DocumentsContract.getTreeDocumentId(tree));
            try (Cursor c = getContentResolver().query(doc,
                    new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME},
                    null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    String n = c.getString(0);
                    if (n != null && !n.trim().isEmpty()) return n.trim();
                }
            }
        } catch (Exception ignored) {}
        return "";
    }

    /** Native-origin prompts are web Apple sheets, never native
        dialogs: native sends the kind only, the web layer owns the
        copy and answers via AndroidBridge.nativePromptResult.
        Kinds: auto-backup-folder, storage-error, share-failed,
        picker-cancelled, restore-error, unknown-apps. */
    private void requestNativePrompt(String kind) {
        if (isFinishing() || webView == null) return;
        final String safe;
        switch (kind == null ? "" : kind) {
            case "auto-backup-folder":
            case "storage-error":
            case "share-failed":
            case "picker-cancelled":
            case "restore-error":
            case "unknown-apps":
                safe = kind;
                break;
            default:
                return;
        }
        runOnUiThread(() -> {
            if (isFinishing() || webView == null) return;
            webView.evaluateJavascript(
                    "(function(){try{return !!(window.__nativePrompt"
                            + "&&window.__nativePrompt('" + safe + "'));"
                            + "}catch(e){return false;}})()",
                    null);
        });
    }

    /** Explicit Choose-folder: straight to the system SAF picker,
        no explanation dialog in front of a deliberate tap. The
        persisted read+write grant is taken in onActivityResult;
        a pending automatic backup then writes immediately. */
    private void launchBackupFolderPicker() {
        if (isFinishing()) return;
        // A rechoose supersedes any queued auto write to the old
        // folder and any earlier picker; a pending automatic
        // backup awaiting a folder is re-stamped so this picker
        // can still complete it into the newly chosen folder.
        synchronized (backupFolderLock) {
            long gen = ++backupFolderGeneration;
            folderPickerGeneration = gen;
            if (pendingAutoBackupJson != null) {
                pendingAutoBackupGeneration = gen;
            }
        }
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        try {
            startActivityForResult(intent, SAF_TREE_REQUEST);
        } catch (Exception e) {
            synchronized (backupFolderLock) {
                pendingAutoBackupJson = null;
                folderPickerGeneration = 0;
            }
            requestNativePrompt("storage-error");
        }
    }

    private void promptForBackupFolder() {
        requestNativePrompt("auto-backup-folder");
    }

    /* ---------- Mirror (sequence-guarded, quota-independent) ----------
       mirrorState() is called by the web layer on every save AND
       independently when its localStorage write fails (quota), so the
       mirror never goes stale exactly when it is needed. The web
       layer debounces; native writes synchronously (atomic
       tmp+rename+fsync, exact readback) so the boolean returned to
       JS is the ACTUAL write result, never mere queue acceptance.
       Newest payload wins: each payload carries a monotonic native
       sequence, and a replayed superseded payload (stale onPause
       flush) is detected by content hash and dropped instead of
       overwriting the newer durable mirror. A failed write keeps
       the payload pending for the onPause/onDestroy flush retry. */

    private static String mirrorHash(String json) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(json.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                sb.append(String.format(Locale.US, "%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            return simpleHash(json);
        }
    }

    /** Queue + write one mirror payload; returns the actual result.
        True also when a newer payload is already durable (this one
        is superseded/stale), because the mirror then holds state at
        least as new as the caller's. False only when this payload
        was needed and could not be written+verified. */
    private boolean queueMirror(String json, boolean immediate) {
        if (json == null || json.length() < 2
                || json.length() > 20 * 1024 * 1024) {
            return false;
        }
        try {
            new JSONObject(json);
        } catch (Exception e) {
            return false;
        }
        final long seq;
        final long gen;
        synchronized (mirrorLock) {
            seq = ++mirrorSeqCounter;
            pendingMirrorJson = json;
            pendingMirrorSeq = seq;
            gen = clearGeneration;
            if (pendingMirrorWrite != null) {
                pendingMirrorWrite.cancel(false);
                pendingMirrorWrite = null;
            }
        }
        // immediate only records caller intent (pause/hide flush vs
        // debounced save); both write now so the return is honest.
        return writeMirrorNow(seq, json, gen);
    }

    private void flushMirror() {
        final String json;
        final long seq;
        final long gen;
        synchronized (mirrorLock) {
            if (pendingMirrorWrite != null) {
                pendingMirrorWrite.cancel(false);
                pendingMirrorWrite = null;
            }
            json = pendingMirrorJson;
            seq = pendingMirrorSeq;
            gen = clearGeneration;
        }
        if (json == null) return; // latest already durable
        if (mirrorExecutor.isShutdown()) {
            writeMirrorNow(seq, json, gen);
            return;
        }
        // Retry a previously failed write on the mirror thread;
        // sequence/hash guards keep a stale retry from landing.
        try {
            mirrorExecutor.submit(() -> writeMirrorNow(seq, json, gen));
        } catch (java.util.concurrent.RejectedExecutionException e) {
            writeMirrorNow(seq, json, gen);
        }
    }

    private boolean writeMirrorNow(long seq, String json, long gen) {
        if (json == null || json.length() < 2) return false;
        String hash = mirrorHash(json);
        synchronized (mirrorFileLock) {
            synchronized (mirrorLock) {
                if (gen != clearGeneration) return false; // wiped
                if (seq < lastWrittenMirrorSeq
                        || hash.equals(lastWrittenMirrorHash)
                        || supersededMirrorHashes.contains(hash)) {
                    // Newer (or identical) state is already durable:
                    // never let this stale replay overwrite it.
                    if (pendingMirrorSeq == seq) pendingMirrorJson = null;
                    return true;
                }
            }
            File dest = new File(getFilesDir(), MIRROR_FILE);
            boolean ok = writeFileAtomic(dest, json)
                    && json.equals(readFileString(dest));
            if (!ok) return false; // stays pending for flush retry
            synchronized (mirrorLock) {
                if (lastWrittenMirrorHash != null
                        && !lastWrittenMirrorHash.equals(hash)) {
                    supersededMirrorHashes.add(lastWrittenMirrorHash);
                    while (supersededMirrorHashes.size() > 8) {
                        Iterator<String> it =
                                supersededMirrorHashes.iterator();
                        it.next();
                        it.remove();
                    }
                }
                lastWrittenMirrorHash = hash;
                if (seq > lastWrittenMirrorSeq) {
                    lastWrittenMirrorSeq = seq;
                }
                if (pendingMirrorSeq == seq) pendingMirrorJson = null;
            }
        }
        if (gen == clearGeneration) maybeAutoBackup(json);
        return true;
    }

    /* ---------- Clear all data (Danger zone) ----------
       Wipes everything app-private: mirror, snapshots + sealed
       finals, shared-file cache, native prefs (auto-backup stamps,
       backup-folder grant released), WebView storage/cache/history.
       External backup files already saved/shared outside the app
       (Downloads, chosen folder, Drive) are NOT deleted — the web
       confirmation says so plainly. No undo, no safety snapshot:
       the user typed CLEAR ALL after PIN/recovery. The web layer
       clears its own localStorage and returns to first-run; the
       next bridge mirrorState() (fresh save) re-arms mirroring. */
    private boolean clearAllDataNative() {
        try {
            synchronized (mirrorLock) {
                clearGeneration++;
                if (pendingMirrorWrite != null) pendingMirrorWrite.cancel(false);
                pendingMirrorWrite = null;
                pendingMirrorJson = null;
                pendingMirrorSeq = 0;
                lastWrittenMirrorHash = null;
                supersededMirrorHashes.clear();
                suppressPauseCapture = true;
            }
            synchronized (backupFolderLock) {
                backupFolderGeneration++;
                pendingAutoBackupJson = null;
                folderPickerGeneration = 0;
            }
            synchronized (mirrorFileLock) {
                File mirror = new File(getFilesDir(), MIRROR_FILE);
                if (mirror.exists()) mirror.delete();
                File tmp = new File(getFilesDir(), MIRROR_FILE + ".tmp");
                if (tmp.exists()) tmp.delete();
                File[] snaps = snapshotsDir().listFiles();
                if (snaps != null) for (File f : snaps) f.delete();
            }
            pruneShareCache(0); // every cached shared Excel/APK copy
            // Release + forget the chosen backup-folder grant.
            String treeStr = prefs.getString(PREF_SAF_TREE_URI, null);
            prefs.edit().clear().commit();
            if (treeStr != null) {
                try {
                    getContentResolver().releasePersistableUriPermission(
                            Uri.parse(treeStr),
                            Intent.FLAG_GRANT_READ_URI_PERMISSION
                                    | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                } catch (Exception ignored) {}
            }
            pendingShares.clear();
            // Deliberately NOT WebStorage.deleteAllData()/clearCache:
            // the web layer has already saved the fresh empty state
            // to localStorage; wiping WebView storage here would
            // destroy that fresh state (and is not needed — records,
            // PIN and recovery lived in that state, now replaced).
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /* ---------- Share app (Utilities) ----------
       Copies the installed APK (ApplicationInfo.sourceDir — exactly
       the running build, same signing key) into the token share
       cache as Class-Attendance-v<version>.apk and shares it via
       ShareProvider grant, APK MIME type. With a backup, both files
       go in one ACTION_SEND_MULTIPLE (wildcard type, EXTRA_STREAM list,
       ClipData + FLAG_GRANT_READ_URI_PERMISSION for every URI;
       explicit grantUriPermission only to the chooser-chosen
       package via ShareChosenReceiver — F-01, never to every
       resolver).
       The .cabackup backup is generated by the web layer (PIN/recovery
       already excluded by its serializer); native never invents it.

       v2.8.8 freeze fix: v2.8.7 shareApp(true) blocked the JS
       bridge thread on a latch while evaluateJavascript waited for
       the JS thread that was itself blocked inside the synchronous
       bridge call — a 10s deadlock, modal closed, no chooser.
       Now: web generates the backup first and calls
       shareAppAsync(includeBackup, backupJson, backupFilename),
       which returns immediately; preparation runs on shareExecutor,
       the chooser launches on the UI thread, and the outcome is
       reported via window.__shareAppResult(ok, code, detailJson),
       code one of shared | fallback-apk-backup-saved-folder |
       fallback-apk-backup-unsaved |
       fallback-backup-saved-folder-app-failed | fallback-backup |
       error:<stage>. If the multi-file chooser cannot launch, the
       fallback saves the backup ONLY into the explicitly chosen
       SAF folder (manual Class-Attendance-Backup- prefix, never
       pruned, never Downloads/shared storage) and shares the APK
       alone; with no chosen folder it writes NOTHING and reports
       the backup unsaved so the web layer can ask Share backup
       only / explicit Save to Downloads (Android 10+) / Cancel.
       If the APK chooser also fails it shares the backup alone
       when unsaved — never a silent freeze, never a false
       "app + backup ready".
       Some apps block APK attachments; web copy names
       Nearby/Bluetooth/Drive fallbacks. Diagnostics log only the
       stage code, never student data. */
    /** Pure fallback decision (JVM-testable): given whether the
        APK-alone share launched, whether the backup was verified-
        saved into the explicitly chosen folder, and whether a
        backup-alone share launched, the exact result code. No
        outcome claims app+backup together after a fallback. */
    static String shareFallbackCode(boolean apkShared,
                                    boolean backupSavedToFolder,
                                    boolean backupShared) {
        if (apkShared) {
            return backupSavedToFolder
                    ? "fallback-apk-backup-saved-folder"
                    : "fallback-apk-backup-unsaved";
        }
        if (backupSavedToFolder) {
            return "fallback-backup-saved-folder-app-failed";
        }
        return backupShared ? "fallback-backup"
                : "error:launch-backup-unsaved";
    }

    private void notifyShareAppResult(boolean ok, String code) {
        notifyShareAppResult(ok, code, null);
    }

    private void notifyShareAppResult(boolean ok, String code,
                                      JSONObject detail) {
        Log.i("ClassAttendance", "shareApp result ok=" + ok
                + " code=" + code);
        if (webView == null) return;
        String detailArg = detail == null ? "null"
                : JSONObject.quote(detail.toString());
        String js = "(function(){try{if(window.__shareAppResult)"
                + "window.__shareAppResult(" + ok + ","
                + JSONObject.quote(code) + "," + detailArg
                + ");}catch(e){}})()";
        runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(js, null);
        });
    }

    private void notifyShareBackupResult(boolean ok, String code) {
        Log.i("ClassAttendance", "shareBackup result ok=" + ok
                + " code=" + code);
        if (webView == null) return;
        String js = "(function(){try{if(window.__shareBackupResult)"
                + "window.__shareBackupResult(" + ok + ","
                + JSONObject.quote(code) + ");}catch(e){}})()";
        runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(js, null);
        });
    }

    /** Stream-copy a file into the token share cache (no whole-file
        byte[] in memory), fsync, verify exact length. */
    private File copyShareCacheFile(String safeName, File src)
            throws Exception {
        pruneShareCache(10 * 60 * 1000L);
        File dir = new File(getCacheDir(), "shared");
        if (!dir.exists() && !dir.mkdirs()) throw new Exception("no share cache");
        // Opaque cache filename: random token + extension only, so
        // no roll/name/subject ever appears in the path or URI. The
        // clean display name is registered in-memory and reported
        // by ShareProvider only to the granted chosen target.
        File file = new File(dir, randomToken() + shareExtension(safeName));
        long copied = 0;
        try (FileInputStream in = new FileInputStream(src);
             FileOutputStream out = new FileOutputStream(file)) {
            byte[] chunk = new byte[64 * 1024];
            int n;
            while ((n = in.read(chunk)) > 0) {
                out.write(chunk, 0, n);
                copied += n;
            }
            out.flush();
            out.getFD().sync();
        }
        if (copied != src.length() || file.length() != src.length()) {
            deleteShareCacheFile(file);
            throw new Exception("apk copy size mismatch");
        }
        ShareProvider.registerDisplayName(file.getName(), safeName);
        mainHandler.postDelayed(() -> deleteShareCacheFile(file),
                10 * 60 * 1000L);
        return file;
    }

    /** F-01: revoke every read grant for one shared URI. Called
        when its cache file is pruned/deleted, so a chosen-target
        grant never outlives the cached copy. */
    private void revokeShareUri(Uri uri) {
        if (uri == null) return;
        try {
            revokeUriPermission(uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (Exception ignored) {}
    }

    /** Delete one token share-cache file and revoke its grants.
        Every share-cache deletion goes through here. */
    private void deleteShareCacheFile(File file) {
        if (file == null) return;
        ShareProvider.unregisterDisplayName(file.getName());
        revokeShareUri(shareUri(file));
        try { file.delete(); } catch (Exception ignored) {}
    }

    private Intent buildShareAppIntent(ArrayList<Uri> uris, String apkName,
                                       boolean withBackup, String version,
                                       String shareText) {
        Intent send;
        if (withBackup) {
            send = new Intent(Intent.ACTION_SEND_MULTIPLE);
            send.setType("*/*");
            send.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            // No EXTRA_SUBJECT / descriptive ClipData label: share
            // metadata must not carry filenames or record details.
            if (shareText != null && !shareText.isEmpty()) {
                // Recipient guidance beside the two files, for
                // targets that show text (EXTRA_TEXT).
                send.putExtra(Intent.EXTRA_TEXT, shareText);
            }
            ClipData clip = ClipData.newUri(getContentResolver(),
                    "Class Attendance", uris.get(0));
            for (int i = 1; i < uris.size(); i++) {
                clip.addItem(new ClipData.Item(uris.get(i)));
            }
            send.setClipData(clip);
        } else {
            send = new Intent(Intent.ACTION_SEND);
            send.setType("application/vnd.android.package-archive");
            send.putExtra(Intent.EXTRA_STREAM, uris.get(0));
            send.setClipData(ClipData.newUri(
                    getContentResolver(), "Class Attendance", uris.get(0)));
        }
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        return send;
    }

    private boolean launchSingleShare(Uri uri, String type,
                                      String title) {
        ArrayList<Uri> one = new ArrayList<>();
        one.add(uri);
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType(type);
        send.putExtra(Intent.EXTRA_STREAM, uri);
        // Generic label only: no filename/roll/name/subject metadata.
        send.setClipData(ClipData.newUri(
                getContentResolver(), "Class Attendance file", uri));
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        return launchChooserSync(send, title, one);
    }

    /** Async entry: returns true when accepted. Always reports the
        outcome through __shareAppResult; never blocks the caller. */
    private boolean shareAppAsyncInternal(final boolean includeBackup,
                                          final String backupJson,
                                          final String backupFilename) {
        return shareAppAsyncInternal(includeBackup, backupJson,
                backupFilename, null);
    }

    private boolean shareAppAsyncInternal(final boolean includeBackup,
                                          final String backupJson,
                                          final String backupFilename,
                                          final String shareText) {
        if (!shareAppBusy.compareAndSet(false, true)) {
            notifyShareAppResult(false, "error:busy");
            return false;
        }
        try {
            shareExecutor.execute(() -> {
                ArrayList<File> files = new ArrayList<>();
                try {
                    String version = getPackageManager()
                            .getPackageInfo(getPackageName(), 0).versionName;
                    String apkName = "Class-Attendance-v" + version + ".apk";
                    File src = new File(getApplicationInfo().sourceDir);
                    if (!src.isFile() || src.length() == 0
                            || src.length() > 100L * 1024 * 1024) {
                        notifyShareAppResult(false, "error:apk-source");
                        return;
                    }
                    File apkFile = copyShareCacheFile(apkName, src);
                    files.add(apkFile);
                    ArrayList<Uri> uris = new ArrayList<>();
                    uris.add(shareUri(apkFile));
                    boolean withBackup = includeBackup && backupJson != null
                            && backupJson.trim().length() >= 2;
                    byte[] backupBytes = null;
                    String safeBackupName = null;
                    if (includeBackup && !withBackup) {
                        notifyShareAppResult(false, "error:backup-empty");
                        for (File f : files) deleteShareCacheFile(f);
                        return;
                    }
                    if (withBackup) {
                        // .cabackup wrapper only; bytes verbatim.
                        backupBytes = backupJson.getBytes(StandardCharsets.UTF_8);
                        if (parseBackupWrapper(backupBytes) == null) {
                            notifyShareAppResult(false,
                                    "error:backup-format");
                            for (File f : files) deleteShareCacheFile(f);
                            return;
                        }
                        if (backupBytes.length > 50L * 1024 * 1024) {
                            notifyShareAppResult(false, "error:backup-large");
                            for (File f : files) deleteShareCacheFile(f);
                            return;
                        }
                        safeBackupName = ensureBackupFilename(backupFilename);
                        File bf = writeShareCacheFile(safeBackupName, backupBytes);
                        files.add(bf);
                        uris.add(shareUri(bf));
                    }
                    Intent send = buildShareAppIntent(uris, apkName,
                            withBackup, version, shareText);
                    boolean ok = launchChooserSync(send, withBackup
                            ? "Share app + backup" : "Share app",
                            uris);
                    if (ok) {
                        notifyShareAppResult(true, "shared");
                        return;
                    }
                    if (!withBackup) {
                        for (File f : files) deleteShareCacheFile(f);
                        notifyShareAppResult(false, "error:launch");
                        return;
                    }
                    // Multi-file chooser would not launch. Save the
                    // backup ONLY into the explicitly chosen SAF
                    // folder (manual prefix, verified); no folder
                    // (or folder write fails) = write NOTHING —
                    // never Downloads/shared storage silently.
                    BackupWriteResult saved = null;
                    try {
                        saved = writeBackupToDestination(backupBytes,
                                safeBackupName, "folder");
                    } catch (Exception ignored) {}
                    JSONObject detail = null;
                    if (saved != null) {
                        detail = new JSONObject();
                        try {
                            detail.put("filename", saved.filename);
                            detail.put("where", "folder");
                        } catch (Exception ignored) {}
                    }
                    boolean apkOk = launchSingleShare(uris.get(0),
                            "application/vnd.android.package-archive",
                            "Share app");
                    if (apkOk) {
                        notifyShareAppResult(true, shareFallbackCode(
                                true, saved != null, false), detail);
                        return;
                    }
                    if (saved != null) {
                        notifyShareAppResult(false, shareFallbackCode(
                                false, true, false), detail);
                        return;
                    }
                    boolean backupOk = launchSingleShare(uris.get(1),
                            BACKUP_MIME, "Share backup");
                    if (!backupOk) for (File f : files) deleteShareCacheFile(f);
                    notifyShareAppResult(backupOk, shareFallbackCode(
                            false, false, backupOk));
                } catch (Exception e) {
                    for (File f : files) deleteShareCacheFile(f);
                    Log.w("ClassAttendance", "shareApp failed: "
                            + e.getClass().getSimpleName());
                    notifyShareAppResult(false, "error:prepare");
                } finally {
                    shareAppBusy.set(false);
                }
            });
            return true;
        } catch (Exception e) {
            shareAppBusy.set(false);
            notifyShareAppResult(false, "error:queue");
            return false;
        }
    }

    private boolean writeFileAtomic(File dest, String content) {
        try {
            File parent = dest.getParentFile();
            if (parent != null && !parent.exists()) parent.mkdirs();
            File tmp = new File(parent, dest.getName() + ".tmp");
            byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
            try (FileOutputStream out = new FileOutputStream(tmp)) {
                out.write(bytes);
                out.getFD().sync();
            }
            if (tmp.length() != bytes.length) return false;
            if (!tmp.renameTo(dest)) {
                // Never truncate the last good file as a fallback:
                // keep dest intact (tmp remains for inspection) and
                // report failure.
                return false;
            }
            return dest.length() == bytes.length;
        } catch (Exception e) {
            return false;
        }
    }

    private String readFileString(File f) {
        try {
            if (!f.isFile() || f.length() == 0) return "";
            if (f.length() > 50L * 1024 * 1024) return ""; // sanity cap
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            try (FileInputStream in = new FileInputStream(f)) {
                byte[] chunk = new byte[8192];
                int n;
                while ((n = in.read(chunk)) >= 0) {
                    buf.write(chunk, 0, n);
                    if (buf.size() > 50 * 1024 * 1024) return "";
                }
            }
            return new String(buf.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "";
        }
    }

    /* ---------- Native snapshots (outside localStorage quota) ----------
       Rotating dated snapshots in files/snapshots/, last 7 kept.
       Sealed semester finals (semester-<id>-final.json) are NEVER
       rotated or pruned. Contract:
         AndroidBridge.saveSnapshot(dateKey, json)   -> boolean
         AndroidBridge.listSnapshots()               -> JSON string
             [{"dateKey":"2026-12-21","bytes":123,"modified":...,
               "sealed":false}, ...] newest first, sealed included
             with dateKey "semester-<id>-final"
         AndroidBridge.getSnapshot(dateKey)          -> json or ""
         AndroidBridge.saveSealedSnapshot(semester, json) -> boolean
         AndroidBridge.deleteSealedSnapshot(semester)    -> boolean
         AndroidBridge.deleteSnapshot("semester-<id>-final") -> boolean
       dateKey/semester are strictly sanitised ([A-Za-z0-9_-]{1,40});
       the web layer caps keys at 40 chars, longer keys are refused.
       Deletion only ever removes that one sealed file, and only from
       the explicit delete-semester flow. */

    private static final int SNAPSHOTS_KEPT = 7;

    private File snapshotsDir() {
        File dir = new File(getFilesDir(), "snapshots");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private String sanitiseKey(String key) {
        if (key == null) return null;
        String k = key.trim();
        return k.matches("[A-Za-z0-9_-]{1,40}") ? k : null;
    }

    private boolean saveSnapshotFile(String dateKey, String json, boolean sealed) {
        String key = sanitiseKey(dateKey);
        if (key == null || json == null || json.length() < 2
                || json.length() > 10 * 1024 * 1024) return false;
        String name = sealed ? ("semester-" + key + "-final.json")
                             : ("snapshot-" + key + ".json");
        try { new JSONObject(json); }
        catch (Exception e) { return false; } // never snapshot garbage
        File dest = new File(snapshotsDir(), name);
        boolean ok = writeFileAtomic(dest, json);
        if (ok) {
            // Readback: exact content equality + parse, else report
            // failure so the web layer does not trust this snapshot.
            String back = readFileString(dest);
            if (!json.equals(back)) return false;
            try { new JSONObject(back); }
            catch (Exception e) { return false; }
        }
        if (ok && !sealed) pruneSnapshots();
        return ok;
    }

    /** Newest-first without Comparator.comparingLong/reversed
        (API 24+; would crash API 21-23 with NoSuchMethodError). */
    private static void sortFilesNewestFirst(File[] files) {
        Arrays.sort(files, new Comparator<File>() {
            @Override
            public int compare(File a, File b) {
                long d = b.lastModified() - a.lastModified();
                return d < 0 ? -1 : (d > 0 ? 1 : 0);
            }
        });
    }

    private void pruneSnapshots() {
        File[] files = snapshotsDir().listFiles(
                (d, n) -> n.startsWith("snapshot-") && n.endsWith(".json"));
        if (files == null || files.length <= SNAPSHOTS_KEPT) return;
        sortFilesNewestFirst(files);
        for (int i = SNAPSHOTS_KEPT; i < files.length; i++) files[i].delete();
    }

    private String listSnapshotsJson() {
        JSONArray arr = new JSONArray();
        try {
            File[] files = snapshotsDir().listFiles((d, n) ->
                    (n.startsWith("snapshot-") && n.endsWith(".json"))
                    || (n.startsWith("semester-") && n.endsWith("-final.json")));
            if (files != null) {
                sortFilesNewestFirst(files);
                for (File f : files) {
                    try {
                        String n = f.getName();
                        boolean sealed = n.startsWith("semester-");
                        String key = sealed
                                ? n.substring(0, n.length() - ".json".length())
                                : n.substring("snapshot-".length(),
                                              n.length() - ".json".length());
                        JSONObject o = new JSONObject();
                        o.put("dateKey", key);
                        o.put("bytes", f.length());
                        o.put("modified", f.lastModified());
                        o.put("sealed", sealed);
                        arr.put(o);
                    } catch (Exception ignored) { /* one bad file, not all */ }
                }
            }
        } catch (Exception ignored) {}
        return arr.toString();
    }

    private String getSnapshotJson(String dateKey) {
        String key = sanitiseKey(dateKey);
        if (key == null) return "";
        File sealed = new File(snapshotsDir(), key + ".json");
        if (key.startsWith("semester-") && sealed.isFile()) {
            return readFileString(sealed);
        }
        return readFileString(new File(snapshotsDir(), "snapshot-" + key + ".json"));
    }

    /* Delete ONLY one sealed semester-final file, and only when the
       web layer's delete-semester flow explicitly asks (user ticked
       "also delete sealed copy" + typed DELETE). Keys are strictly
       sanitised and the canonical parent must be files/snapshots/,
       so no path traversal or arbitrary-file deletion is possible.
       Returns true when the sealed file is gone afterwards
       (idempotent: web calls both bridge names), false on a bad key
       or a failed delete. */
    private boolean deleteSealedSnapshotFile(String fileName) {
        try {
            File dir = snapshotsDir();
            File target = new File(dir, fileName);
            String dirPath = dir.getCanonicalPath();
            String parentPath = target.getCanonicalFile().getParent();
            if (!dirPath.equals(parentPath)) return false;
            if (!target.exists()) return true;
            if (!target.isFile()) return false;
            return target.delete() || !target.exists();
        } catch (Exception e) {
            return false;
        }
    }

    private boolean deleteSealedSnapshotBySemester(String semester) {
        String key = sanitiseKey(semester);
        if (key == null) return false;
        return deleteSealedSnapshotFile("semester-" + key + "-final.json");
    }

    private boolean deleteSnapshotByKey(String key) {
        String k = sanitiseKey(key);
        // Only sealed semester finals are deletable through this path:
        // "semester-<id>-final" exactly, never rotating snapshots.
        if (k == null || !k.matches("semester-[A-Za-z0-9_-]+-final")) {
            return false;
        }
        return deleteSealedSnapshotFile(k + ".json");
    }

    /* ---------- Share cache hygiene ----------
       Cached share files have opaque random-token names (display
       names only in ShareProvider's registry) and are pruned:
       all on process start, older-than-10-minutes before each new
       share, and the just-shared file is deleted after 10 minutes.
       ShareProvider is exported=false; only the chosen target gets
       a temporary read grant. */

    private void pruneShareCache(long maxAgeMs) {
        try {
            File dir = new File(getCacheDir(), "shared");
            File[] files = dir.listFiles();
            if (files == null) return;
            long cutoff = System.currentTimeMillis() - maxAgeMs;
            for (File f : files) {
                if (maxAgeMs == 0 || f.lastModified() < cutoff) {
                    deleteShareCacheFile(f); // revokes F-01 grants too
                }
            }
        } catch (Exception ignored) {}
    }

    private String randomToken() {
        byte[] b = new byte[16];
        secureRandom.nextBytes(b);
        StringBuilder sb = new StringBuilder(32);
        for (byte v : b) sb.append(String.format(Locale.US, "%02x", v));
        return sb.toString();
    }

    /* ---------- Backup confirmation + direct save ----------
       Contract: window.__backupConfirmed(filename, success, where,
       detailJsonString). Fired only after a direct chosen-folder
       or Downloads write is read back and verified (length,
       SHA-256, wrapper magic/format/checksum/counts). Sharing a
       backup never fires it and never moves Last backup. */
    private static final class BackupWriteResult {
        final String filename;
        final String where;
        final JSONObject detail;
        BackupWriteResult(String filename, String where, JSONObject detail) {
            this.filename = filename;
            this.where = where;
            this.detail = detail;
        }
    }

    /** Parse and structurally validate a .cabackup wrapper. A bare
        payload is not a backup file and returns null. Checksum
        fields must be present; exact readback bytes are compared
        by hash in verifyWrittenBackupDetail, so native never has
        to reproduce the web layer's canonical serialization. */
    private JSONObject parseBackupWrapper(byte[] bytes) {
        if (bytes == null || bytes.length < 2
                || bytes.length > 50L * 1024 * 1024) return null;
        try {
            JSONObject wrapper = new JSONObject(
                    new String(bytes, StandardCharsets.UTF_8));
            if (!BACKUP_MAGIC.equals(wrapper.optString("magic", ""))) {
                return null;
            }
            if (!"cabackup".equals(wrapper.optString("format", ""))) {
                return null;
            }
            Object version = wrapper.opt("formatVersion");
            if (!(version instanceof Number)
                    || ((Number) version).doubleValue() != 1.0) {
                return null;
            }
            if (wrapper.has("app")
                    && !"cr-attendance".equals(wrapper.optString("app", ""))) {
                return null;
            }
            JSONObject payload = wrapper.optJSONObject("payload");
            if (payload == null
                    || !"cr-attendance".equals(payload.optString("app", ""))
                    || payload.optInt("schemaVersion", 0) != 3
                    || payload.optJSONObject("data") == null
                    || payload.optString("checksum", "").isEmpty()
                    || wrapper.optString("checksum", "").isEmpty()) {
                return null;
            }
            JSONObject wrapperCounts = wrapper.optJSONObject("counts");
            JSONObject payloadCounts = payload.optJSONObject("counts");
            if (wrapperCounts == null || payloadCounts == null) return null;
            String[] keys = {"semesters", "students", "subjects", "lectures"};
            for (String key : keys) {
                Object w = wrapperCounts.opt(key);
                Object p = payloadCounts.opt(key);
                if (!(w instanceof Number) || !(p instanceof Number)) {
                    return null;
                }
                double wd = ((Number) w).doubleValue();
                double pd = ((Number) p).doubleValue();
                if (wd < 0 || pd < 0 || wd != Math.floor(wd)
                        || pd != Math.floor(pd) || wd != pd) {
                    return null;
                }
            }
            return wrapper;
        } catch (Exception e) {
            return null;
        }
    }


    /** JS JSON.stringify canonical form of a parsed JSON value.
        org.json's own toString escapes "/" and orders differently,
        so it cannot reproduce the web layer's simpleHash checksum
        for names like "Maths/Stats". This serializer matches
        JSON.stringify: insertion order (or sorted keys for the
        data-consistency token), minimal string escapes, JS number
        formatting. */
    private static String jsCanonicalJson(Object value, boolean sortKeys)
            throws Exception {
        StringBuilder out = new StringBuilder();
        writeJsCanonical(value, sortKeys, out);
        return out.toString();
    }

    private static void writeJsCanonical(Object value, boolean sortKeys,
                                         StringBuilder out)
            throws Exception {
        if (value == null || value == JSONObject.NULL) {
            out.append("null");
            return;
        }
        if (value instanceof JSONObject) {
            JSONObject object = (JSONObject) value;
            java.util.List<String> keys = new ArrayList<>();
            Iterator<String> it = object.keys();
            while (it.hasNext()) keys.add(it.next());
            if (sortKeys) Collections.sort(keys);
            out.append('{');
            boolean first = true;
            for (String key : keys) {
                Object child = object.opt(key);
                if (child == null) continue;
                if (!first) out.append(',');
                first = false;
                writeJsString(key, out);
                out.append(':');
                writeJsCanonical(child, sortKeys, out);
            }
            out.append('}');
            return;
        }
        if (value instanceof JSONArray) {
            JSONArray array = (JSONArray) value;
            out.append('[');
            for (int i = 0; i < array.length(); i++) {
                if (i > 0) out.append(',');
                writeJsCanonical(array.opt(i), sortKeys, out);
            }
            out.append(']');
            return;
        }
        if (value instanceof String) {
            writeJsString((String) value, out);
            return;
        }
        if (value instanceof Boolean) {
            out.append(value.toString());
            return;
        }
        if (value instanceof Number) {
            double d = ((Number) value).doubleValue();
            if (Double.isNaN(d) || Double.isInfinite(d)) {
                out.append("null");
            } else if (d == Math.floor(d) && Math.abs(d) < 1e21) {
                out.append(Long.toString((long) d));
            } else {
                String text = Double.toString(d);
                int e = text.indexOf('E');
                if (e >= 0) {
                    String mantissa = text.substring(0, e);
                    int exponent = Integer.parseInt(text.substring(e + 1));
                    text = mantissa + "e" + (exponent >= 0 ? "+" : "")
                            + exponent;
                }
                out.append(text);
            }
            return;
        }
        writeJsString(String.valueOf(value), out);
    }

    private static void writeJsString(String value, StringBuilder out) {
        out.append('"');
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"': out.append("\\\""); break;
                case '\\': out.append("\\\\"); break;
                case '\b': out.append("\\b"); break;
                case '\f': out.append("\\f"); break;
                case '\n': out.append("\\n"); break;
                case '\r': out.append("\\r"); break;
                case '\t': out.append("\\t"); break;
                default:
                    if (c < 0x20
                            || (Character.isHighSurrogate(c)
                                    && (i + 1 >= value.length()
                                            || !Character.isLowSurrogate(
                                                    value.charAt(i + 1))))
                            || (Character.isLowSurrogate(c)
                                    && (i == 0
                                            || !Character.isHighSurrogate(
                                                    value.charAt(i - 1))))) {
                        out.append(String.format(Locale.US,
                                "\\u%04x", (int) c));
                    } else {
                        out.append(c);
                    }
            }
        }
        out.append('"');
    }

    private static boolean containsSecretKey(Object value) {
        if (value instanceof JSONObject) {
            JSONObject object = (JSONObject) value;
            Iterator<String> it = object.keys();
            while (it.hasNext()) {
                String key = it.next();
                String lower = key.toLowerCase(Locale.US);
                if (lower.startsWith("pin")
                        || lower.startsWith("recovery")
                        || lower.startsWith("password")) {
                    return true;
                }
                if (containsSecretKey(object.opt(key))) return true;
            }
        } else if (value instanceof JSONArray) {
            JSONArray array = (JSONArray) value;
            for (int i = 0; i < array.length(); i++) {
                if (containsSecretKey(array.opt(i))) return true;
            }
        }
        return false;
    }

    /** Core data shape shared by the backup payload and the native
        mirror, normalised the way buildBackupObject strips legacy
        fields. Sorted-key canonical form feeds the consistency
        token, so key order can never cause a false mismatch. */
    private JSONObject normalizedCoreData(JSONObject source)
            throws Exception {
        JSONObject core = new JSONObject();
        core.put("version", 3);
        String[] collections = {"semesters", "students", "subjects",
                "lectures", "timetable", "skipped", "teachers"};
        for (String key : collections) {
            Object value = source.opt(key);
            if (value == null || value == JSONObject.NULL) {
                core.put(key, new JSONArray());
            } else if (value instanceof JSONArray) {
                core.put(key, new JSONArray(value.toString()));
            } else if (value instanceof JSONObject) {
                core.put(key, new JSONObject(value.toString()));
            } else {
                core.put(key, value);
            }
        }
        String[] ids = {"currentSemesterId", "selectedSemesterId"};
        for (String key : ids) {
            Object value = source.opt(key);
            core.put(key, value == null ? JSONObject.NULL : value);
        }
        stripLegacyFields(core.optJSONArray("students"),
                new String[]{"email", "lastWarnedAt"});
        stripLegacyFields(core.optJSONArray("subjects"),
                new String[]{"fullName"});
        stripLegacyFields(core.optJSONArray("lectures"),
                new String[]{"subjectFullName"});
        JSONObject settings = new JSONObject();
        JSONObject sourceSettings = source.optJSONObject("settings");
        String[] settingKeys = {"rollPrefix", "rollDigits",
                "eligibilityPct", "warningPct", "minLectures",
                "nextStudentN", "seq"};
        for (String key : settingKeys) {
            if (sourceSettings != null && sourceSettings.has(key)
                    && !sourceSettings.isNull(key)) {
                settings.put(key, sourceSettings.get(key));
            }
        }
        settings.put("haptics", sourceSettings == null
                || sourceSettings.optBoolean("haptics", true));
        core.put("settings", settings);
        return core;
    }

    private static void stripLegacyFields(JSONArray array, String[] keys) {
        if (array == null) return;
        for (int i = 0; i < array.length(); i++) {
            JSONObject item = array.optJSONObject(i);
            if (item == null) continue;
            for (String key : keys) item.remove(key);
        }
    }

    private String dataToken(JSONObject coreData) {
        try {
            return mirrorHash(jsCanonicalJson(coreData, true));
        } catch (Exception e) {
            return null;
        }
    }

    /** Token of the data the app currently holds (newest mirror
        payload first), or null when no mirror exists yet. */
    private String currentDataToken() {
        try {
            String mirror = pendingMirrorJson;
            if (mirror == null || mirror.length() < 2) {
                mirror = readFileString(new File(getFilesDir(), MIRROR_FILE));
            }
            if (mirror == null || mirror.length() < 2) return null;
            JSONObject state = new JSONObject(mirror);
            if (state.optJSONArray("students") == null
                    && state.optJSONArray("subjects") == null
                    && state.optJSONArray("lectures") == null) {
                return null;
            }
            return dataToken(normalizedCoreData(state));
        } catch (Exception e) {
            return null;
        }
    }

    /** Full native validation of a pre-install backup: wrapper and
        payload checksums recomputed in JS canonical form, counts
        against the actual collections, no PIN/recovery material,
        and a data-consistency token that must match the data the
        app currently holds (a stale snapshot is refused). Returns
        the token, or null when the backup must not gate an install.
        Read-only: migration/data/PIN/recovery are never touched. */
    private String validateInstallBackup(JSONObject wrapper) {
        try {
            if (wrapper == null) return null;
            JSONObject payload = wrapper.getJSONObject("payload");
            JSONObject data = payload.getJSONObject("data");
            if (!wrapper.optString("checksum", "").equals(
                    simpleHash(jsCanonicalJson(payload, false)))) {
                return null;
            }
            if (!payload.optString("checksum", "").equals(
                    simpleHash(jsCanonicalJson(data, false)))) {
                return null;
            }
            if (containsSecretKey(payload)) return null;
            String[] keys = {"semesters", "students", "subjects",
                    "lectures"};
            int[] wrapperCounts = new int[4];
            int[] payloadCounts = new int[4];
            int[] actualCounts = new int[4];
            JSONObject wc = wrapper.getJSONObject("counts");
            JSONObject pc = payload.getJSONObject("counts");
            for (int i = 0; i < keys.length; i++) {
                wrapperCounts[i] = wc.optInt(keys[i], -1);
                payloadCounts[i] = pc.optInt(keys[i], -1);
                JSONArray array = data.optJSONArray(keys[i]);
                if (array == null) return null;
                actualCounts[i] = array.length();
            }
            if (!UpdatePolicy.backupCountsMatch(
                    wrapperCounts, payloadCounts, actualCounts)) {
                return null;
            }
            String token = dataToken(normalizedCoreData(data));
            if (token == null) return null;
            String current = currentDataToken();
            if (current != null && !current.equals(token)) return null;
            return token;
        } catch (Exception e) {
            return null;
        }
    }

    private JSONObject backupDetail(JSONObject wrapper, String filename,
                                    long bytes) {
        try {
            JSONObject detail = new JSONObject();
            detail.put("filename", filename);
            detail.put("checksum", wrapper.optString("checksum", ""));
            detail.put("counts", new JSONObject(
                    wrapper.getJSONObject("counts").toString()));
            detail.put("bytes", bytes);
            return detail;
        } catch (Exception e) {
            return null;
        }
    }

    private void notifyBackupConfirmed(String filename, boolean success,
                                       String where) {
        notifyBackupConfirmedDetail(filename, success, where, null);
    }

    private void notifyBackupConfirmedDetail(String filename,
                                             boolean success,
                                             String where,
                                             JSONObject detail) {
        if (webView == null) return;
        String detailArg = detail == null ? "null"
                : JSONObject.quote(detail.toString());
        String js = "(function(){try{if(window.__backupConfirmed)"
                + "window.__backupConfirmed(" + JSONObject.quote(filename)
                + "," + success + "," + JSONObject.quote(where)
                + "," + detailArg + ");}catch(e){}})()";
        runOnUiThread(() -> webView.evaluateJavascript(js, null));
    }

    private void notifyBackupSaveFailed(String filename, String where,
                                        String error) {
        try {
            JSONObject detail = new JSONObject();
            detail.put("error", error == null ? "write-failed" : error);
            notifyBackupConfirmedDetail(filename, false, where, detail);
        } catch (Exception ignored) {
            notifyBackupConfirmed(filename, false, where);
        }
    }

    /** Readback verification: exact length + SHA-256, then wrapper
        magic/format/version/checksum/counts from the bytes actually
        read. Returns the verified detail (filename filled by the
        caller once the provider's actual display name is known). */
    private JSONObject verifyWrittenBackupDetail(Uri uri, byte[] expected,
                                                 JSONObject expectedWrapper) {
        try {
            if (expectedWrapper == null) return null;
            MessageDigest want = MessageDigest.getInstance("SHA-256");
            want.update(expected);
            byte[] wantHash = want.digest();
            MessageDigest got = MessageDigest.getInstance("SHA-256");
            long total = 0;
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                if (in == null) return null;
                byte[] chunk = new byte[64 * 1024];
                int n;
                while ((n = in.read(chunk)) > 0) {
                    total += n;
                    if (total > 50L * 1024 * 1024) return null;
                    got.update(chunk, 0, n);
                    buf.write(chunk, 0, n);
                }
            }
            if (total != expected.length) return null;
            if (!MessageDigest.isEqual(wantHash, got.digest())) return null;
            JSONObject actualWrapper = parseBackupWrapper(buf.toByteArray());
            if (actualWrapper == null) return null;
            if (!expectedWrapper.optString("checksum", "").equals(
                    actualWrapper.optString("checksum", ""))) return null;
            JSONObject expectedCounts = expectedWrapper.optJSONObject("counts");
            JSONObject actualCounts = actualWrapper.optJSONObject("counts");
            if (expectedCounts == null || actualCounts == null) return null;
            String[] keys = {"semesters", "students", "subjects", "lectures"};
            for (String key : keys) {
                if (expectedCounts.optInt(key, -1)
                        != actualCounts.optInt(key, -2)) return null;
            }
            return backupDetail(actualWrapper, "", total);
        } catch (Exception e) {
            Log.w("ClassAttendance", "backup readback verify failed: "
                    + e.getClass().getSimpleName());
            return null;
        }
    }

    private boolean verifyWrittenBackup(Uri uri, byte[] expected) {
        return verifyWrittenBackupDetail(
                uri, expected, parseBackupWrapper(expected)) != null;
    }

    private String displayName(Uri uri) {
        if (uri == null) return null;
        try (Cursor c = getContentResolver().query(uri,
                new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME},
                null, null, null)) {
            if (c != null && c.moveToFirst()) return c.getString(0);
        } catch (Exception ignored) {}
        return null;
    }

    /** Provider actual name must be the requested backup name or a
        numeric collision suffix of it. A temp name or an appended
        foreign extension is not a confirmed save. */
    private static boolean acceptableBackupName(String requested,
                                                String actual) {
        if (requested == null || actual == null) return false;
        if (actual.equalsIgnoreCase(requested)) return true;
        String reqLower = requested.toLowerCase(Locale.US);
        String actLower = actual.toLowerCase(Locale.US);
        if (!reqLower.endsWith(BACKUP_EXT)
                || !actLower.endsWith(BACKUP_EXT)) return false;
        String base = reqLower.substring(
                0, reqLower.length() - BACKUP_EXT.length());
        String actualBase = actLower.substring(
                0, actLower.length() - BACKUP_EXT.length());
        if (!actualBase.startsWith(base + "-")) return false;
        String suffix = actualBase.substring(base.length() + 1);
        if (suffix.isEmpty()) return false;
        for (int i = 0; i < suffix.length(); i++) {
            if (!Character.isDigit(suffix.charAt(i))) return false;
        }
        return true;
    }

    /** Direct backup write to an EXPLICIT destination only:
        "folder" = chosen SAF folder only, "downloads" = Downloads
        only (Android 10+, and only when the user explicitly tapped
        Save to Downloads). There is deliberately no "auto"
        destination: no caller may fall through to Downloads/shared
        storage with a plaintext backup. Unknown destination =
        write nothing. No chooser/share sheet is launched here. */
    private BackupWriteResult writeBackupToDestination(
            byte[] bytes, String filename, String destination) {
        JSONObject wrapper = parseBackupWrapper(bytes);
        if (wrapper == null) return null;
        String safeName = ensureBackupFilename(filename);
        try {
            if ("folder".equals(destination)) {
                if (validSafTreeUri() == null) return null;
                BackupWriteResult result =
                        writeBytesSaf(bytes, safeName, wrapper);
                if (result != null) markDailySatisfiedByVerifiedBackup();
                return result;
            }
            if ("downloads".equals(destination)) {
                if (Build.VERSION.SDK_INT < 29) return null;
                return writeBytesDownloads(bytes, safeName, wrapper);
            }
        } catch (Exception ignored) {}
        return null;
    }

    /** Manual backup to Downloads (Android 10+ MediaStore).
        Temp-named pending copy first, readback-verify, then rename
        to the collision-free final name and confirm the provider's
        actual display name. Any failure deletes the partial/temp
        copy and reports no save. */
    private BackupWriteResult writeBytesDownloads(
            byte[] bytes, String filename, JSONObject wrapper)
            throws Exception {
        ContentResolver resolver = getContentResolver();
        Uri collection = MediaStore.Downloads.getContentUri(
                MediaStore.VOLUME_EXTERNAL_PRIMARY);
        String relativePath = "Download/Class Attendance/";
        filename = ensureBackupFilename(filename);
        Set<String> existingNames = new HashSet<>();
        try (Cursor c = resolver.query(collection,
                new String[]{MediaStore.Downloads.DISPLAY_NAME},
                MediaStore.Downloads.RELATIVE_PATH + "=?",
                new String[]{relativePath}, null)) {
            if (c != null) {
                while (c.moveToNext()) {
                    String n = c.getString(0);
                    if (n != null) existingNames.add(n);
                }
            }
        }
        final String finalName = uniqueBackupFilename(filename, existingNames);
        String tempName = finalName + ".tmp-" + randomToken().substring(0, 8);

        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, tempName);
        values.put(MediaStore.Downloads.MIME_TYPE, BACKUP_MIME);
        values.put(MediaStore.Downloads.RELATIVE_PATH, relativePath);
        values.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri uri = resolver.insert(collection, values);
        if (uri == null) return null;
        try {
            try (OutputStream out = resolver.openOutputStream(uri, "wt")) {
                if (out == null) throw new Exception("no output stream");
                out.write(bytes);
                out.flush();
                if (out instanceof FileOutputStream) {
                    ((FileOutputStream) out).getFD().sync();
                }
            }
            values.clear();
            values.put(MediaStore.Downloads.IS_PENDING, 0);
            if (resolver.update(uri, values, null, null) != 1) {
                throw new Exception("could not publish backup");
            }
        } catch (Exception e) {
            try { resolver.delete(uri, null, null); } catch (Exception ignored) {}
            throw e;
        }

        JSONObject detail = verifyWrittenBackupDetail(uri, bytes, wrapper);
        if (detail == null) {
            try { resolver.delete(uri, null, null); } catch (Exception ignored) {}
            return null;
        }
        String actual = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            values.clear();
            values.put(MediaStore.Downloads.DISPLAY_NAME, finalName);
            values.put(MediaStore.Downloads.MIME_TYPE, BACKUP_MIME);
            try { resolver.update(uri, values, null, null); }
            catch (Exception ignored) {}
            actual = displayName(uri);
            if (acceptableBackupName(filename, actual)) break;
        }
        if (!acceptableBackupName(filename, actual)) {
            try { resolver.delete(uri, null, null); } catch (Exception ignored) {}
            return null;
        }
        detail.put("filename", actual);
        return new BackupWriteResult(actual, "downloads", detail);
    }

    /** Manual backup to the chosen SAF folder. Temp document first,
        readback-verify, rename to the collision-free final name;
        providers that cannot rename get one direct final-name copy
        attempt. Actual display name must be acceptable. */
    private BackupWriteResult writeBytesSaf(
            byte[] bytes, String filename, JSONObject wrapper)
            throws Exception {
        Uri tree = validSafTreeUri();
        if (tree == null) return null;
        ContentResolver resolver = getContentResolver();
        String treeDocId = DocumentsContract.getTreeDocumentId(tree);
        Uri parentUri = DocumentsContract.buildDocumentUriUsingTree(
                tree, treeDocId);
        Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(
                tree, treeDocId);
        filename = ensureBackupFilename(filename);
        Set<String> existingNames = new HashSet<>();
        try (Cursor c = resolver.query(childrenUri,
                new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME},
                null, null, null)) {
            if (c != null) {
                while (c.moveToNext()) {
                    String n = c.getString(0);
                    if (n != null) existingNames.add(n);
                }
            }
        }
        final String finalName = uniqueBackupFilename(filename, existingNames);
        String tempName = finalName + ".tmp-" + randomToken().substring(0, 8);

        Uri doc = DocumentsContract.createDocument(
                resolver, parentUri, BACKUP_MIME, tempName);
        if (doc == null) return null;
        try {
            try (OutputStream out = resolver.openOutputStream(doc, "wt")) {
                if (out == null) throw new Exception("no output stream");
                out.write(bytes);
                out.flush();
                if (out instanceof FileOutputStream) {
                    ((FileOutputStream) out).getFD().sync();
                }
            }
        } catch (Exception e) {
            try { DocumentsContract.deleteDocument(resolver, doc); }
            catch (Exception ignored) {}
            throw e;
        }

        JSONObject detail = verifyWrittenBackupDetail(doc, bytes, wrapper);
        if (detail == null) {
            try { DocumentsContract.deleteDocument(resolver, doc); }
            catch (Exception ignored) {}
            return null;
        }

        Uri finalDoc = null;
        String actual = null;
        boolean renamed = false;
        try {
            finalDoc = DocumentsContract.renameDocument(
                    resolver, doc, finalName);
        } catch (Exception ignored) {}
        if (finalDoc != null) {
            actual = displayName(finalDoc);
            renamed = acceptableBackupName(filename, actual);
        }
        if (!acceptableBackupName(filename, actual)) {
            // Rename unsupported/altered: write the final name
            // directly, verify it, then remove the temp copy.
            Uri direct = null;
            try {
                direct = DocumentsContract.createDocument(
                        resolver, parentUri, BACKUP_MIME, finalName);
                if (direct != null) {
                    try (OutputStream out =
                                 resolver.openOutputStream(direct, "wt")) {
                        if (out == null) throw new Exception("no output");
                        out.write(bytes);
                        out.flush();
                        if (out instanceof FileOutputStream) {
                            ((FileOutputStream) out).getFD().sync();
                        }
                    }
                    JSONObject directDetail =
                            verifyWrittenBackupDetail(direct, bytes, wrapper);
                    String directActual = displayName(direct);
                    if (directDetail != null
                            && acceptableBackupName(filename, directActual)) {
                        detail = directDetail;
                        actual = directActual;
                        finalDoc = direct;
                    } else {
                        try {
                            DocumentsContract.deleteDocument(resolver, direct);
                        } catch (Exception ignored) {}
                    }
                }
            } catch (Exception ignored) {
                if (direct != null) {
                    try {
                        DocumentsContract.deleteDocument(resolver, direct);
                    } catch (Exception ignored2) {}
                }
            }
        }
        if (!acceptableBackupName(filename, actual)) {
            try { DocumentsContract.deleteDocument(resolver, doc); }
            catch (Exception ignored) {}
            if (finalDoc != null && !finalDoc.equals(doc)) {
                try {
                    DocumentsContract.deleteDocument(resolver, finalDoc);
                } catch (Exception ignored) {}
            }
            return null;
        }
        if (!renamed) {
            // Direct final-name copy verified above: remove temp.
            // After a successful rename the old temp Uri must never
            // be deleted — some providers keep the same document id.
            try { DocumentsContract.deleteDocument(resolver, doc); }
            catch (Exception ignored) {}
        }
        detail.put("filename", actual);
        return new BackupWriteResult(actual, "folder", detail);
    }

    /** Display filename for share cache: preserve Unicode letters,
        combining marks and ZWNJ/ZWJ exactly (Urdu names stay exact);
        strip only path separators and control characters. The result
        is a display name only — the cache file itself is opaque. */
    private String safeShareFilename(String filename) {
        String safe = filename == null ? "" : filename.trim();
        int slash = Math.max(safe.lastIndexOf('/'), safe.lastIndexOf('\\'));
        if (slash >= 0) safe = safe.substring(slash + 1);
        safe = safe.replaceAll("[\\u0000-\\u001f\\u007f]", "_").trim();
        while (safe.startsWith(".")) safe = safe.substring(1);
        if (safe.isEmpty()) safe = "attendance.xlsx";
        if (safe.length() > 180) {
            int dot = safe.lastIndexOf('.');
            String ext = dot > 0 && safe.length() - dot <= 10
                    ? safe.substring(dot) : "";
            int cut = 180 - ext.length();
            // Never split a surrogate pair at the truncation point.
            if (cut > 0 && Character.isHighSurrogate(safe.charAt(cut - 1))) {
                cut--;
            }
            safe = safe.substring(0, cut) + ext;
        }
        return safe;
    }

    /** Extension (with dot, lower-case) for the opaque cache name,
        or "" when the display name has no sane extension. */
    private static String shareExtension(String safeName) {
        if (safeName == null) return "";
        int dot = safeName.lastIndexOf('.');
        if (dot <= 0) return "";
        String ext = safeName.substring(dot);
        return ext.matches("\\.[A-Za-z0-9]{1,10}")
                ? ext.toLowerCase(Locale.US) : "";
    }

    private File writeShareCacheFile(String safeName, byte[] bytes)
            throws Exception {
        pruneShareCache(10 * 60 * 1000L);
        File dir = new File(getCacheDir(), "shared");
        if (!dir.exists() && !dir.mkdirs()) throw new Exception("no share cache");
        // Opaque cache filename (random token + extension only);
        // the display name lives only in ShareProvider's in-memory
        // registry, served to the granted chosen target.
        String cacheName = randomToken() + shareExtension(safeName);
        File file = new File(dir, cacheName);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
            out.flush();
            out.getFD().sync();
        }
        ShareProvider.registerDisplayName(cacheName, safeName);
        mainHandler.postDelayed(() -> deleteShareCacheFile(file),
                10 * 60 * 1000L);
        return file;
    }

    private Uri shareUri(File file) {
        return new Uri.Builder()
                .scheme("content")
                .authority("com.spark.crattendance.share")
                .appendPath(file.getName())
                .build();
    }

    /** Share backup only: one .cabackup file, octet-stream,
        recipient guidance as EXTRA_TEXT where the target shows it.
        F-01 chosen-target-only grants via launchChooserSync;
        cache deletion revokes. Launching/cancelling the chooser
        confirms no save and never moves Last backup. */
    private boolean shareBackupAsyncInternal(final String backupText,
                                             final String backupFilename,
                                             final String shareText) {
        if (!shareBackupBusy.compareAndSet(false, true)) {
            notifyShareBackupResult(false, "error:busy");
            return false;
        }
        try {
            shareExecutor.execute(() -> {
                File file = null;
                try {
                    if (backupText == null
                            || backupText.trim().length() < 2) {
                        notifyShareBackupResult(false, "error:backup-empty");
                        return;
                    }
                    byte[] bytes = backupText.getBytes(
                            StandardCharsets.UTF_8);
                    if (bytes.length > 50L * 1024 * 1024) {
                        notifyShareBackupResult(false, "error:backup-large");
                        return;
                    }
                    if (parseBackupWrapper(bytes) == null) {
                        notifyShareBackupResult(false, "error:backup-format");
                        return;
                    }
                    String safeName = ensureBackupFilename(backupFilename);
                    file = writeShareCacheFile(safeName, bytes);
                    Uri uri = shareUri(file);
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType(BACKUP_MIME);
                    send.putExtra(Intent.EXTRA_STREAM, uri);
                    if (shareText != null && !shareText.isEmpty()) {
                        send.putExtra(Intent.EXTRA_TEXT, shareText);
                    }
                    // No subject/filename label in share metadata.
                    send.setClipData(ClipData.newUri(
                            getContentResolver(), "Class Attendance backup", uri));
                    send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    ArrayList<Uri> one = new ArrayList<>();
                    one.add(uri);
                    boolean ok = launchChooserSync(send,
                            "Share backup", one);
                    if (!ok) deleteShareCacheFile(file);
                    notifyShareBackupResult(ok,
                            ok ? "shared" : "error:launch");
                } catch (Exception e) {
                    deleteShareCacheFile(file);
                    Log.w("ClassAttendance", "shareBackup failed: "
                            + e.getClass().getSimpleName());
                    notifyShareBackupResult(false, "error:prepare");
                } finally {
                    shareBackupBusy.set(false);
                }
            });
            return true;
        } catch (Exception e) {
            shareBackupBusy.set(false);
            notifyShareBackupResult(false, "error:queue");
            return false;
        }
    }

    /** Launch chooser on UI thread and report launch success to the
        JS bridge thread, so web partial-failure reporting is honest.
        True means handed to Android share sheet, not delivered.
        F-01: on API 22+ the chooser carries an explicit-component
        callback so onShareChosen can grant read access ONLY to
        the package the user picks (covers OEM ClipData drops).
        API 21 relies on FLAG_GRANT_READ_URI_PERMISSION + ClipData,
        which Android scopes to the chosen target. Sharing never
        confirms a backup save and never moves Last backup. */
    private boolean launchChooserSync(Intent send, String title,
                                      ArrayList<Uri> uris) {
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        Intent chooser = null;
        String token = null;
        if (Build.VERSION.SDK_INT >= 22 && uris != null && !uris.isEmpty()) {
            try {
                token = randomToken();
                pendingShares.put(token,
                        new PendingShare(new ArrayList<>(uris)));
                long cutoff = System.currentTimeMillis() - 30 * 60 * 1000L;
                // Iterator remove, not Collection.removeIf (API 24+).
                Iterator<Map.Entry<String, PendingShare>> it =
                        pendingShares.entrySet().iterator();
                while (it.hasNext()) {
                    if (it.next().getValue().createdAt < cutoff) it.remove();
                }
                Intent callback = new Intent(this,
                        ShareChosenReceiver.class);
                callback.setAction(ACTION_SHARE_CHOSEN);
                callback.putExtra(ShareChosenReceiver.EXTRA_TOKEN, token);
                int piFlags = PendingIntent.FLAG_UPDATE_CURRENT
                        | (Build.VERSION.SDK_INT >= 31
                                ? PendingIntent.FLAG_MUTABLE : 0);
                PendingIntent pi = PendingIntent.getBroadcast(this,
                        shareRequestSeq.incrementAndGet(), callback, piFlags);
                chooser = Intent.createChooser(send, title,
                        pi.getIntentSender());
            } catch (Exception e) {
                if (token != null) pendingShares.remove(token);
                token = null;
                chooser = null;
            }
        }
        if (chooser == null) chooser = Intent.createChooser(send, title);
        final Intent launch = chooser;
        launch.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        final String pendingToken = token;
        if (Looper.myLooper() == Looper.getMainLooper()) {
            try { startActivity(launch); return true; }
            catch (Exception e) {
                if (pendingToken != null) pendingShares.remove(pendingToken);
                return false;
            }
        }
        final CountDownLatch latch = new CountDownLatch(1);
        final boolean[] ok = {false};
        runOnUiThread(() -> {
            try { startActivity(launch); ok[0] = true; }
            catch (Exception ignored) { ok[0] = false; }
            latch.countDown();
        });
        try {
            boolean launched = latch.await(5, TimeUnit.SECONDS) && ok[0];
            if (!launched && pendingToken != null) {
                pendingShares.remove(pendingToken);
            }
            return launched;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            if (pendingToken != null) pendingShares.remove(pendingToken);
            return false;
        }
    }

    /** JavaScript bridge exposed to the bundled page as window.AndroidBridge. */
    public class Bridge {

        /** True when recreated with saved state (process restore),
            false on a fresh cold start. The web boot script reads
            this synchronously before first paint to decide splash
            vs silent state restore (anti-flicker). */
        @JavascriptInterface
        public boolean isRestoreLaunch() {
            return restoreLaunch;
        }

        /** Write state to the internal mirror file and return the
            ACTUAL write result (atomic write + exact readback), or
            true when a newer payload is already durable. Called on
            every save (web-debounced) and independently when the web
            localStorage write fails, so the mirror is never stale
            when it matters. Accepts large JSON. */
        @JavascriptInterface
        public boolean mirrorState(String json) {
            if (json == null || json.length() < 2) return false;
            suppressPauseCapture = false; // fresh save after a wipe
            return queueMirror(json, false);
        }

        /** Immediate mirror flush for pause/hide: writes the latest
            verified/failed-save payload now and returns the actual
            result; a superseded stale payload never overwrites a
            newer durable mirror (sequence/hash guard). */
        @JavascriptInterface
        public boolean mirrorStateImmediate(String json) {
            if (json == null || json.length() < 2) return false;
            suppressPauseCapture = false; // fresh save after a wipe
            return queueMirror(json, true);
        }

        /** Danger zone: wipe all app-private data. External backup
            files are untouched. No undo. */
        @JavascriptInterface
        public boolean clearAllData() {
            return clearAllDataNative();
        }

        /** Utilities: share the installed APK, optionally with the
            web-generated .cabackup backup as a second file. Async: the
            web layer generates the backup first (never fetch JS
            from inside a synchronous bridge call — that deadlocked
            v2.8.7), this returns immediately, and the outcome
            arrives via window.__shareAppResult(ok, code). */
        @JavascriptInterface
        public boolean shareAppAsync(boolean includeBackup,
                                     String backupJson,
                                     String backupFilename) {
            return shareAppAsyncInternal(includeBackup,
                    includeBackup ? backupJson : null, backupFilename);
        }

        /** Share app (+ .cabackup) with recipient guidance text
            (EXTRA_TEXT) for targets that show it. Same async,
            chosen-target-only grant path as shareAppAsync. */
        @JavascriptInterface
        public boolean shareAppWithTextAsync(boolean includeBackup,
                                             String backupText,
                                             String backupFilename,
                                             String shareText) {
            return shareAppAsyncInternal(includeBackup,
                    includeBackup ? backupText : null, backupFilename,
                    includeBackup ? shareText : null);
        }

        /** Save backup directly: chosen SAF folder ("folder") or
            Downloads ("downloads"), .cabackup only, same-day
            collisions suffixed -2/-3, never a share popup.
            Returns true when accepted; the verified outcome
            arrives via __backupConfirmed(actualFilename, success,
            destination, detailJson). Last backup moves web-side
            only on a verified matching callback. */
        @JavascriptInterface
        public boolean saveBackupToFolderAsync(String filename,
                                               String backupText,
                                               String mime,
                                               String destination) {
            if (!"folder".equals(destination)
                    && !"downloads".equals(destination)) return false;
            if (mime != null && !mime.isEmpty()
                    && !BACKUP_MIME.equals(mime)) return false;
            if (backupText == null || backupText.length() < 2) return false;
            final byte[] bytes = backupText.getBytes(StandardCharsets.UTF_8);
            if (bytes.length > 50L * 1024 * 1024) return false;
            if (parseBackupWrapper(bytes) == null) return false;
            final String safeName = ensureBackupFilename(filename);
            final String dest = destination;
            try {
                shareExecutor.execute(() -> {
                    BackupWriteResult result = null;
                    try {
                        result = writeBackupToDestination(
                                bytes, safeName, dest);
                    } catch (Exception ignored) {}
                    if (result != null) {
                        notifyBackupConfirmedDetail(result.filename,
                                true, dest, result.detail);
                    } else {
                        notifyBackupSaveFailed(safeName, dest,
                                "folder".equals(dest)
                                        && validSafTreeUri() == null
                                        ? "no-folder"
                                        : "downloads".equals(dest)
                                                && Build.VERSION.SDK_INT < 29
                                                ? "downloads-unavailable"
                                                : "write-failed");
                    }
                });
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        /** Share backup only (Utilities + Backup page canonical
            action). Async; outcome via __shareBackupResult(ok,
            code). Sharing/cancelling confirms nothing. */
        @JavascriptInterface
        public boolean shareBackupAsync(String backupText,
                                        String backupFilename,
                                        String shareText) {
            return shareBackupAsyncInternal(
                    backupText, backupFilename, shareText);
        }

        /** Older entry kept deadlock-free: returns at once; the
            backup is fetched via evaluateJavascript AFTER this
            bridge call has returned, then shared async. */
        @JavascriptInterface
        public boolean shareApp(boolean includeBackup) {
            if (!includeBackup) {
                return shareAppAsyncInternal(false, null, null);
            }
            runOnUiThread(() -> {
                if (webView == null) {
                    notifyShareAppResult(false, "error:no-webview");
                    return;
                }
                webView.evaluateJavascript(
                        "(function(){try{return window.__getBackupJson"
                        + "?window.__getBackupJson():'';}catch(e){return '';}})()",
                        value -> {
                            String json = unquoteJsString(value);
                            if (json == null || json.trim().length() < 2) {
                                notifyShareAppResult(false,
                                        "error:backup-empty");
                                return;
                            }
                            String date = new SimpleDateFormat(
                                    "yyyy-MM-dd", Locale.US)
                                    .format(new Date());
                            shareAppAsyncInternal(true, json,
                                    "Class-Attendance-Backup-"
                                    + date + BACKUP_EXT);
                        });
            });
            return true;
        }

        @JavascriptInterface
        public boolean shareApp(boolean includeBackup, String backupJson,
                                String backupFilename) {
            return shareAppAsyncInternal(includeBackup,
                    includeBackup ? backupJson : null, backupFilename);
        }

        /** Return the mirrored state (empty string if none). */
        @JavascriptInterface
        public String getMirror() {
            // A pending debounced write is newer than the file.
            String pending = pendingMirrorJson;
            if (pending != null && pending.length() >= 2) return pending;
            return readFileString(new File(getFilesDir(), MIRROR_FILE));
        }

        @JavascriptInterface
        public boolean saveSnapshot(String dateKey, String json) {
            return saveSnapshotFile(dateKey, json, false);
        }

        @JavascriptInterface
        public boolean saveSealedSnapshot(String semester, String json) {
            return saveSnapshotFile(semester, json, true);
        }

        @JavascriptInterface
        public String listSnapshots() {
            return listSnapshotsJson();
        }

        @JavascriptInterface
        public String getSnapshot(String dateKey) {
            return getSnapshotJson(dateKey);
        }

        /** Delete one sealed semester-final (delete-semester flow,
            only when the user explicitly ticked that option). */
        @JavascriptInterface
        public boolean deleteSealedSnapshot(String semester) {
            return deleteSealedSnapshotBySemester(semester);
        }

        /** Same, addressed by its listSnapshots key
            ("semester-<id>-final"); other keys are refused. */
        @JavascriptInterface
        public boolean deleteSnapshot(String key) {
            return deleteSnapshotByKey(key);
        }

        /** Opt-in chosen backup folder (all Android versions). The
            user may pick a Google Drive folder; the Drive app syncs
            it — no OAuth, no backend, nothing uploaded by this app.
            Explicit taps open the SAF picker directly. The legacy
            name stays as the web layer's APK feature-detect and now
            also goes straight to the picker (no dialog). */
        @JavascriptInterface
        public void chooseBackupFolder() {
            runOnUiThread(() -> launchBackupFolderPicker());
        }

        @JavascriptInterface
        public void chooseBackupFolderDirect() {
            runOnUiThread(() -> launchBackupFolderPicker());
        }

        /** Answer from a web native-prompt sheet. For
            auto-backup-folder the web layer itself launches the
            picker on "ok" (chooseBackupFolderDirect), so native
            only drops the pending automatic backup on "not-now";
            launching here too would double-open the picker. Other
            kinds are informational or handled web-side. */
        @JavascriptInterface
        public void nativePromptResult(String kind, String choice) {
            if ("auto-backup-folder".equals(kind)
                    && !"ok".equals(choice)) {
                synchronized (backupFolderLock) {
                    pendingAutoBackupJson = null;
                }
            }
        }

        /** Open Android's install-permission settings for this app. */
        @JavascriptInterface
        public void openUnknownAppsSettings() {
            if (updateManager != null) {
                updateManager.openInstallPermissionSettings();
            }
        }

        /** Open the chosen backup folder in the phone file
            manager directly (item 107, Spark's choice over the
            in-app sheet). Plain failure returns false. Back
            behaviour inside the file manager belongs to that
            app; no flag here can change another app's stack. */
        @JavascriptInterface
        public boolean openBackupFolder() {
            // Defect 87: ACTION_VIEW on the raw tree URI opens the
            // PARENT (Downloads root) on Spark's file manager and
            // "succeeds", so the old fallback never ran. The
            // document URI for the tree root opens the chosen
            // folder itself; tree URI is only the fallback.
            Uri tree = validSafTreeUri();
            if (tree == null) return false;
            try {
                String docId = DocumentsContract.getTreeDocumentId(tree);
                Uri doc = DocumentsContract.buildDocumentUriUsingTree(
                        tree, docId);
                Intent view = new Intent(Intent.ACTION_VIEW);
                view.setDataAndType(doc,
                        "vnd.android.document/directory");
                view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                        | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                        | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
                view.setClipData(ClipData.newUri(
                        getContentResolver(), "Backup folder", doc));
                startActivity(view);
                return true;
            } catch (Exception e) {
                try {
                    Intent view = new Intent(Intent.ACTION_VIEW);
                    view.setDataAndType(tree,
                            "vnd.android.document/directory");
                    view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                            | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                            | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
                    startActivity(view);
                    return true;
                } catch (Exception e2) {
                    logAppEvent("folder", "failed", "open-failed");
                    return false;
                }
            }
        }

        @JavascriptInterface
        public String backupFolderName() {
            return backupFolderDisplayName();
        }
        @JavascriptInterface
        public boolean hasBackupFolder() {
            return validSafTreeUri() != null;
        }

        /** Downloads direct-save exists only on Android 10+
            (API 29+, MediaStore.Downloads). Web copy must not
            offer Save to Downloads below that. */
        /** Daily auto-backup status for More \u2192 Backup: cadence,
            folder on/off, last verified success, last status.
            No folder path, filename or record data. */
        @JavascriptInterface
        public String autoBackupStatus() {
            try {
                JSONObject o = new JSONObject();
                o.put("enabled", validSafTreeUri() != null);
                o.put("cadence", "daily");
                o.put("perDay", 1);
                o.put("keepLatest", AUTO_BACKUPS_KEPT);
                o.put("lastSuccessAt",
                        prefs.getLong(PREF_LAST_AUTO_BACKUP, 0));
                o.put("lastAttemptAt",
                        prefs.getLong(PREF_LAST_AUTO_ATTEMPT, 0));
                o.put("status",
                        prefs.getString(PREF_LAST_AUTO_STATUS, ""));
                o.put("statusAt",
                        prefs.getLong(PREF_LAST_AUTO_STATUS_AT, 0));
                o.put("reason",
                        prefs.getString(PREF_LAST_AUTO_REASON, ""));
                return o.toString();
            } catch (Exception e) {
                return null;
            }
        }

        @JavascriptInterface
        public String getAppLogs() {
            synchronized (appLogLock) {
                return prefs.getString(PREF_APP_LOG, "[]");
            }
        }
        @JavascriptInterface
        public void clearAppLogs() {
            synchronized (appLogLock) {
                prefs.edit().remove(PREF_APP_LOG).apply();
            }
        }
        @JavascriptInterface
        public void logAppEvent(String action, String result,
                                String reason) {
            MainActivity.this.logAppEvent(action, result, reason);
        }

        @JavascriptInterface
        public boolean canSaveToDownloads() {
            return Build.VERSION.SDK_INT >= 29;
        }

        @JavascriptInterface
        public void clearBackupFolder() {
            // Cancels any pending automatic backup, queued auto
            // write and stale picker result, then releases grant.
            synchronized (backupFolderLock) {
                backupFolderGeneration++;
                pendingAutoBackupJson = null;
                folderPickerGeneration = 0;
            }
            String treeStr = prefs.getString(PREF_SAF_TREE_URI, null);
            prefs.edit().remove(PREF_SAF_TREE_URI).apply();
            if (treeStr != null) {
                try {
                    getContentResolver().releasePersistableUriPermission(
                            Uri.parse(treeStr),
                            Intent.FLAG_GRANT_READ_URI_PERMISSION
                                    | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                } catch (Exception ignored) {}
            }
            logAppEvent("folder", "info", "cleared");
            pushBackupFolderState();
            if (updateManager != null) {
                pushUpdateState(updateManager.stateJson());
            }
        }


        /* ---------- Native updater ----------
           The page can only ask for fixed actions. It cannot supply
           a URL, version or file: every value comes from native
           validation of the public GitHub stable release. */
        @JavascriptInterface
        public String getUpdateState() {
            return updateManager == null ? null : updateManager.stateJson();
        }

        @JavascriptInterface
        public void checkForUpdate() {
            if (updateManager != null) updateManager.checkAsync(true);
        }

        @JavascriptInterface
        public void downloadUpdate() {
            if (updateManager != null) updateManager.downloadAsync(true);
        }

        @JavascriptInterface
        public void cancelUpdateDownload() {
            if (updateManager != null) updateManager.cancelDownload();
        }

        @JavascriptInterface
        public void laterUpdate() {
            if (updateManager != null) updateManager.later();
        }

        @JavascriptInterface
        public void setNormalUpdateAlerts(boolean enabled) {
            if (updateManager != null) {
                updateManager.setNormalAlerts(enabled);
            }
        }

        @JavascriptInterface
        public void setMobileUpdateDownloads(boolean enabled) {
            if (updateManager != null) {
                updateManager.setAllowMobile(enabled);
            }
        }

        @JavascriptInterface
        public void completeFirstStart(boolean normalAlerts,
                                       boolean allowMobile,
                                       boolean requestNotifications) {
            if (updateManager == null) return;
            updateManager.completeFirstStart(normalAlerts, allowMobile);
            if (requestNotifications) requestUpdateNotifications();
        }

        @JavascriptInterface
        public void requestUpdateNotifications() {
            if (updateManager == null) return;
            if (Build.VERSION.SDK_INT >= 33) {
                runOnUiThread(() -> {
                    try {
                        requestPermissions(
                                new String[]{
                                        "android.permission.POST_NOTIFICATIONS"},
                                NOTIFICATION_PERMISSION_REQUEST);
                    } catch (Exception ignored) {
                        updateManager.markNotificationAsked();
                    }
                });
            } else {
                updateManager.markNotificationAsked();
            }
        }

        @JavascriptInterface
        public void markWhatsNewSeen() {
            if (updateManager != null) updateManager.markWhatsNewSeen();
        }

        /** Install gate: a fresh .cabackup supplied by the page is
            fully validated natively (checksums, counts, no
            PIN/recovery material, data-consistency token against
            the current mirror), written to the chosen folder — or,
            if that folder is missing/broken, to Downloads on
            Android 10+ instead of trapping the install — and read
            back verified BEFORE Android's installer is opened.
            Single-flight; every install writes a fresh backup —
            an earlier verified snapshot is never reused. */
        @JavascriptInterface
        public String installUpdate(String backupText, String filename) {
            if (updateManager == null) return "error";
            JSONObject available = updateManager.available();
            if (available == null) return "no-update";
            if (backupText == null || backupText.length() < 2
                    || backupText.length() > 25 * 1024 * 1024) {
                updateManager.markBackupRequired("bad-backup");
                return "bad-backup";
            }
            final byte[] bytes =
                    backupText.getBytes(StandardCharsets.UTF_8);
            JSONObject wrapper = parseBackupWrapper(bytes);
            final String token = validateInstallBackup(wrapper);
            if (token == null) {
                updateManager.markBackupRequired("bad-backup");
                return "bad-backup";
            }
            final long versionCode = available.optLong("versionCode", 0);
            final String checksum = wrapper.optString("checksum", "");
            int gate = UpdatePolicy.backupGateDecision(
                    installBackupBusy.get(),
                    updateManager.backupGateSatisfied(token),
                    validSafTreeUri() != null,
                    Build.VERSION.SDK_INT >= 29);
            if (gate == UpdatePolicy.BACKUP_BUSY) return "busy";
            /* No skip-write reuse: the gate always writes a fresh
               backup below and read-back-verifies it. */
            if (gate == UpdatePolicy.BACKUP_BLOCKED) {
                updateManager.markBackupRequired("no-folder");
                return "no-folder";
            }
            if (!installBackupBusy.compareAndSet(false, true)) {
                return "busy";
            }
            final String safeName = ensureBackupFilename(filename);
            final boolean folderFirst =
                    gate == UpdatePolicy.BACKUP_WRITE_FOLDER;
            try {
                shareExecutor.execute(() -> {
                    try {
                        BackupWriteResult result = null;
                        if (folderFirst) {
                            try {
                                result = writeBackupToDestination(
                                        bytes, safeName, "folder");
                            } catch (Exception ignored) {}
                        }
                        if (result == null
                                && Build.VERSION.SDK_INT >= 29) {
                            // Folder trap fallback: the allowed
                            // Downloads export path, still readback
                            // verified, instead of blocking install.
                            try {
                                result = writeBackupToDestination(
                                        bytes, safeName, "downloads");
                            } catch (Exception ignored) {}
                        }
                        if (result == null) {
                            updateManager.markBackupRequired(
                                    folderFirst ? "write-failed"
                                            : "no-folder");
                            notifyBackupSaveFailed(safeName,
                                    folderFirst ? "folder" : "downloads",
                                    folderFirst ? "write-failed"
                                            : "no-folder");
                            return;
                        }
                        notifyBackupConfirmedDetail(result.filename, true,
                                result.where, result.detail);
                        updateManager.markBackupVerified(
                                versionCode, token, checksum);
                        runOnUiThread(
                                () -> updateManager.installReady(token));
                    } finally {
                        installBackupBusy.set(false);
                    }
                });
                return "backup-started";
            } catch (Exception e) {
                installBackupBusy.set(false);
                updateManager.markBackupRequired("write-failed");
                return "write-failed";
            }
        }

        /** Marking haptics via View.performHapticFeedback — needs NO
            VIBRATE permission; updater permissions are unrelated.
            Samsung fix: the old mapping collapsed tick/present/
            primary/toggle into CLOCK_TICK, a clock-wheel tick some
            One UI builds render imperceptibly or as a no-op, and the
            boolean result was ignored. Now each kind maps to a
            perceptible constant, the view setting is explicitly on,
            FLAG_IGNORE_VIEW_SETTING prevents a view/theme default
            silently swallowing the call, and a false result retries
            on the decor view then a stronger fallback constant.
            The user's global touch-haptics setting is respected:
            FLAG_IGNORE_GLOBAL_SETTING is never passed, and an
            explicit global off returns true so the web
            navigator.vibrate fallback cannot bypass it. The web
            Preferences toggle gates whether this is called at all.
            Returns true when queued natively or deliberately
            suppressed by the global setting; false only on failure. */
        @JavascriptInterface
        public boolean haptic(String kind) {
            final int sdk = Build.VERSION.SDK_INT;
            final String safeKind = kind == null ? "present" : kind;
            final int first;
            final int second;   // 0 = single buzz
            final long gapMs;
            final int contextClick = sdk >= 23
                    ? HapticFeedbackConstants.CONTEXT_CLICK
                    : HapticFeedbackConstants.VIRTUAL_KEY;
            if ("absent".equals(safeKind)) {
                first = HapticFeedbackConstants.LONG_PRESS;
                second = 0; gapMs = 0;
            } else if ("done".equals(safeKind) || "finish".equals(safeKind)) {
                if (sdk >= 30) { first = HapticFeedbackConstants.CONFIRM; second = 0; gapMs = 0; }
                else { first = HapticFeedbackConstants.VIRTUAL_KEY;
                       second = HapticFeedbackConstants.VIRTUAL_KEY; gapMs = 95; }
            } else if ("error".equals(safeKind)) {
                if (sdk >= 30) { first = HapticFeedbackConstants.REJECT; second = 0; gapMs = 0; }
                else { first = HapticFeedbackConstants.LONG_PRESS;
                       second = HapticFeedbackConstants.LONG_PRESS; gapMs = 110; }
            } else if ("tick".equals(safeKind)) {
                first = HapticFeedbackConstants.VIRTUAL_KEY;
                second = 0; gapMs = 0;
            } else if ("primary".equals(safeKind)) {
                first = contextClick;
                second = 0; gapMs = 0;
            } else if ("toggle".equals(safeKind)) {
                first = HapticFeedbackConstants.VIRTUAL_KEY;
                second = 0; gapMs = 0;
            } else { // "present" and anything unknown: light but felt
                first = HapticFeedbackConstants.KEYBOARD_TAP;
                second = 0; gapMs = 0;
            }
            if (webView == null) {
                lastHapticStatus = safeKind + " no-webview";
                return false;
            }
            if (!globalHapticsEnabled()) {
                lastHapticStatus = safeKind + " suppressed-global-off sdk=" + sdk;
                return true; // respect user setting; no web fallback
            }
            try {
                runOnUiThread(() -> {
                    performHaptic(safeKind, first);
                    if (second != 0) {
                        mainHandler.postDelayed(
                                () -> performHaptic(safeKind + "-2", second),
                                gapMs);
                    }
                });
                return true;
            } catch (Exception e) {
                lastHapticStatus = safeKind + " queue-failed "
                        + e.getClass().getSimpleName();
                return false;
            }
        }

        private int globalHapticIntensity() {
            try {
                // Hidden-but-stable AOSP key; Samsung's Touch
                // interactions / intensity controls can leave calls
                // "successful" yet dropped at intensity 0.
                return Settings.System.getInt(getContentResolver(),
                        "haptic_feedback_intensity", 1);
            } catch (Exception e) {
                return 1;
            }
        }

        private boolean globalHapticsEnabled() {
            try {
                return Settings.System.getInt(getContentResolver(),
                        Settings.System.HAPTIC_FEEDBACK_ENABLED, 1) != 0
                        && globalHapticIntensity() != 0;
            } catch (Exception e) {
                return true; // unknown: let the platform decide
            }
        }

        /** UI thread only. Tries WebView, then decor view, then a
            stronger fallback constant; records the outcome for
            diagnostics. Never ignores the global setting. */
        private void performHaptic(String label, int constant) {
            final int flags = HapticFeedbackConstants.FLAG_IGNORE_VIEW_SETTING;
            StringBuilder note = new StringBuilder(label)
                    .append(" constant=").append(constant)
                    .append(" sdk=").append(Build.VERSION.SDK_INT)
                    .append(" global=").append(globalHapticsEnabled() ? 1 : 0)
                    .append(" intensity=").append(globalHapticIntensity());
            try {
                View decor = null;
                try { decor = getWindow().getDecorView(); }
                catch (Exception ignored) {}
                if (webView != null) {
                    webView.setHapticFeedbackEnabled(true);
                    note.append(" attached=").append(webView.isAttachedToWindow())
                            .append(" visible=")
                            .append(webView.getVisibility() == View.VISIBLE)
                            .append(" focus=").append(webView.hasWindowFocus());
                    if (webView.performHapticFeedback(constant, flags)) {
                        lastHapticStatus = note.append(" webview=true").toString();
                        return;
                    }
                    note.append(" webview=false");
                }
                if (decor != null && decor != webView) {
                    decor.setHapticFeedbackEnabled(true);
                    if (decor.performHapticFeedback(constant, flags)) {
                        lastHapticStatus = note.append(" decor=true").toString();
                        return;
                    }
                    note.append(" decor=false");
                }
                int fallback = constant == HapticFeedbackConstants.LONG_PRESS
                        ? HapticFeedbackConstants.VIRTUAL_KEY
                        : HapticFeedbackConstants.LONG_PRESS;
                View target = webView != null ? webView : decor;
                boolean ok = target != null
                        && target.performHapticFeedback(fallback, flags);
                lastHapticStatus = note.append(" fallback=")
                        .append(fallback).append(':').append(ok).toString();
            } catch (Exception e) {
                lastHapticStatus = note.append(" exception=")
                        .append(e.getClass().getSimpleName()).toString();
            }
        }

        /** Copy-diagnostics hook: platform haptic state + last
            attempt outcome. No user data. */
        @JavascriptInterface
        public String hapticStatus() {
            return "sdk=" + Build.VERSION.SDK_INT
                    + " global=" + (globalHapticsEnabled() ? 1 : 0)
                    + " intensity=" + globalHapticIntensity()
                    + " last=" + lastHapticStatus;
        }

        /**
         * Receive a generated file (Excel .xlsx or backup .cabackup)
         * as base64. A backup is NEVER share-popuped from the
         * download handler and NEVER silently written to
         * Downloads/shared storage: this legacy path direct-writes
         * to the explicitly chosen folder only, readback-verified,
         * and reports __backupConfirmed with the actual filename
         * and detail; with no folder it writes nothing and fails
         * honestly (Save backup offers the explicit destination
         * choice). Sharing a backup is the explicit Share backup
         * action only. Excel keeps the share sheet.
         * ShareProvider is exported=false; the chosen target gets a
         * temporary read grant via intent flags + ClipData, plus
         * the F-01 explicit chosen-package grant.
         */
        @JavascriptInterface
        public void saveFile(String base64, String filename, String mimeType) {
            String safeName = safeShareFilename(filename);
            final boolean isBackup = isBackupFilename(safeName);
            String lowerName = safeName.toLowerCase(Locale.US);
            if (!lowerName.endsWith(".xlsx")
                    && !lowerName.endsWith(BACKUP_EXT)) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "Could not prepare file: bad type.",
                        Toast.LENGTH_LONG).show());
                return;
            }
            if (base64 == null
                    || base64.length() > 70 * 1024 * 1024) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "Could not prepare file: bad size.",
                        Toast.LENGTH_LONG).show());
                return;
            }
            final byte[] bytes;
            try {
                bytes = Base64.decode(base64, Base64.DEFAULT);
            } catch (Exception e) {
                if (isBackup) {
                    notifyBackupSaveFailed(safeName, "folder", "bad-data");
                }
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "Could not prepare file: bad data.",
                        Toast.LENGTH_LONG).show());
                return;
            }
            if (bytes.length == 0 || bytes.length > 50L * 1024 * 1024) {
                if (isBackup) {
                    notifyBackupSaveFailed(safeName, "folder", "bad-size");
                }
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "Could not prepare file: bad size.",
                        Toast.LENGTH_LONG).show());
                return;
            }

            if (isBackup) {
                if (parseBackupWrapper(bytes) == null) {
                    notifyBackupSaveFailed(safeName, "folder",
                            "backup-format");
                    runOnUiThread(() -> Toast.makeText(MainActivity.this,
                            "Backup could not be saved: bad backup format.",
                            Toast.LENGTH_LONG).show());
                    return;
                }
                shareExecutor.execute(() -> {
                    BackupWriteResult result = null;
                    try {
                        result = writeBackupToDestination(
                                bytes, safeName, "folder");
                    } catch (Exception ignored) {}
                    if (result != null) {
                        notifyBackupConfirmedDetail(result.filename,
                                true, result.where, result.detail);
                        final String actual = result.filename;
                        final String where = result.where;
                        runOnUiThread(() -> Toast.makeText(
                                MainActivity.this,
                                "Backup saved: " + actual
                                        + " (chosen folder).",
                                Toast.LENGTH_LONG).show());
                    } else {
                        notifyBackupSaveFailed(safeName, "folder",
                                "write-failed");
                        runOnUiThread(() -> Toast.makeText(
                                MainActivity.this,
                                "Backup could not be saved. Choose a "
                                        + "backup folder, or use Share "
                                        + "backup.",
                                Toast.LENGTH_LONG).show());
                    }
                });
                return;
            }

            // Excel: cache write off the UI thread, chooser on UI.
            shareExecutor.execute(() -> {
                File file = null;
                try {
                    file = writeShareCacheFile(safeName, bytes);
                    Uri uri = shareUri(file);
                    // MIME is derived from the allowlisted extension,
                    // never trusted from the page.
                    String type =
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType(type);
                    send.putExtra(Intent.EXTRA_STREAM, uri);
                    // No subject/filename label: Excel filenames can
                    // carry roll/name/subject and must not leak into
                    // share metadata seen by unchosen apps.
                    send.setClipData(ClipData.newUri(
                            getContentResolver(), "Class Attendance file", uri));
                    send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    ArrayList<Uri> one = new ArrayList<>();
                    one.add(uri);
                    boolean ok = launchChooserSync(send,
                            "Share / save file", one);
                    if (!ok) {
                        deleteShareCacheFile(file);
                        requestNativePrompt("share-failed");
                    }
                } catch (Exception e) {
                    deleteShareCacheFile(file);
                    runOnUiThread(() -> Toast.makeText(MainActivity.this,
                            "Could not prepare file. Try again.",
                            Toast.LENGTH_LONG).show());
                }
            });
        }

        /** Single separate-file share (batch fallback). Returns false
            on decode/write/launch failure so web names failed roll. */
        @JavascriptInterface
        public boolean shareFile(String filename, String base64, String mimeType) {
            File file = null;
            try {
                String safeName = safeShareFilename(filename);
                String lowerName = safeName.toLowerCase(Locale.US);
                if (!lowerName.endsWith(".xlsx")
                        && !lowerName.endsWith(BACKUP_EXT)) return false;
                if (base64 == null
                        || base64.length() > 70 * 1024 * 1024) return false;
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                if (bytes.length == 0 || bytes.length > 50L * 1024 * 1024) return false;
                if (lowerName.endsWith(BACKUP_EXT)
                        && parseBackupWrapper(bytes) == null) return false;
                file = writeShareCacheFile(safeName, bytes);
                Uri uri = shareUri(file);
                String type = lowerName.endsWith(BACKUP_EXT)
                        ? BACKUP_MIME
                        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType(type);
                send.putExtra(Intent.EXTRA_STREAM, uri);
                send.setClipData(ClipData.newUri(
                        getContentResolver(), "Class Attendance file", uri));
                ArrayList<Uri> one = new ArrayList<>();
                one.add(uri);
                boolean ok = launchChooserSync(send,
                        "Share / save file", one);
                if (!ok) deleteShareCacheFile(file);
                return ok;
            } catch (Exception e) {
                deleteShareCacheFile(file);
                return false;
            }
        }

        /** Batch separate Excel files, no zip: JSON array of
            {filename,base64,mime}. Writes every file to token cache
            names, ACTION_SEND_MULTIPLE, ClipData containing every URI
            plus FLAG_GRANT_READ_URI_PERMISSION. Any preparation
            failure deletes partial cache and returns false; web then
            falls back to sequential shareFile and names failed rolls. */
        @JavascriptInterface
        public boolean shareFiles(String json) {
            if (json == null || json.length() > 140 * 1024 * 1024) {
                return false;
            }
            ArrayList<File> files = new ArrayList<>();
            try {
                JSONArray arr = new JSONArray(json);
                if (arr.length() == 0 || arr.length() > 200) return false;
                ArrayList<Uri> uris = new ArrayList<>();
                String commonType = null;
                long total = 0;
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject o = arr.getJSONObject(i);
                    String safeName = safeShareFilename(o.optString("filename", ""));
                    String lowerName = safeName.toLowerCase(Locale.US);
                    if (!lowerName.endsWith(".xlsx")
                            && !lowerName.endsWith(BACKUP_EXT)) {
                        throw new Exception("bad file type");
                    }
                    String type = lowerName.endsWith(BACKUP_EXT)
                            ? BACKUP_MIME
                            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
                    if (commonType == null) commonType = type;
                    else if (!commonType.equals(type)) commonType = "*/*";
                    String encoded = o.getString("base64");
                    if (encoded.length() > 70 * 1024 * 1024) {
                        throw new Exception("bad file size");
                    }
                    byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
                    if (lowerName.endsWith(BACKUP_EXT)
                            && parseBackupWrapper(bytes) == null) {
                        throw new Exception("bad backup");
                    }
                    if (bytes.length == 0 || bytes.length > 50L * 1024 * 1024) {
                        throw new Exception("bad file size");
                    }
                    total += bytes.length;
                    if (total > 100L * 1024 * 1024) throw new Exception("batch too large");
                    File file = writeShareCacheFile(safeName, bytes);
                    files.add(file);
                    uris.add(shareUri(file));
                }
                Intent send = new Intent(Intent.ACTION_SEND_MULTIPLE);
                send.setType(commonType == null ? "*/*" : commonType);
                send.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
                ClipData clip = ClipData.newUri(getContentResolver(),
                        "Class Attendance Excel files", uris.get(0));
                for (int i = 1; i < uris.size(); i++) {
                    clip.addItem(new ClipData.Item(uris.get(i)));
                }
                send.setClipData(clip);
                boolean ok = launchChooserSync(send,
                        "Share / save " + uris.size() + " Excel files",
                        uris);
                if (!ok) for (File f : files) deleteShareCacheFile(f);
                return ok;
            } catch (Exception e) {
                for (File f : files) deleteShareCacheFile(f);
                return false;
            }
        }

    }
}
