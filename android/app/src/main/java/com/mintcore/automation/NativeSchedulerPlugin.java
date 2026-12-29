package com.mintcore.automation;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativeScheduler")
public class NativeSchedulerPlugin extends Plugin {

    @PluginMethod
    public void scheduleAlarm(PluginCall call) {
        String id = call.getString("id", "");
        String title = call.getString("title", "MINTCORE Task");
        String command = call.getString("command", "");
        Long triggerAtMsObj = call.getLong("triggerAtMs");
        Boolean repeatDailyObj = call.getBoolean("repeatDaily", false);
        Integer hourObj = call.getInt("hour", 9);
        Integer minuteObj = call.getInt("minute", 0);

        if (id == null || id.trim().isEmpty() || command == null || command.trim().isEmpty() || triggerAtMsObj == null) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("reason", "INVALID_SCHEDULE: Missing id, command, or triggerAtMs");
            call.resolve(fail);
            return;
        }

        AlarmManager am = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
        if (am == null) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("reason", "ALARM_MANAGER_UNAVAILABLE");
            call.resolve(fail);
            return;
        }

        Intent intent = new Intent(getContext(), TaskAlarmReceiver.class);
        intent.putExtra("schedule_id", id);
        intent.putExtra("title", title);
        intent.putExtra("command", command);
        intent.putExtra("repeat_daily", Boolean.TRUE.equals(repeatDailyObj));
        intent.putExtra("hour", hourObj != null ? hourObj : 9);
        intent.putExtra("minute", minuteObj != null ? minuteObj : 0);

        PendingIntent pi = PendingIntent.getBroadcast(
            getContext(),
            id.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        long triggerAtMs = triggerAtMsObj;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && am.canScheduleExactAlarms()) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            }

            JSObject ok = new JSObject();
            ok.put("ok", true);
            call.resolve(ok);
        } catch (Exception ex) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("reason", ex.getMessage() != null ? ex.getMessage() : "Failed to schedule alarm");
            call.resolve(fail);
        }
    }

    @PluginMethod
    public void cancelAlarm(PluginCall call) {
        String id = call.getString("id", "");
        if (id == null || id.trim().isEmpty()) {
            JSObject ok = new JSObject();
            ok.put("ok", true);
            call.resolve(ok);
            return;
        }

        AlarmManager am = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            Intent intent = new Intent(getContext(), TaskAlarmReceiver.class);
            PendingIntent pi = PendingIntent.getBroadcast(
                getContext(),
                id.hashCode(),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            am.cancel(pi);
        }

        JSObject ok = new JSObject();
        ok.put("ok", true);
        call.resolve(ok);
    }

    @PluginMethod
    public void getPendingTask(PluginCall call) {
        String pending = null;
        if (getActivity() instanceof MainActivity) {
            pending = ((MainActivity) getActivity()).consumePendingTaskCommand();
        }
        JSObject res = new JSObject();
        res.put("command", pending);
        call.resolve(res);
    }
}
