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
 * 0.9.1 · Up to three a day: the learned time, three hours later (or lunch), and 20:30 for the streak.
 * After two missed days one a day, after a week every third day, after a month once a week.
 * Never before 9:00 or after 21:30, never after a task was solved that day. The switch in Settings turns it off.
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
    static void nudge(Context context, int lessonLeft, boolean riddle, int streak, int shields) {
        settings(context).edit()
                .putInt("lessonLeft", Math.max(0, Math.min(9, lessonLeft)))
                .putBoolean("riddle", riddle)
                .putInt("streak", Math.max(0, Math.min(999, streak)))
                .putInt("shields", Math.max(0, Math.min(9, shields)))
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

    /** Days since the last day with a solved task (1 = yesterday). Before any, since the last visit. */
    static long gap(SharedPreferences prefs, long day) {
        long last = prefs.getLong("playedDay", prefs.getLong("lastVisit", day));
        return Math.max(0, day - last);
    }

    static String message(SharedPreferences prefs, long day, int kind, boolean en) {
        int left = prefs.getInt("lessonLeft", 0);
        if (left == 0 && LocalDate.ofEpochDay(day).toString().equals(prefs.getString("draftDay", "")))
            left = prefs.getInt("remaining", 0);
        return SmartTime.message(en, kind, gap(prefs, day), left, prefs.getBoolean("riddle", false),
                prefs.getInt("streak", 0), prefs.getInt("shields", 0), day);
    }

    /** The reminders due on {@code day}: none once a task is solved that day. */
    private static int[][] dueOn(Context context, SharedPreferences prefs, long day) {
        if (prefs.getLong("playedDay", -1) == day) return new int[0][];
        long lastNotice = prefs.getLong("noticeDay", day - 365);
        // Once Chip has written today, the day keeps the pace it started with.
        long sinceLast = lastNotice == day ? prefs.getLong("sinceAtFirst", 99) : day - lastNotice;
        return SmartTime.due(minuteFor(context, day), SmartTime.count(gap(prefs, day), sinceLast));
    }

    private static int sentMask(SharedPreferences prefs, long day) {
        return prefs.getLong("sentDay", -1) == day ? prefs.getInt("sentMask", 0) : 0;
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
        int minute = minuteNow();
        // Look up to eight days ahead: once a week is the slowest pace.
        for (int ahead = 0; ahead <= 8; ahead++) {
            long d = day + ahead;
            int mask = ahead == 0 ? sentMask(prefs, day) : 0;
            for (int[] slot : dueOn(context, prefs, d)) {
                if ((mask & (1 << slot[1])) != 0) continue;
                if (ahead == 0 && slot[0] <= minute) continue;
                ZonedDateTime at = now.toLocalDate().plusDays(ahead).atTime(slot[0] / 60, slot[0] % 60).atZone(now.getZone());
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.toInstant().toEpochMilli(), alarm);
                return;
            }
        }
    }

    @Override public void onReceive(Context context, Intent intent) {
        SharedPreferences prefs = settings(context);
        if (!FIRE.equals(intent.getAction()) || !active(context) || !allowed(context)) { schedule(context); return; }
        // The game has not been opened since this version was installed: nothing to learn from yet.
        if (!prefs.contains("lastVisit")) { schedule(context); return; }
        long day = today();
        int minute = minuteNow(), mask = sentMask(prefs, day);
        // The latest due reminder whose time has come. A late alarm (Doze) sends one, never a pile.
        int[] fire = null;
        for (int[] slot : dueOn(context, prefs, day)) {
            if (slot[0] > minute + 5 || (mask & (1 << slot[1])) != 0) continue;
            mask |= 1 << slot[1];
            fire = slot;
        }
        if (fire == null) { schedule(context); return; }
        SharedPreferences.Editor edit = prefs.edit().putLong("sentDay", day).putInt("sentMask", mask);
        if (prefs.getLong("noticeDay", -1) != day) {
            long last = prefs.getLong("noticeDay", day - 365);
            edit.putLong("sinceAtFirst", Math.min(365, day - last)).putLong("noticeDay", day);
        }
        edit.apply();
        boolean en = english(context);
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL,
                en ? "Reminders from Chip" : "Напоминания Чипа", NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(context, NOTICE,
                new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        String text = message(prefs, day, fire[1], en);
        manager.notify(NOTICE, new Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_reminder)
                .setContentTitle(en ? "Chip" : "Чип")
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setContentIntent(open)
                .setAutoCancel(true)
                .build());
        schedule(context);
    }
}
