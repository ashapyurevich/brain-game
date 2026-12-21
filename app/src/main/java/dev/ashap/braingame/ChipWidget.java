package dev.ashap.braingame;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/**
 * 0.9.1 · Home screen widget: Chip, the streak, the goal of the day and the next lesson.
 * The game sends the numbers on every save (BrainGameAndroid.widget); a tap opens the game.
 */
public class ChipWidget extends AppWidgetProvider {
    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("chip_widget", Context.MODE_PRIVATE);
    }

    static void save(Context context, int streak, int goal, int need, String lesson, boolean played) {
        prefs(context).edit()
                .putInt("streak", Math.max(0, streak))
                .putInt("goal", Math.max(0, goal))
                .putInt("need", Math.max(1, need))
                .putString("lesson", lesson == null ? "" : lesson)
                .putBoolean("played", played)
                .putLong("day", java.time.LocalDate.now().toEpochDay())
                .apply();
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, ChipWidget.class));
        if (ids.length > 0) draw(context, manager, ids);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        draw(context, manager, ids);
    }

    private static void draw(Context context, AppWidgetManager manager, int[] ids) {
        SharedPreferences p = prefs(context);
        boolean en = DailyReminder.english(context);
        // A new day: the goal starts again and today is not played yet.
        boolean today = p.getLong("day", -1) == java.time.LocalDate.now().toEpochDay();
        int streak = p.getInt("streak", 0), need = p.getInt("need", 3);
        int goal = today ? p.getInt("goal", 0) : 0;
        boolean played = today && p.getBoolean("played", false);
        String lesson = p.getString("lesson", "");
        String line = played
                ? (en ? "Today counts. See you tomorrow" : "Сегодня засчитано. До завтра")
                : streak > 0
                ? (en ? "One task keeps the streak" : "Одна задача сохранит серию")
                : (en ? "Chip is waiting on the shore" : "Чип ждёт на берегу");
        Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent tap = PendingIntent.getActivity(context, 0, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        for (int id : ids) {
            RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_chip);
            v.setTextViewText(R.id.widget_streak, String.valueOf(streak));
            v.setTextViewText(R.id.widget_goal, goal + "/" + need);
            v.setTextViewText(R.id.widget_line, line);
            v.setTextViewText(R.id.widget_lesson, lesson.isEmpty() ? "" : (en ? "Next: " : "Дальше: ") + lesson);
            v.setOnClickPendingIntent(R.id.widget_root, tap);
            manager.updateAppWidget(id, v);
        }
    }
}
