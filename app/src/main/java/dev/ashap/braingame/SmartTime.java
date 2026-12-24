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

    // ---- 0.9.1 · Up to three reminders a day, and Chip never goes fully quiet. ----

    static final int EVENING = 20 * 60 + 30;      // the last call of the day: «the streak burns at midnight»
    static final int SECOND_AFTER = 180;          // the second reminder, three hours after the first
    static final int LUNCH = 12 * 60 + 30;        // second reminder when the usual time is already late
    static final int MIN_GAP = 90;                // two reminders are never closer than this

    /** Kinds of reminder, by their place in the day. */
    static final int FIRST = 0, SECOND = 1, LAST = 2;

    /**
     * The reminder times for a day, earliest first, as {minute, kind} pairs.
     * {@code smart} is the learned time ({@link #pick}). The second one comes three hours later,
     * or at lunch when the usual time is in the evening. The last one is always 20:30.
     * Any two closer than 90 minutes: the later one is dropped, except the evening call, which wins.
     */
    static int[][] slots(int smart) {
        int first = clamp(smart);
        int second = first + SECOND_AFTER <= 20 * 60 ? first + SECOND_AFTER : LUNCH;
        List<int[]> out = new ArrayList<>();
        out.add(new int[]{EVENING, LAST});
        if (Math.abs(first - EVENING) >= MIN_GAP) out.add(new int[]{first, FIRST});
        boolean fits = Math.abs(second - EVENING) >= MIN_GAP;
        for (int[] s : out) if (Math.abs(s[0] - second) < MIN_GAP) fits = false;
        if (fits && second >= EARLIEST) out.add(new int[]{second, SECOND});
        out.sort((a, b) -> a[0] - b[0]);
        return out.toArray(new int[0][]);
    }

    /**
     * How many reminders today. {@code gap} is days since the last day with a solved task
     * (1 = played yesterday), {@code sinceLast} days since the last day Chip wrote.
     * Up to two missed days: all three. Up to a week: one a day. Up to a month: every third day.
     * After that: once a week, for good — Chip misses the player but never nags at night.
     */
    static int count(long gap, long sinceLast) {
        if (gap <= 2) return 3;
        if (gap <= 7) return 1;
        if (gap <= 30) return sinceLast >= 3 ? 1 : 0;
        return sinceLast >= 7 ? 1 : 0;
    }

    /** The slots sent on a day with {@code count} reminders: all of them, or only the learned time. */
    static int[][] due(int smart, int count) {
        int[][] all = slots(smart);
        if (count <= 0) return new int[0][];
        if (count >= all.length) return all;
        // One a day: the learned time, or the slot that stands in for it (the evening, for a late habit).
        int[] best = all[0];
        for (int[] s : all) if (Math.abs(s[0] - clamp(smart)) < Math.abs(best[0] - clamp(smart))) best = s;
        return new int[][]{best};
    }

    // Lines are Chip's own voice: «ты», short, a joke rather than blame. {n} is the streak with its word.
    static final String[] RU_FIRST = {
            "Поиграем? Это на три минуты.",
            "Решим одну задачу?",
            "Я на ветке, занятие готово. Сыграем?",
            "Я тут застрял на задаче. Поможешь?",
            "Есть новая задача. Заглянешь?",
            "Сыграй разок, чтобы огонь не погас."};
    static final String[] EN_FIRST = {
            "Shall we play? It takes three minutes.",
            "Shall we solve one task?",
            "I'm on the branch and the lesson is ready. Play?",
            "I'm stuck on a puzzle. Can you help?",
            "There's a new puzzle. Want a look?",
            "Play once to keep the fire burning."};
    static final String[] RU_SECOND = {
            "Я всё ещё жду. Хамелеоны умеют ждать.",
            "Это снова я. Сыграем?",
            "Я покраснел, пока ждал. Хамелеоны так умеют.",
            "Давай одну задачу, это быстро.",
            "Мимо пролетела муха, а ты всё не идёшь.",
            "Пишу второй раз. Муху я уже съел.",
            "Сыграем в «Огоньки»? Это две минуты."};
    static final String[] EN_SECOND = {
            "Still waiting. Chameleons are good at it.",
            "It's me again. Shall we play?",
            "I turned red while waiting. Chameleons can do that.",
            "Let's do one task, it's quick.",
            "A fly just went past, and you're still not here.",
            "Second message. I've already eaten the fly.",
            "A round of Lights? It takes two minutes."};
    static final String[] RU_STREAK = {
            "Огонь горит {n}. Сыграй до полуночи, чтобы не погас.",
            "{n} подряд. Успеешь решить задачу до полуночи?",
            "Я слежу за огнём, но без тебя он в полночь погаснет.",
            "До полуночи пара часов. Подбросим полено?",
            "Огню уже {n}. Жалко, если погаснет. Сыграем?"};
    static final String[] EN_STREAK = {
            "Your {n}-day fire is still burning. Play before midnight to keep it.",
            "Your streak is {n} days. Time for one task before midnight?",
            "I'm watching the fire, but without you it goes out at midnight.",
            "A couple of hours to midnight. Shall we add a log?",
            "The fire is {n} days old. It would be a pity to lose it. Play?"};
    static final String[] RU_SHIELD = {
            "Огонь спасёт защита, но лучше её поберечь. Сыграем?",
            "Защита ещё пригодится. Давай лучше сыграем."};
    static final String[] EN_SHIELD = {
            "Protection would save the fire, but let's keep it for later. Play?",
            "We may need that protection later. Let's just play."};
    static final String[] RU_LAST = {
            "Я ещё не сплю. Успеем сыграть?",
            "Решим одну задачу перед сном?",
            "Вечер. Давай что-нибудь лёгкое."};
    static final String[] EN_LAST = {
            "I'm still awake. Time for a game?",
            "One task before bed?",
            "It's evening. Let's play something easy."};
    static final String[] RU_MISSED = {
            "Вчера тебя не было. Я сделал вид, что не заметил.",
            "Вчера пропустили. Сегодня наверстаем?",
            "Вчера я ждал до темноты. Сегодня придёшь?",
            "Зажжём огонь заново?"};
    static final String[] EN_MISSED = {
            "You weren't here yesterday. I pretended not to notice.",
            "We skipped yesterday. Catch up today?",
            "I waited till dark yesterday. Coming today?",
            "Shall we light the fire again?"};
    static final String[] RU_THREAT = {
            "Если не придёшь, я съем твою ракушку. Шучу.",
            "Я от скуки стал цвета песка.",
            "Мне тут скучно одному. Зайдёшь?",
            "Думаю перекрасить домик в бежевый. Отговори меня.",
            "Учусь делать обиженное лицо. Пока не выходит."};
    static final String[] EN_THREAT = {
            "If you don't come, I'll eat one of your shells. Joking.",
            "I'm so bored I turned the color of sand.",
            "It's dull here on my own. Coming over?",
            "I'm thinking of painting the house beige. Talk me out of it.",
            "I'm learning to look hurt. It isn't working yet."};
    static final String[] RU_HURT = {
            "Тебя нет почти неделю. Я даже посерел.",
            "Я написал тебе письмо. Оно короткое: «Вернись».",
            "Ракушки на месте, я их не трогал. Зайдёшь?",
            "Я соскучился. Сыграем?"};
    static final String[] EN_HURT = {
            "You've been away for almost a week. I even turned grey.",
            "I wrote you a letter. It's short: «Come back».",
            "Your shells are all here, I didn't touch them. Coming?",
            "I miss you. Shall we play?"};
    static final String[] RU_LONG = {
            "Я всё ещё тут. Начнём с одной задачи?",
            "Я никуда не делся. Заходи, когда будет время.",
            "Сегодня новая загадка. Посмотришь?"};
    static final String[] EN_LONG = {
            "I'm still here. Start with one task?",
            "I haven't gone anywhere. Come by when you have time.",
            "There's a new riddle today. Want a look?"};
    static final String[] RU_AWAY = {
            "Заходи, когда захочешь. Я тут.",
            "Твои рекорды целы. Заглянешь?",
            "Давно не виделись. Сыграем?"};
    static final String[] EN_AWAY = {
            "Come by whenever you like. I'm here.",
            "Your records are safe. Want a look?",
            "Long time no see. Shall we play?"};

    /** A line from a list that changes from day to day and from slot to slot. */
    static String line(String[] lines, long day, int kind) {
        return lines[(int) Math.floorMod(day * 3 + kind, (long) lines.length)];
    }

    /**
     * The words of one reminder. {@code gap}: days since the last day with a solved task (1 = yesterday,
     * 0 = played today, which never sends). The longer the player is away, the more Chip's tone changes:
     * cheerful, joking, hurt, missing. On a normal day the evening call is about the streak.
     */
    static String message(boolean en, int kind, long gap, int lessonLeft, boolean riddle, int streak, int shields, long day) {
        if (gap > 30) return line(en ? EN_AWAY : RU_AWAY, day, kind);
        if (gap > 7) return line(en ? EN_LONG : RU_LONG, day, kind);
        if (gap > 4) return line(en ? EN_HURT : RU_HURT, day, kind);
        if (gap > 2) return line(en ? EN_THREAT : RU_THREAT, day, kind);
        if (gap == 2) return line(en ? EN_MISSED : RU_MISSED, day, kind);
        if (kind == LAST && streak >= 1) {
            String[] pool = shields > 0 && Math.floorMod(day, 2L) == 1 ? (en ? EN_SHIELD : RU_SHIELD) : (en ? EN_STREAK : RU_STREAK);
            return line(pool, day, kind).replace("{n}", en ? String.valueOf(streak) : streak + " " + daysRu(streak));
        }
        if (lessonLeft == 1) return en ? "One task left in today's workout. Finish it?" : "В тренировке дня осталась одна задача. Доделаем?";
        if (lessonLeft == 2) return en ? "Two tasks left in today's workout." : "В тренировке дня осталось две задачи.";
        if (lessonLeft > 2) return en ? "Today's workout isn't finished. Carry on?" : "Тренировка не закончена. Продолжим?";
        if (kind == LAST) return line(en ? EN_LAST : RU_LAST, day, kind);
        if (kind == SECOND) return line(en ? EN_SECOND : RU_SECOND, day, kind);
        if (streak >= 3 && day % 2 == 0) return en ? streak + " days in a row. A couple of minutes today?" : streak + " " + daysRu(streak) + " подряд. Сыграем сегодня?";
        if (riddle) return en ? "There's a new riddle today." : "Есть новая загадка дня.";
        return line(en ? EN_FIRST : RU_FIRST, day, kind);
    }

    static String daysRu(int n) {
        int a = n % 100, b = n % 10;
        if (a >= 11 && a <= 14) return "дней";
        if (b == 1) return "день";
        if (b >= 2 && b <= 4) return "дня";
        return "дней";
    }
}
