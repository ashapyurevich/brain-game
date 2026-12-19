package dev.ashap.braingame;

import java.time.LocalDate;
import java.util.Arrays;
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

    static boolean gaps(int[][] slots) {
        for (int i = 1; i < slots.length; i++) if (slots[i][0] - slots[i - 1][0] < SmartTime.MIN_GAP) return false;
        return true;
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

        // 0.9.1 · Up to three a day: learned time, three hours later or lunch, 20:30.
        int[][] day3 = SmartTime.slots(13 * 60);
        eq("three slots", 3, day3.length);
        eq("first at the learned time", 13 * 60, day3[0][0]);
        eq("second three hours later", 16 * 60, day3[1][0]);
        eq("last at 20:30", SmartTime.EVENING, day3[2][0]);
        eq("last is the evening kind", SmartTime.LAST, day3[2][1]);
        int[][] lateHabit = SmartTime.slots(18 * 60 + 15);
        eq("evening habit: lunch, then 18:15, then 20:30", 3, lateHabit.length);
        eq("lunch first", SmartTime.LUNCH, lateHabit[0][0]);
        eq("lunch is the second kind", SmartTime.SECOND, lateHabit[0][1]);
        int[][] atEvening = SmartTime.slots(20 * 60);
        check("never two within 90 minutes", gaps(atEvening) && gaps(SmartTime.slots(9 * 60)) && gaps(SmartTime.slots(17 * 60 + 45)));
        for (int m = 0; m < 1440; m += 5) {
            int[][] s = SmartTime.slots(SmartTime.clamp(m));
            boolean first = Math.abs(SmartTime.due(SmartTime.clamp(m), 1)[0][0] - SmartTime.clamp(m)) < SmartTime.MIN_GAP;
            for (int[] x : s) { if (x[0] < SmartTime.EARLIEST || x[0] > SmartTime.LATEST) { System.out.println("FAIL slot outside hours at " + m); fails++; } }
            if (!first || !gaps(s)) { System.out.println("FAIL slots at " + m); fails++; }
        }

        // Pace: three a day for two missed days, then one a day, every third day, once a week. Never silent for good.
        eq("played yesterday: three", 3, SmartTime.count(1, 1));
        eq("missed one day: three", 3, SmartTime.count(2, 1));
        eq("missed three days: one", 1, SmartTime.count(4, 1));
        eq("two weeks away, wrote yesterday: none", 0, SmartTime.count(14, 1));
        eq("two weeks away, three days later: one", 1, SmartTime.count(14, 3));
        eq("two months away, wrote 4 days ago: none", 0, SmartTime.count(60, 4));
        eq("two months away, a week later: one", 1, SmartTime.count(60, 7));
        eq("a year away still weekly", 1, SmartTime.count(365, 7));
        eq("one a day is the learned time", 13 * 60, SmartTime.due(13 * 60, 1)[0][0]);
        eq("none due", 0, SmartTime.due(13 * 60, 0).length);

        // Words: the tone follows the days away; the evening call is about the streak.
        eq("one left", "В тренировке дня осталась одна задача. Доделаем?", SmartTime.message(false, SmartTime.FIRST, 1, 1, true, 9, 0, monday));
        eq("streak 22", "22 дня подряд. Пара минут сегодня?", SmartTime.message(false, SmartTime.FIRST, 1, 0, false, 22, 0, 4));
        eq("streak 21", "21 день подряд. Пара минут сегодня?", SmartTime.message(false, SmartTime.FIRST, 1, 0, false, 21, 0, 4));
        eq("riddle on odd day", "На берегу новая загадка дня.", SmartTime.message(false, SmartTime.FIRST, 1, 0, true, 5, 0, 3));
        String burn = SmartTime.message(false, SmartTime.LAST, 1, 0, false, 5, 0, 4);
        check("evening names the streak: " + burn, burn.contains("5 дней"));
        String burnEn = SmartTime.message(true, SmartTime.LAST, 1, 0, false, 5, 0, 4);
        check("evening en names the streak: " + burnEn, burnEn.contains("5") && !burnEn.contains("{n}"));
        String shield = SmartTime.message(false, SmartTime.LAST, 1, 0, false, 5, 1, 5);
        check("shield line on odd day: " + shield, shield.contains("Защита"));
        check("evening beats a half-done workout when the streak is at stake",
                SmartTime.message(false, SmartTime.LAST, 1, 2, false, 5, 0, 4).contains("5 дней"));
        check("evening without streak", Arrays.asList(SmartTime.RU_LAST).contains(SmartTime.message(false, SmartTime.LAST, 1, 0, false, 0, 0, 4)));
        check("second is a joke", Arrays.asList(SmartTime.RU_SECOND).contains(SmartTime.message(false, SmartTime.SECOND, 1, 0, true, 0, 0, 4)));
        check("missed yesterday", Arrays.asList(SmartTime.RU_MISSED).contains(SmartTime.message(false, SmartTime.FIRST, 2, 0, true, 9, 0, 4)));
        check("three days: threats", Arrays.asList(SmartTime.RU_THREAT).contains(SmartTime.message(false, SmartTime.FIRST, 3, 0, true, 9, 0, 4)));
        check("six days: hurt", Arrays.asList(SmartTime.EN_HURT).contains(SmartTime.message(true, SmartTime.FIRST, 6, 0, true, 9, 0, 4)));
        check("two weeks: long", Arrays.asList(SmartTime.RU_LONG).contains(SmartTime.message(false, SmartTime.FIRST, 14, 0, true, 9, 0, 4)));
        check("two months: misses you", Arrays.asList(SmartTime.RU_AWAY).contains(SmartTime.message(false, SmartTime.FIRST, 60, 0, true, 9, 0, 4)));
        check("lines change by day", !SmartTime.message(false, SmartTime.FIRST, 1, 0, false, 0, 0, 0).equals(SmartTime.message(false, SmartTime.FIRST, 1, 0, false, 0, 0, 1)));
        check("three slots of one day say different things",
                !SmartTime.message(false, SmartTime.FIRST, 3, 0, false, 0, 0, 7).equals(SmartTime.message(false, SmartTime.SECOND, 3, 0, false, 0, 0, 7)));
        String[][] pools = {SmartTime.RU_FIRST, SmartTime.EN_FIRST, SmartTime.RU_SECOND, SmartTime.EN_SECOND, SmartTime.RU_STREAK, SmartTime.EN_STREAK,
                SmartTime.RU_SHIELD, SmartTime.EN_SHIELD, SmartTime.RU_LAST, SmartTime.EN_LAST, SmartTime.RU_MISSED, SmartTime.EN_MISSED,
                SmartTime.RU_THREAT, SmartTime.EN_THREAT, SmartTime.RU_HURT, SmartTime.EN_HURT, SmartTime.RU_LONG, SmartTime.EN_LONG, SmartTime.RU_AWAY, SmartTime.EN_AWAY};
        int ru = 0;
        for (int i = 0; i < pools.length; i += 2) {
            eq("ru and en lists match " + i, pools[i].length, pools[i + 1].length);
            ru += pools[i].length;
            for (String[] pool : new String[][]{pools[i], pools[i + 1]})
                for (String text : pool) check("fits a notification: " + text, text.length() <= 80);
        }
        check("at least 40 lines, got " + ru, ru >= 40);

        if (fails > 0) { System.out.println(fails + " failed"); System.exit(1); }
        System.out.println("0.9.1 · Smart reminders passed");
    }
}
