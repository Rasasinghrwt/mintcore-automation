package com.mintcore.automation;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@CapacitorPlugin(name = "AppLauncher")
public class AppLauncherPlugin extends Plugin {

    private static class AppEntry {
        final String name;
        final String packageName;

        AppEntry(String name, String packageName) {
            this.name = name;
            this.packageName = packageName;
        }
    }

    private List<ResolveInfo> queryLaunchableActivities() {
        PackageManager pm = getContext().getPackageManager();
        Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
        mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);
        return pm.queryIntentActivities(mainIntent, 0);
    }

    @PluginMethod
    public void listInstalledApps(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        List<ResolveInfo> resolveInfos = queryLaunchableActivities();

        JSArray appsArray = new JSArray();
        Set<String> seenPackages = new HashSet<>();

        for (ResolveInfo info : resolveInfos) {
            if (info.activityInfo == null || info.activityInfo.packageName == null) {
                continue;
            }
            String pkg = info.activityInfo.packageName;
            if (seenPackages.contains(pkg)) {
                continue;
            }
            seenPackages.add(pkg);

            CharSequence labelSeq = info.loadLabel(pm);
            String label = labelSeq != null ? labelSeq.toString().trim() : pkg;

            JSObject item = new JSObject();
            item.put("name", label);
            item.put("packageName", pkg);
            appsArray.put(item);
        }

        JSObject result = new JSObject();
        result.put("apps", appsArray);
        call.resolve(result);
    }

    @PluginMethod
    public void launchApp(PluginCall call) {
        String rawQuery = call.getString("query", "");
        String query = rawQuery != null ? rawQuery.trim() : "";

        if (query.isEmpty()) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("reason", "APP_NOT_FOUND: empty query");
            call.resolve(fail);
            return;
        }

        PackageManager pm = getContext().getPackageManager();
        List<ResolveInfo> resolveInfos = queryLaunchableActivities();
        String qLower = query.toLowerCase(Locale.ROOT);

        AppEntry exactMatch = null;
        AppEntry prefixMatch = null;
        AppEntry partialMatch = null;

        for (ResolveInfo info : resolveInfos) {
            if (info.activityInfo == null || info.activityInfo.packageName == null) {
                continue;
            }
            String pkg = info.activityInfo.packageName;
            CharSequence labelSeq = info.loadLabel(pm);
            String name = labelSeq != null ? labelSeq.toString().trim() : pkg;

            String nameLower = name.toLowerCase(Locale.ROOT);
            String pkgLower = pkg.toLowerCase(Locale.ROOT);

            if (nameLower.equals(qLower) || pkgLower.equals(qLower)) {
                exactMatch = new AppEntry(name, pkg);
                break;
            }
            if (prefixMatch == null && nameLower.startsWith(qLower)) {
                prefixMatch = new AppEntry(name, pkg);
            }
            if (partialMatch == null && (nameLower.contains(qLower) || pkgLower.contains(qLower))) {
                partialMatch = new AppEntry(name, pkg);
            }
        }

        AppEntry chosen = exactMatch != null ? exactMatch : (prefixMatch != null ? prefixMatch : partialMatch);
        if (chosen == null) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("reason", "APP_NOT_FOUND: " + query);
            call.resolve(fail);
            return;
        }

        Intent launchIntent = pm.getLaunchIntentForPackage(chosen.packageName);
        if (launchIntent == null) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("reason", "APP_LAUNCH_UNAVAILABLE: " + chosen.packageName);
            call.resolve(fail);
            return;
        }

        try {
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(launchIntent);

            JSObject success = new JSObject();
            success.put("ok", true);
            success.put("launchedApp", chosen.name);
            success.put("packageName", chosen.packageName);
            call.resolve(success);
        } catch (Exception ex) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("reason", "APP_LAUNCH_FAILED: " + (ex.getMessage() != null ? ex.getMessage() : chosen.packageName));
            call.resolve(fail);
        }
    }
}
