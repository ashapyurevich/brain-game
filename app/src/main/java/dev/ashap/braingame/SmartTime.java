package dev.ashap.braingame;

import java.util.ArrayList;
import java.util.List;

/**
 * 0.9.0 · Chip picks the reminder time himself.
 *
 * The player sets nothing. Every time the game is opened we note the day and the minute.
 * The reminder comes a little after the time the player usually opens the game, on days
 * they have not played yet, so it lands when they are usually free, not when they are busy.
 * Weekdays and weekends are learned apart once there is enough of each.
 * Pure Java with no Android types, so the rules are tested on a plain JVM (tests/SmartTimeTest.java).
 */
final class SmartTime {
    static final int EARLIEST = 9 * 60;           // never before 09:00
    static final int LATEST = 21 * 60 + 30;       // never after 21:30
    static final int FALLBACK = 18 * 60 + 30;     // before we know anything
    static final int AFTER = 30;                  // minutes after the usual start
    static final int KEEP = 60;                   // visits kept
    static final int HALF_LIFE = 14;              // days: recent habits count more
    static final int WINDOW = 42;                 // days: older visits are ignored
    static final int SLOT = 15;                   // minutes per slot
    static final int SPREAD = 60;                 // minutes either side a visit counts

    private SmartTime() {}

    /** One opening of the game: the local day (epoch day) and the minute of the day. */
    static final class Visit {
        final long day;
        final int minute;
        Visit(long day, int minute) { this.day = day; this.minute = minute; }
    }

    static boolean weekend(long epochDay) {
        // 1970-01-01 was a Thursday: day 0 → Thursday, day 2 → Saturday, day 3 → Sunday.
        int dow = (int) Math.floorMod(epochDay + 3, 7L); // 0 = Monday … 6 = Sunday
        return dow >= 5;
    }

    static List<Visit> parse(String log) {
        List<Visit> out = new ArrayList<>();
        if (log == null || log.isEmpty()) return out;
        for (String item : log.split(",")) {
            int colon = item.indexOf(':');
            if (colon < 1) continue;
            try {
                long day = Long.parseLong(item.substring(0, colon));
                int minute = Integer.parseInt(item.substring(colon + 1));
                if (minute >= 0 && minute < 1440) out.add(new Visit(day, minute));
            } catch (NumberFormatException ignored) { /* a broken entry is skipped */ }
        }
        return out;
    }

    static String format(List<Visit> visits) {
        StringBuilder sb = new StringBuilder();
        for (Visit v : visits) {
            if (sb.length() > 0) sb.append(',');
            sb.append(v.day).append(':').append(v.minute);
        }
        return sb.toString();
    }

    /** Adds a visit. Openings less than 45 minutes after the previous one count as the same sitting. */
    static String record(String log, long day, int minute) {
        List<Visit> visits = parse(log);
        if (!visits.isEmpty()) {
            Visit last = visits.get(visits.size() - 1);
            if (last.day == day && minute >= last.minute && minute - last.minute < 45) return format(visits);
        }
        visits.add(new Visit(day, minute));
        while (visits.size() > KEEP) visits.remove(0);
        return format(visits);
    }

    /** The minute of the day for the reminder on {@code day}. */
    static int pick(List<Visit> visits, long day) {
        List<Visit> recent = new ArrayList<>();
        for (Visit v : visits) if (v.day <= day && day - v.day <= WINDOW) recent.add(v);
        if (recent.size() < 3) {
            // Too little to learn from: half an hour after the very first visit we know of, or the evening.
            return recent.isEmpty() ? FALLBACK : clamp(recent.get(0).minute + AFTER);
        }
        boolean wanted = weekend(day);
        List<Visit> same = new ArrayList<>();
        for (Visit v : recent) if (weekend(v.day) == wanted) same.add(v);
        List<Visit> use = same.size() >= 4 ? same : recent;
        double[] density = new double[1440 / SLOT];
        for (Visit v : use) {
            double w = Math.pow(0.5, (day - v.day) / (double) HALF_LIFE);
            for (int s = 0; s < density.length; s++) {
                int centre = s * SLOT + SLOT / 2;
                int d = Math.abs(centre - v.minute);
                if (d < SPREAD) density[s] += w * (1.0 - d / (double) SPREAD);
            }
        }
        // Only slots inside the allowed hours can win; ties go to the earlier slot.
        int best = -1;
        for (int s = 0; s < density.length; s++) {
            int at = s * SLOT + AFTER;
            if (at < EARLIEST || at > LATEST) continue;
            if (best < 0 || density[s] > density[best] + 1e-9) best = s;
        }
        if (best < 0 || density[best] <= 0) {
            // Every habit falls outside the allowed hours: take the nearest allowed edge.
            double sum = 0, wsum = 0;
            for (Visit v : use) { sum += v.minute; wsum += 1; }
            return clamp((int) Math.round(sum / wsum) + AFTER);
        }
        return clamp(best * SLOT + AFTER);
    }

    static int clamp(int minute) {
        return Math.max(EARLIEST, Math.min(LATEST, minute));
    }

    /**
     * Whether to send today. {@code ignored} counts reminders in a row that were not followed by a visit
     * the same day; {@code sinceLast} is the number of days since the last reminder.
     * Chip backs off when he is ignored and goes quiet when the player has been away for a month.
     */
    static boolean due(int ignored, int sinceLast, long daysAway) {
        if (daysAway > 30) return false;
        if (ignored >= 10) return false;
        if (ignored >= 5) return sinceLast >= 4;
        if (ignored >= 2) return sinceLast >= 2;
        return true;
    }

    /** Which line to show, so the text changes with the game and from day to day. */
    static String message(boolean en, int lessonLeft, boolean riddle, int streak, long day) {
        if (lessonLeft == 1) return en ? "One task left in today's workout. Finish it?" : "В тренировке дня осталась одна задача. Доделаем?";
        if (lessonLeft == 2) return en ? "Two tasks left in today's workout." : "В тренировке дня осталось две задачи.";
        if (lessonLeft > 2) return en ? "Today's workout is waiting where you left it." : "Тренировка дня ждёт с того же места.";
        if (streak >= 3 && day % 2 == 0) return en ? streak + " days in a row. A couple of minutes today?" : streak + " " + daysRu(streak) + " подряд. Пара минут сегодня?";
        if (riddle) return en ? "Today's riddle is on the shore." : "На берегу новая загадка дня.";
        String[] ru = {"Чип ждёт на берегу. Три минуты?", "Одна задача, чтобы размяться?", "Следующее занятие ждёт на карте. Сыграем?"};
        String[] enLines = {"Chip is waiting on the shore. Three minutes?", "One task to warm up?", "Your next lesson is waiting on the map. Shall we play?"};
        int i = (int) Math.floorMod(day, 3L);
        return en ? enLines[i] : ru[i];
    }

    static String daysRu(int n) {
        int a = n % 100, b = n % 10;
        if (a >= 11 && a <= 14) return "дней";
        if (b == 1) return "день";
        if (b >= 2 && b <= 4) return "дня";
        return "дней";
    }
}
