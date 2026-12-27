// Functional mock of the share app+backup chooser-failure fallback
// decision table. Run against the compiled app classes:
//   javac -cp <android.jar> -d /tmp/native-check ShareFallbackCheck.java
//   java -cp /tmp/native-check:<build/classes>:<android.jar> ShareFallbackCheck
// Simulates chooser failure outcomes: no chosen folder (backup
// unsaved, nothing written), chosen folder (verified folder save),
// APK-alone failure, and backup-alone fallback.
import java.lang.reflect.Method;

public class ShareFallbackCheck {
    private static int pass = 0, fail = 0;

    private static void check(String name, Object actual, Object expected) {
        if (expected.equals(actual)) {
            pass++;
            System.out.println("PASS " + name);
        } else {
            fail++;
            System.out.println("FAIL " + name + " expected=" + expected
                    + " actual=" + actual);
        }
    }

    public static void main(String[] args) throws Exception {
        Class<?> activity = Class.forName(
                "com.spark.crattendance.MainActivity");
        Method code = activity.getDeclaredMethod("shareFallbackCode",
                boolean.class, boolean.class, boolean.class);
        code.setAccessible(true);
        // Chooser failed, no folder: APK alone, backup unsaved.
        check("no-folder apk shared -> backup unsaved",
                code.invoke(null, true, false, false),
                "fallback-apk-backup-unsaved");
        // Chooser failed, chosen folder: APK alone, backup in folder.
        check("chosen-folder apk shared -> backup saved folder",
                code.invoke(null, true, true, false),
                "fallback-apk-backup-saved-folder");
        // APK alone failed, backup saved in chosen folder.
        check("chosen-folder apk failed -> saved, app failed",
                code.invoke(null, false, true, false),
                "fallback-backup-saved-folder-app-failed");
        // No folder, APK failed, backup alone shared.
        check("no-folder backup alone shared",
                code.invoke(null, false, false, true),
                "fallback-backup");
        // Everything failed, backup unsaved: honest error.
        check("all failed -> launch-backup-unsaved",
                code.invoke(null, false, false, false),
                "error:launch-backup-unsaved");
        System.out.println("=== NATIVE FALLBACK " + pass
                + " passed, " + fail + " failed ===");
        if (fail > 0) System.exit(1);
    }
}
