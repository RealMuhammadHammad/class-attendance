package com.spark.crattendance;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** After reboot or app replacement: reconcile stale updater state
    (B3), re-arm the daily check only if missing (B2), and schedule a
    soon check only when one is due. Nothing runs before the
    first-start choice. */
public class UpdateBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            UpdateManager.get(context).onBoot();
        }
    }
}
