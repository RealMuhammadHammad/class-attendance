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

/** Serves only the verified update APK from private cache to
    Android's installer, under a temporary read grant. Separate from
    ShareProvider so share targets can never reach update files. */
public class UpdateProvider extends ContentProvider {
    private File updateFile(Uri uri) {
        if (getContext() == null || uri == null) return null;
        // Exact authority + single path segment only: no nested
        // paths, queries or fragments can reach a file.
        if (!"com.spark.crattendance.updates".equals(uri.getAuthority())
                || uri.getPathSegments() == null
                || uri.getPathSegments().size() != 1
                || uri.getQuery() != null
                || uri.getFragment() != null) {
            return null;
        }
        String name = uri.getLastPathSegment();
        if (name == null
                || !name.matches("update-[0-9]+\\.apk")) {
            return null;
        }
        File dir = new File(getContext().getCacheDir(), "updates");
        File file = new File(dir, name);
        try {
            String dirPath = dir.getCanonicalPath();
            String filePath = file.getCanonicalPath();
            if (!filePath.startsWith(dirPath + File.separator)) return null;
        } catch (IOException e) {
            return null;
        }
        return file;
    }

    @Override public boolean onCreate() { return true; }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode)
            throws FileNotFoundException {
        if (mode != null && !mode.equals("r")) {
            throw new FileNotFoundException("read-only");
        }
        File file = updateFile(uri);
        if (file == null || !file.isFile()) {
            throw new FileNotFoundException(String.valueOf(uri));
        }
        return ParcelFileDescriptor.open(
                file, ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public String getType(Uri uri) {
        return "application/vnd.android.package-archive";
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection,
                        String[] selectionArgs, String sortOrder) {
        File file = updateFile(uri);
        String[] columns = projection == null || projection.length == 0
                ? new String[]{OpenableColumns.DISPLAY_NAME,
                        OpenableColumns.SIZE}
                : projection;
        MatrixCursor cursor = new MatrixCursor(columns);
        if (file != null && file.isFile()) {
            Object[] row = new Object[columns.length];
            for (int i = 0; i < columns.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(columns[i])) {
                    row[i] = "Class-Attendance-update.apk";
                } else if (OpenableColumns.SIZE.equals(columns[i])) {
                    row[i] = file.length();
                }
            }
            cursor.addRow(row);
        }
        return cursor;
    }

    @Override public Uri insert(Uri uri, ContentValues values) {
        throw new UnsupportedOperationException();
    }
    @Override public int delete(Uri uri, String selection,
                                String[] selectionArgs) {
        throw new UnsupportedOperationException();
    }
    @Override public int update(Uri uri, ContentValues values,
                                String selection, String[] selectionArgs) {
        throw new UnsupportedOperationException();
    }
}
