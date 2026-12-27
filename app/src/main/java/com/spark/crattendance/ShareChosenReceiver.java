package com.spark.crattendance;

import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;

import java.lang.ref.WeakReference;

/**
 * Chooser-callback receiver for backup share confirmation.
 *
 * Declared in the manifest (exported=false) and always addressed by
 * explicit component: Android 14+ throws IllegalArgumentException
 * when a mutable PendingIntent wraps an implicit intent, which used
 * to block the backup share sheet entirely on those devices.
 *
 * The per-share token extra keys into MainActivity's pending-share
 * map, so concurrent shares cannot confirm each other.
 */
public class ShareChosenReceiver extends BroadcastReceiver {

    public static final String EXTRA_TOKEN =
            "com.spark.crattendance.extra.SHARE_TOKEN";

    public interface Listener {
        void onShareChosen(String token, ComponentName chosen);
    }

    private static volatile WeakReference<Listener> listenerRef;

    public static void setListener(Listener listener) {
        listenerRef = new WeakReference<>(listener);
    }

    public static void clearListener() {
        listenerRef = null;
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        WeakReference<Listener> ref = listenerRef;
        Listener listener = ref == null ? null : ref.get();
        if (listener == null || intent == null) return;
        ComponentName chosen = intent.getParcelableExtra(
                Intent.EXTRA_CHOSEN_COMPONENT);
        listener.onShareChosen(intent.getStringExtra(EXTRA_TOKEN), chosen);
    }
}
