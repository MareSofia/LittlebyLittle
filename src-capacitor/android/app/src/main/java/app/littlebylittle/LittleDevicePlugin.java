package app.littlebylittle;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Process;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Reads two things from the phone, only with the "Usage access" permission that the
 * person grants by hand in Android settings. Everything stays on the device.
 *
 *  - getSleep: guesses the night's sleep from the longest stretch in which the screen
 *    was off (short screen wake-ups, such as notifications, do not break the night).
 *  - getUsage: minutes spent in the foreground by the apps the person chose.
 */
@CapacitorPlugin(name = "LittleDevice")
public class LittleDevicePlugin extends Plugin {
    // UsageEvents.Event constants written as numbers so the code also compiles on old API levels.
    private static final int ACTIVITY_RESUMED = 1;
    private static final int ACTIVITY_PAUSED = 2;
    private static final int SCREEN_INTERACTIVE = 15;
    private static final int SCREEN_NON_INTERACTIVE = 16;
    private static final long MINUTE = 60_000L;
    private static final long HOUR = 60 * MINUTE;
    private static final long DAY = 24 * HOUR;
    // A screen-on session shorter than this (for example a notification lighting the screen) does not wake you up.
    private static final long SHORT_WAKE = 10 * MINUTE;
    private static final long MIN_SLEEP = 3 * HOUR;

    private boolean granted() {
        Context c = getContext();
        AppOpsManager ops = (AppOpsManager) c.getSystemService(Context.APP_OPS_SERVICE);
        if (ops == null) return false;
        int mode = ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName());
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    @PluginMethod
    public void hasUsageAccess(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", granted());
        call.resolve(r);
    }

