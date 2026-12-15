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

/**
 * 0.9.0 · Smart reminder. On by default, nothing to set: Chip learns when the player usually
 * opens the game (SmartTime) and reminds a little after that time on days they have not played.
 * He backs off when ignored and goes quiet after a month away. The switch in Settings turns it off.
 * Keys from before 0.9.0 ("notified", "completed" as date strings) are left alone; new ones are epoch days.
 */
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

    /** On unless the player switched it off. */
    static boolean active(Context context) {
        return settings(context).getBoolean("active", true);
    }

    static void enable(Context context, boolean enabled) {
        settings(context).edit().putBoolean("active", enabled).apply();
        schedule(context);
        if (!enabled) context.getSystemService(NotificationManager.class).cancel(NOTICE);
    }

    private static long today() { return LocalDate.now().toEpochDay(); }

    private static int minuteNow() {
        ZonedDateTime now = ZonedDateTime.now();
        return now.getHour() * 60 + now.getMinute();
    }

    /** The game was opened: this is a time the player is free. */
    static void seen(Context context) {
        SharedPreferences prefs = settings(context);
        long day = today();
        prefs.edit()
                .putString("visits", SmartTime.record(prefs.getString("visits", ""), day, minuteNow()))
                .putLong("lastVisit", day)
                .putInt("ignored", 0)
                .apply();
        schedule(context);
    }

    /** A task was answered today: no reminder today. */
    static void played(Context context) {
        settings(context).edit().putLong("playedDay", today()).apply();
        context.getSystemService(NotificationManager.class).cancel(NOTICE);
        schedule(context);
    }

    /** What the game is waiting with, for the text of the reminder. */
    static void nudge(Context context, int lessonLeft, boolean riddle, int streak) {
        settings(context).edit()
                .putInt("lessonLeft", Math.max(0, Math.min(9, lessonLeft)))
                .putBoolean("riddle", riddle)
                .putInt("streak", Math.max(0, Math.min(999, streak)))
                .apply();
    }

    static void progress(Context context, String day, int remaining) {
        if (remaining < 1 || remaining > 2 || !LocalDate.now().toString().equals(day)) return;
        settings(context).edit().putString("draftDay", day).putInt("remaining", remaining).apply();
    }

    static void complete(Context context) {
        played(context);
    }

    static void syncCompletion(Context context, boolean done) {
        if (done) complete(context);
    }

    static int minuteFor(Context context, long day) {
        return SmartTime.pick(SmartTime.parse(settings(context).getString("visits", "")), day);
    }

    static String timeText(Context context) {
        int minute = minuteFor(context, today());
        return String.format(Locale.ROOT, "%02d:%02d", minute / 60, minute % 60);
    }

    static String message(SharedPreferences prefs, long day, boolean en) {
        int left = prefs.getInt("lessonLeft", 0);
        if (left == 0 && LocalDate.ofEpochDay(day).toString().equals(prefs.getString("draftDay", "")))
            left = prefs.getInt("remaining", 0);
        return SmartTime.message(en, left, prefs.getBoolean("riddle", false), prefs.getInt("streak", 0), day);
    }

    private static boolean doneToday(SharedPreferences prefs, long day) {
        return prefs.getLong("playedDay", -1) == day || prefs.getLong("noticeDay", -1) == day;
    }

    static void schedule(Context context) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent alarm = PendingIntent.getBroadcast(context, NOTICE,
                new Intent(context, DailyReminder.class).setAction(FIRE),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        SharedPreferences prefs = settings(context);
        alarms.cancel(alarm);
        if (!active(context)) return;
        ZonedDateTime now = ZonedDateTime.now();
        long day = today();
        int minute = minuteFor(context, day);
        ZonedDateTime next = now.toLocalDate().atTime(minute / 60, minute % 60).atZone(now.getZone());
        if (doneToday(prefs, day) || !next.isAfter(now)) {
            int tomorrow = minuteFor(context, day + 1);
            next = now.toLocalDate().plusDays(1).atTime(tomorrow / 60, tomorrow % 60).atZone(now.getZone());
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.toInstant().toEpochMilli(), alarm);
    }

    @Override public void onReceive(Context context, Intent intent) {
        schedule(context);
        SharedPreferences prefs = settings(context);
        if (!FIRE.equals(intent.getAction()) || !active(context) || !allowed(context)) return;
        long day = today();
        if (doneToday(prefs, day)) return;
        // The game has not been opened since this version was installed: nothing to learn from yet.
        if (!prefs.contains("lastVisit")) return;
        int ignored = prefs.getInt("ignored", 0);
        long sinceLast = day - prefs.getLong("noticeDay", day - 365);
        if (!SmartTime.due(ignored, (int) Math.min(365, sinceLast), day - prefs.getLong("lastVisit", day))) return;
        boolean en = english(context);
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL,
                en ? "Reminders from Chip" : "Напоминания Чипа", NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(context, NOTICE,
                new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        manager.notify(NOTICE, new Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_reminder)
                .setContentTitle("Brain Game")
                .setContentText(message(prefs, day, en))
                .setContentIntent(open)
                .setAutoCancel(true)
                .build());
        prefs.edit().putLong("noticeDay", day).putInt("ignored", ignored + 1).apply();
        schedule(context);
    }
}
