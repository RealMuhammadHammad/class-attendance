package com.spark.crattendance;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Notification actions. Exported=false in the manifest; only this
    app's own PendingIntents can reach it. Each action carries the
    versionCode it was posted for, so a stale notification can never
    act on a newer update. */
public class UpdateActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        UpdateManager manager = UpdateManager.get(context);
        long versionCode = intent.getLongExtra(
                UpdateManager.EXTRA_VERSION_CODE, 0);
        if (UpdateManager.ACTION_LATER.equals(intent.getAction())) {
            manager.laterFromNotification(versionCode);
        } else if (UpdateManager.ACTION_DOWNLOAD
                .equals(intent.getAction())) {
            manager.downloadFromNotification(versionCode);
        } else if (UpdateManager.ACTION_DISMISSED
                .equals(intent.getAction())) {
            manager.notificationDismissed(versionCode);
        }
    }
}
