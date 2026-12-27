package com.spark.crattendance;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Serves generated Excel/backup files from the app cache to the share
 * sheet target (WhatsApp, Drive, Files...). Read-only, single folder.
 *
 * Security: declared android:exported="false" in the manifest, so no
 * other app can query or open these URIs by guessing them. The chosen
 * share target receives temporary read access only through
 * FLAG_GRANT_READ_URI_PERMISSION on the share intent (plus the F-01
 * explicit grant to the chooser-chosen package only).
 *
 * Cache filenames are opaque (random token + extension): no roll,
 * name or subject appears in the file path or content URI, so share
 * metadata seen by unchosen apps carries no record details. The
 * clean display name (Unicode preserved, e.g. Urdu with combining
 * marks/ZWNJ) lives only in the in-memory registry below and is
 * reported as DISPLAY_NAME solely through this provider, i.e. to
 * the granted chosen target. Entries are removed when the cache
 * file is deleted/pruned.
 */
public class ShareProvider extends ContentProvider {

    /** Legacy separator between token and display filename in cache
        files written by older versions (pruned on start). */
    static final String TOKEN_SEPARATOR = "__";

    /** Opaque cache filename -> clean display name, in-memory only. */
    private static final ConcurrentHashMap<String, String> DISPLAY_NAMES =
            new ConcurrentHashMap<>();

    static void registerDisplayName(String cacheName, String displayName) {
        if (cacheName != null && displayName != null) {
            DISPLAY_NAMES.put(cacheName, displayName);
        }
    }

    static void unregisterDisplayName(String cacheName) {
        if (cacheName != null) DISPLAY_NAMES.remove(cacheName);
    }

    private File sharedFile(Uri uri) {
        if (getContext() == null) return null;
        String name = uri.getLastPathSegment();
        if (name == null || name.isEmpty()) return null;
        // Reject anything that is not a plain cache filename: no path
        // separators (raw or decoded), no "." / ".." segment, no
        // control characters. Unicode letters, combining marks
        // (\p{M}) and ZWNJ/ZWJ are allowed so Urdu filenames are
        // never rejected; internal dots are harmless in one segment.
        if (name.contains("/") || name.contains("\\")
                || name.equals(".") || name.equals("..")
                || !name.matches("[\\p{L}\\p{M}\\p{N}._\\u200c\\u200d-]+")) {
            return null;
        }
        File dir = new File(getContext().getCacheDir(), "shared");
        File f = new File(dir, name);
        try {
            // Canonical-path containment check (symlink/traversal proof).
            String dirPath = dir.getCanonicalPath();
            String filePath = f.getCanonicalPath();
            if (!filePath.startsWith(dirPath + File.separator)) return null;
        } catch (IOException e) {
            return null;
        }
        return f;
    }

    /** Clean filename shown to the granted chosen target only:
        the registered display name, else the legacy token-stripped
        name, else the opaque cache name itself. */
    private String displayName(File f) {
        String mapped = DISPLAY_NAMES.get(f.getName());
        if (mapped != null) return mapped;
        String name = f.getName();
        int i = name.indexOf(TOKEN_SEPARATOR);
        return i > 0 ? name.substring(i + TOKEN_SEPARATOR.length()) : name;
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode)
            throws FileNotFoundException {
        if (mode != null && !mode.equals("r")) {
            throw new FileNotFoundException("read-only: " + uri);
        }
        File f = sharedFile(uri);
        if (f == null || !f.isFile()) {
            throw new FileNotFoundException(String.valueOf(uri));
        }
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public String getType(Uri uri) {
        String name = uri.getLastPathSegment();
        if (name != null && name.endsWith(".xlsx")) {
            return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        }
        if (name != null && name.endsWith(".cabackup")) {
            return "application/octet-stream";
        }
        if (name != null && name.endsWith(".apk")) {
            return "application/vnd.android.package-archive";
        }
        return "application/octet-stream";
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection,
                        String[] selectionArgs, String sortOrder) {
        File f = sharedFile(uri);
        String[] columns = (projection == null || projection.length == 0)
                ? new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}
                : projection;
        MatrixCursor cursor = new MatrixCursor(columns);
        if (f != null && f.isFile()) {
            Object[] row = new Object[columns.length];
            for (int i = 0; i < columns.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(columns[i])) {
                    row[i] = displayName(f);
                } else if (OpenableColumns.SIZE.equals(columns[i])) {
                    row[i] = f.length();
                } else {
                    row[i] = null;
                }
            }
            cursor.addRow(row);
        }
        return cursor;
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        throw new UnsupportedOperationException();
    }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) {
        throw new UnsupportedOperationException();
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection,
                      String[] selectionArgs) {
        throw new UnsupportedOperationException();
    }
}
