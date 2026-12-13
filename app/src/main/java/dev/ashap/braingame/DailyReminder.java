package dev.ashap.braingame;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.util.Locale;

public final class DailyReminder extends BroadcastReceiver {
    static final String FIRE = "dev.ashap.braingame.REMINDER";
    static final String CHANNEL = "daily-training";
    private static final int NOTICE = 40;

    static SharedPreferences settings(Context context) {
        return context.getSharedPreferences("daily_reminder", Context.MODE_PRIVATE);
    }

    static void language(Context context, String lang) {
        settings(context).edit().putString("lang", "en".equals(lang) ? "en" : "ru").apply();
    }

    // The game sends its language. Before that, follow the phone.
    static boolean english(Context context) {
        String lang = settings(context).getString("lang", "");
        return lang.isEmpty() ? !"ru".equals(Locale.getDefault().getLanguage()) : "en".equals(lang);
    }

    static boolean allowed(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return (Build.VERSION.SDK_INT < 33 || context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED) && manager.areNotificationsEnabled()
                && (channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    static void enable(Context context, boolean enabled) {
        settings(context).edit().putBoolean("active", enabled).apply();
        schedule(context);
        if (!enabled) context.getSystemService(NotificationManager.class).cancel(NOTICE);
    }

    static void time(Context context, int minute) {
        settings(context).edit().putInt("minute", minute).apply();
        schedule(context);
    }

    static void progress(Context context, String day, int remaining) {
        if (remaining < 1 || remaining > 2 || !LocalDate.now().toString().equals(day)) return;
        settings(context).edit().putString("draftDay", day).putInt("remaining", remaining).apply();
    }

    static String message(SharedPreferences prefs, String today, boolean en) {
        if (today.equals(prefs.getString("draftDay", ""))) {
            int remaining = prefs.getInt("remaining", 0);
            if (remaining == 1) return en ? "One game left. Shall we play?" : "Осталась одна игра. Сыграем?";
            if (remaining == 2) return en ? "Two games left. Shall we go on?" : "Ещё две игры. Продолжим?";
        }
        return en ? "Three one-minute games. Shall we start?" : "Три игры по минуте. Начнём?";
    }

    static void complete(Context context) {
        settings(context).edit().putString("completed", LocalDate.now().toString()).apply();
        context.getSystemService(NotificationManager.class).cancel(NOTICE);
    }

    static void syncCompletion(Context context, boolean done) {
        if (done) complete(context);
    }

    static String timeText(Context context) {
        int minute = settings(context).getInt("minute", 19 * 60);
        return String.format(Locale.ROOT, "%02d:%02d", minute / 60, minute % 60);
    }

    static void schedule(Context context) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent alarm = PendingIntent.getBroadcast(context, NOTICE,
                new Intent(context, DailyReminder.class).setAction(FIRE),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        SharedPreferences prefs = settings(context);
        alarms.cancel(alarm);
        if (!prefs.getBoolean("active", false)) return;
        int minute = prefs.getInt("minute", 19 * 60);
        ZonedDateTime now = ZonedDateTime.now();
        ZonedDateTime next = now.toLocalDate().atTime(minute / 60, minute % 60).atZone(now.getZone());
        if (!next.isAfter(now)) {
            next = now.toLocalDate().plusDays(1).atTime(minute / 60, minute % 60).atZone(now.getZone());
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.toInstant().toEpochMilli(), alarm);
    }

    @Override public void onReceive(Context context, Intent intent) {
        schedule(context);
        SharedPreferences prefs = settings(context);
        if (!FIRE.equals(intent.getAction()) || !prefs.getBoolean("active", false) || !allowed(context)) return;
        String today = LocalDate.now().toString();
        if (today.equals(prefs.getString("completed", "")) || today.equals(prefs.getString("notified", ""))) return;
        boolean en = english(context);
        String title = en ? "Daily training" : "Тренировка дня";
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, title, NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(context, NOTICE,
                new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        manager.notify(NOTICE, new Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_reminder)
                .setContentTitle(title)
                .setContentText(message(prefs, today, en))
                .setContentIntent(open)
                .setAutoCancel(true)
                .build());
        prefs.edit().putString("notified", today).apply();
    }
}
