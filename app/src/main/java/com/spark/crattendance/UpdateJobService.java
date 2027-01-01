package com.spark.crattendance;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** Daily background update check. Android may run this while the app
    is closed; it only talks to GitHub release metadata and, on Wi-Fi,
    downloads the verified update file. With normal alerts off the
    check is crucial-only. */
public class UpdateJobService extends JobService {
    private volatile boolean stopped;

    @Override
    public boolean onStartJob(JobParameters params) {
        stopped = false;
        new Thread(() -> {
            boolean ok = UpdateManager.get(this).runBackgroundCheck();
            if (!stopped) jobFinished(params, !ok);
        }, "class-attendance-update-check").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        stopped = true;
        // B2: rescheduling the job must not interrupt a download
        // already running in the manager. The download keeps its
        // partial file and pauses/resumes on its own network checks;
        // returning true asks Android to reschedule the check.
        return true;
    }
}
