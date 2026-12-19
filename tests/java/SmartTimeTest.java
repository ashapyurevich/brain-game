package dev.ashap.braingame;

import java.time.LocalDate;
import java.util.List;

/** 0.9.0 · Smart reminder time on the plain JVM. Run: sh tests/smart-time.sh */
public final class SmartTimeTest {
    static int fails = 0;
    static void check(String what, boolean ok) {
        if (!ok) { fails++; System.out.println("FAIL " + what); }
    }
    static void eq(String what, Object want, Object got) {
        check(what + " want " + want + " got " + got, want.equals(got));
    }
    static String log(long from, int days, int minute, int step) {
        String log = "";
        for (int i = 0; i < days; i += step) log = SmartTime.record(log, from + i, minute);
        return log;
    }

    public static void main(String[] args) {
        long monday = LocalDate.of(2026, 12, 14).toEpochDay();
        check("monday is a weekday", !SmartTime.weekend(monday));
        check("saturday is weekend", SmartTime.weekend(monday + 5));
        check("sunday is weekend", SmartTime.weekend(monday + 6));
        check("next monday is a weekday", !SmartTime.weekend(monday + 7));

        // Nothing known yet: the evening. One or two visits: half an hour after the first.
        eq("fallback", 18 * 60 + 30, SmartTime.pick(SmartTime.parse(""), monday));
        eq("one visit", 13 * 60 + 30, SmartTime.pick(SmartTime.parse(SmartTime.record("", monday - 1, 13 * 60)), monday));

        // A steady habit at 20:00 gives about 20:30.
        String evening = log(monday - 21, 21, 20 * 60, 1);
        int at = SmartTime.pick(SmartTime.parse(evening), monday);
        check("evening habit about 20:30, got " + at, Math.abs(at - (20 * 60 + 30)) <= 15);

        // Never at night, never before 9.
        eq("late night clamps to 21:30", SmartTime.LATEST, SmartTime.pick(SmartTime.parse(log(monday - 14, 14, 23 * 60 + 40, 1)), monday));
        eq("early morning clamps to 9:00", SmartTime.EARLIEST, SmartTime.pick(SmartTime.parse(log(monday - 14, 14, 6 * 60, 1)), monday));

        // Weekdays at 19:00, weekends at 11:00: each kind of day gets its own time.
        String split = "";
        for (long d = monday - 28; d < monday; d++)
            split = SmartTime.record(split, d, SmartTime.weekend(d) ? 11 * 60 : 19 * 60);
        List<SmartTime.Visit> v = SmartTime.parse(split);
        int weekday = SmartTime.pick(v, monday), weekend = SmartTime.pick(v, monday + 5);
        check("weekday about 19:30, got " + weekday, Math.abs(weekday - (19 * 60 + 30)) <= 15);
        check("weekend about 11:30, got " + weekend, Math.abs(weekend - (11 * 60 + 30)) <= 15);

        // Habit moved from mornings to evenings two weeks ago: the recent one wins.
        String moved = log(monday - 40, 26, 10 * 60, 1) + "," + log(monday - 14, 14, 18 * 60, 1);
        int now = SmartTime.pick(SmartTime.parse(moved), monday);
        check("recent habit wins, got " + now, Math.abs(now - (18 * 60 + 30)) <= 15);

        // Old visits (more than six weeks) are forgotten.
        eq("old visits ignored", SmartTime.FALLBACK, SmartTime.pick(SmartTime.parse(log(monday - 90, 30, 8 * 60, 1)), monday));

        // Opening again within 45 minutes is the same sitting; the log keeps the last 60.
        String same = SmartTime.record(SmartTime.record("", monday, 600), monday, 630);
        eq("same sitting", 1, SmartTime.parse(same).size());
        eq("new sitting", 2, SmartTime.parse(SmartTime.record(same, monday, 700)).size());
        eq("keeps 60", SmartTime.KEEP, SmartTime.parse(log(monday - 100, 100, 600, 1)).size());
        eq("broken log is skipped", 1, SmartTime.parse("x,12:99999,5:600,:3").size());

        // Backing off when ignored; quiet after a month away.
        check("due at first", SmartTime.due(0, 1, 1));
        check("ignored twice: every other day", !SmartTime.due(2, 1, 2) && SmartTime.due(2, 2, 3));
        check("ignored five times: every fourth day", !SmartTime.due(5, 3, 6) && SmartTime.due(5, 4, 8));
        check("ignored ten times: stop", !SmartTime.due(10, 30, 20));
        check("a month away: stop", !SmartTime.due(0, 5, 31));

        // Words.
        eq("one left", "В тренировке дня осталась одна задача. Доделаем?", SmartTime.message(false, 1, true, 9, monday));
        eq("streak ru", "5 дней подряд. Пара минут сегодня?", SmartTime.message(false, 0, true, 5, 2));
        eq("streak 22", "22 дня подряд. Пара минут сегодня?", SmartTime.message(false, 0, false, 22, 4));
        eq("streak 21", "21 день подряд. Пара минут сегодня?", SmartTime.message(false, 0, false, 21, 4));
        eq("streak 12", "12 дней подряд. Пара минут сегодня?", SmartTime.message(false, 0, false, 12, 4));
        eq("riddle on odd day", "На берегу новая загадка дня.", SmartTime.message(false, 0, true, 5, 3));
        eq("streak en", "4 days in a row. A couple of minutes today?", SmartTime.message(true, 0, false, 4, 6));
        check("lines change by day", !SmartTime.message(false, 0, false, 0, 0).equals(SmartTime.message(false, 0, false, 0, 1)));

        if (fails > 0) { System.out.println(fails + " failed"); System.exit(1); }
        System.out.println("0.9.0 · Smart reminder time passed");
    }
}