    @PluginMethod
    public void requestUsageAccess(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void listApps(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        Intent main = new Intent(Intent.ACTION_MAIN);
        main.addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> found = pm.queryIntentActivities(main, 0);
        Map<String, String> byPackage = new HashMap<>();
        for (ResolveInfo ri : found) {
            String pkg = ri.activityInfo.packageName;
            if (pkg.equals(getContext().getPackageName())) continue;
            byPackage.put(pkg, String.valueOf(ri.loadLabel(pm)));
        }
        List<String> pkgs = new ArrayList<>(byPackage.keySet());
        Collections.sort(pkgs, (a, b) -> byPackage.get(a).compareToIgnoreCase(byPackage.get(b)));
        JSArray apps = new JSArray();
        for (String pkg : pkgs) {
            JSObject o = new JSObject();
            o.put("package", pkg);
            o.put("label", byPackage.get(pkg));
            apps.put(o);
        }
        JSObject r = new JSObject();
        r.put("apps", apps);
        call.resolve(r);
    }

    private static long startOfDay(long t) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(t);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    private static String dateKey(long t) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(t);
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    private static String clock(long t) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(t);
        return String.format(Locale.US, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE));
    }

    private static int hourOf(long t) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(t);
        return c.get(Calendar.HOUR_OF_DAY);
    }

    @PluginMethod
    public void getUsage(PluginCall call) {
        if (!granted()) { call.reject("NO_ACCESS"); return; }
        int days = Math.max(1, Math.min(30, call.getInt("days", 7)));
        JSArray wanted = call.getArray("packages");
        Set<String> packages = new HashSet<>();
        try {
            for (int i = 0; wanted != null && i < wanted.length(); i++) packages.add(wanted.getString(i));
        } catch (Exception e) { call.reject("BAD_PACKAGES"); return; }
        UsageStatsManager usm = (UsageStatsManager) getContext().getSystemService(Context.USAGE_STATS_SERVICE);
        long now = System.currentTimeMillis();
        JSArray items = new JSArray();
        for (int d = 0; d < days; d++) {
            long from = startOfDay(now - d * DAY), to = Math.min(now, from + DAY);
            Map<String, Long> resumedAt = new HashMap<>();
            Map<String, Long> total = new HashMap<>();
            UsageEvents events = usm.queryEvents(from, to);
            UsageEvents.Event e = new UsageEvents.Event();
            while (events.hasNextEvent()) {
                events.getNextEvent(e);
                String pkg = e.getPackageName();
                if (!packages.contains(pkg)) continue;
                if (e.getEventType() == ACTIVITY_RESUMED) {
                    resumedAt.put(pkg, e.getTimeStamp());
                } else if (e.getEventType() == ACTIVITY_PAUSED) {
                    Long start = resumedAt.remove(pkg);
                    if (start != null) total.put(pkg, (total.containsKey(pkg) ? total.get(pkg) : 0L) + (e.getTimeStamp() - start));
                }
            }
            for (Map.Entry<String, Long> open : resumedAt.entrySet())   // still open when the day ended
                total.put(open.getKey(), (total.containsKey(open.getKey()) ? total.get(open.getKey()) : 0L) + (to - open.getValue()));
            for (String pkg : packages) {
                JSObject o = new JSObject();
                o.put("date", dateKey(from));
                o.put("package", pkg);
                o.put("minutes", Math.round((total.containsKey(pkg) ? total.get(pkg) : 0L) / (double) MINUTE));
                items.put(o);
            }
        }
        JSObject r = new JSObject();
        r.put("items", items);
        call.resolve(r);
    }

    /** Screen-on sessions as {start, end} pairs, oldest first. */
    private List<long[]> screenSessions(UsageStatsManager usm, long from, long to) {
        List<long[]> sessions = new ArrayList<>();
        UsageEvents events = usm.queryEvents(from, to);
        UsageEvents.Event e = new UsageEvents.Event();
        long on = -1;
        while (events.hasNextEvent()) {
            events.getNextEvent(e);
            if (e.getEventType() == SCREEN_INTERACTIVE) {
                on = e.getTimeStamp();
            } else if (e.getEventType() == SCREEN_NON_INTERACTIVE && on >= 0) {
                sessions.add(new long[] { on, e.getTimeStamp() });
                on = -1;
            }
        }
        if (on >= 0) sessions.add(new long[] { on, to });
        return sessions;
    }

    @PluginMethod
    public void getSleep(PluginCall call) {
        if (!granted()) { call.reject("NO_ACCESS"); return; }
        // Android only keeps a few days of detailed events.
        int days = Math.max(1, Math.min(7, call.getInt("days", 7)));
        UsageStatsManager usm = (UsageStatsManager) getContext().getSystemService(Context.USAGE_STATS_SERVICE);
        long now = System.currentTimeMillis();
        List<long[]> awake = new ArrayList<>();
        for (long[] s : screenSessions(usm, startOfDay(now) - days * DAY, now)) {
            if (s[1] - s[0] >= SHORT_WAKE) awake.add(s);   // a real time awake, not a notification
        }
        // For every morning, the longest gap between two real awake sessions that starts in the evening or night.
        Map<String, long[]> best = new HashMap<>();
        for (int i = 0; i + 1 < awake.size(); i++) {
            long bed = awake.get(i)[1], wake = awake.get(i + 1)[0];
            if (wake - bed < MIN_SLEEP) continue;
            int bedHour = hourOf(bed), wakeHour = hourOf(wake);
            boolean night = (bedHour >= 19 || bedHour < 6) && wakeHour >= 3 && wakeHour < 15;
            if (!night) continue;
            String key = dateKey(wake);
            long[] cur = best.get(key);
            if (cur == null || (wake - bed) > (cur[1] - cur[0])) best.put(key, new long[] { bed, wake });
        }
        JSArray items = new JSArray();
        for (Map.Entry<String, long[]> en : best.entrySet()) {
            JSObject o = new JSObject();
            o.put("date", en.getKey());
            o.put("bed", clock(en.getValue()[0]));
            o.put("wake", clock(en.getValue()[1]));
            items.put(o);
        }
        JSObject r = new JSObject();
        r.put("items", items);
        call.resolve(r);
    }
}
