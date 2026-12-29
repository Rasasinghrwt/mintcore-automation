package com.mintcore.automation;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import java.util.Calendar;

public class TaskAlarmReceiver extends BroadcastReceiver {

    public static final String CHANNEL_ID = "mintcore_scheduled_tasks";
    public static final String EXTRA_PENDING_COMMAND = "pending_task_command";

    @Override
    public void onReceive(Context context, Intent intent) {
        String command = intent.getStringExtra("command");
        String title = intent.getStringExtra("title");
        String scheduleId = intent.getStringExtra("schedule_id");
        boolean repeatDaily = intent.getBooleanExtra("repeat_daily", false);
        int hour = intent.getIntExtra("hour", 9);
        int minute = intent.getIntExtra("minute", 0);

        if (command == null || command.trim().isEmpty()) {
            return;
        }

        if (repeatDaily && scheduleId != null) {
            scheduleNextDay(context, scheduleId, title, command, hour, minute);
        }

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK |
            Intent.FLAG_ACTIVITY_SINGLE_TOP |
            Intent.FLAG_ACTIVITY_CLEAR_TOP
        );
        launchIntent.putExtra(EXTRA_PENDING_COMMAND, command);

        int notifId = (scheduleId != null ? scheduleId.hashCode() : (int) System.currentTimeMillis());
        PendingIntent contentIntent = PendingIntent.getActivity(
            context,
            notifId,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "MINTCORE Scheduled Tasks",
                    NotificationManager.IMPORTANCE_HIGH
                );
                channel.setDescription("Notifications for scheduled MINTCORE automation tasks");
                nm.createNotificationChannel(channel);
            }

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(context.getApplicationInfo().icon)
                .setContentTitle(title != null && !title.isEmpty() ? title : "MINTCORE Scheduled Task")
                .setContentText(command)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(contentIntent);

            nm.notify(notifId, builder.build());
        }

        try {
            context.startActivity(launchIntent);
        } catch (Exception ignored) {
            // Background activity launch may be restricted on newer Android; notification tap delivers pending_task_command
        }
    }

    private void scheduleNextDay(
        Context context,
        String scheduleId,
        String title,
        String command,
        int hour,
        int minute
    ) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Calendar next = Calendar.getInstance();
        next.add(Calendar.DAY_OF_YEAR, 1);
        next.set(Calendar.HOUR_OF_DAY, hour);
        next.set(Calendar.MINUTE, minute);
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);

        Intent alarmIntent = new Intent(context, TaskAlarmReceiver.class);
        alarmIntent.putExtra("schedule_id", scheduleId);
        alarmIntent.putExtra("title", title);
        alarmIntent.putExtra("command", command);
        alarmIntent.putExtra("repeat_daily", true);
        alarmIntent.putExtra("hour", hour);
        alarmIntent.putExtra("minute", minute);

        PendingIntent pi = PendingIntent.getBroadcast(
            context,
            scheduleId.hashCode(),
            alarmIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pi);
        } else {
            am.set(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pi);
        }
    }
}
