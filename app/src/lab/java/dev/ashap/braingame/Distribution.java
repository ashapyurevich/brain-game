package dev.ashap.braingame;

import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.provider.Settings;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Debug-only update channel: checks GitHub prereleases and drives the "Обновления" card in the page. */
final class Distribution {
    static final boolean ENABLED = true;

    private static final long DAILY_MS = TimeUnit.HOURS.toMillis(20);
    private static final Pattern TAG = Pattern.compile("debug-v([0-9]+(?:\\.[0-9]+){1,2})-[0-9]+");
    private final MainActivity activity;
    private final SharedPreferences preferences;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private String repository;
    private boolean daily;
    private long checkedAt;
    private boolean closed;
    private boolean checking;
    private boolean downloading;
    private boolean sheetOpen;
    private boolean error;
    private String message;
    private GitHubUpdates.Release update;

    Distribution(MainActivity activity) {
        this.activity = activity;
        preferences = activity.getSharedPreferences("debug_updates", 0);
        repository = preferences.getString("github_repository", BuildConfig.OTA_REPOSITORY);
        daily = preferences.getBoolean("daily_check", true);
        checkedAt = preferences.getLong("checked_at", 0);
    }

    void onResume() {
        if (daily && GitHubUpdates.validRepository(repository)
                && System.currentTimeMillis() - checkedAt >= DAILY_MS) check();
    }

    void onSheetOpened() {
        sheetOpen = true;
        pushState();
    }

    void onSheetClosed() {
        sheetOpen = false;
    }

    void checkNow() {
        check();
    }

    void setDailyCheck(boolean enabled) {
        daily = enabled;
        preferences.edit().putBoolean("daily_check", enabled).apply();
        pushState();
    }

    void setRepository(String candidate) {
        if (!GitHubUpdates.validRepository(candidate)) {
            fail("Укажи публичный репозиторий в формате owner/repo.");
            return;
        }
        if (!candidate.equals(repository)) {
            repository = candidate;
            preferences.edit().putString("github_repository", repository).remove("checked_at").apply();
            checkedAt = 0;
            update = null;
            activity.setUpdateAvailable(false);
        }
        check();
    }

    private void check() {
        if (closed || checking || downloading) return;
        if (!GitHubUpdates.validRepository(repository)) {
            fail("Укажи источник обновлений.");
            return;
        }
        checking = true;
        error = false;
        message = null;
        String source = repository;
        pushState();
        worker.execute(() -> {
            try {
                GitHubUpdates.Release available = GitHubUpdates.check(source);
                activity.runOnUiThread(() -> checked(available, null));
            } catch (Exception e) {
                activity.runOnUiThread(() -> checked(update,
                        e instanceof IOException && e.getMessage() != null ? e.getMessage()
                                : "Не удалось проверить обновления. Проверь интернет."));
            }
        });
    }

    private void checked(GitHubUpdates.Release available, String failure) {
        if (closed) return;
        checking = false;
        update = available;
        error = failure != null;
        message = failure;
        if (failure == null) {
            checkedAt = System.currentTimeMillis();
            preferences.edit().putLong("checked_at", checkedAt).apply();
        }
        activity.setUpdateAvailable(update != null);
        pushState();
    }

    void install() {
        if (closed || checking || downloading || update == null) return;
        if (!activity.getPackageManager().canRequestPackageInstalls()) {
            new AlertDialog.Builder(activity)
                    .setTitle("Разрешение Android")
                    .setMessage("Разреши установку приложений из Brain Game Debug, затем вернись и нажми «Установить».")
                    .setNegativeButton("Отмена", null)
                    .setPositiveButton("Настройки", (permission, which) -> {
                        try {
                            activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                    Uri.parse("package:" + activity.getPackageName())));
                        } catch (ActivityNotFoundException e) {
                            fail("Не удалось открыть настройки установки.");
                        }
                    })
                    .show();
            return;
        }

        GitHubUpdates.Release release = update;
        downloading = true;
        error = false;
        message = null;
        pushState();
        worker.execute(() -> {
            try {
                File apk = GitHubUpdates.download(activity, release);
                activity.runOnUiThread(() -> openInstaller(apk));
            } catch (Exception e) {
                activity.runOnUiThread(() -> {
                    if (closed) return;
                    downloading = false;
                    fail(e instanceof IOException && e.getMessage() != null ? e.getMessage() : "Не удалось проверить APK.");
                });
            }
        });
    }

    private void openInstaller(File apk) {
        downloading = false;
        // Closing the card (or the app) while downloading also cancels the installation prompt.
        if (closed || !sheetOpen) {
            apk.delete();
            if (!closed) pushState();
            return;
        }
        Uri uri = new Uri.Builder().scheme("content").authority(activity.getPackageName() + ".updates")
                .appendPath(apk.getName()).build();
        Intent installer = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            activity.startActivity(installer);
            error = false;
            message = "Подтверди установку в окне Android";
            pushState();
        } catch (ActivityNotFoundException | SecurityException e) {
            apk.delete();
            fail("Не удалось открыть установщик Android.");
            Toast.makeText(activity, "Проверь разрешение на установку APK", Toast.LENGTH_SHORT).show();
        }
    }

    private void fail(String text) {
        error = true;
        message = text;
        pushState();
    }

    /** "debug-v0.2.1-3" → "0.2.1"; falls back to the APK version code. */
    private static String versionLabel(GitHubUpdates.Release release) {
        Matcher tag = TAG.matcher(release.label());
        return tag.matches() ? tag.group(1) : "сборка " + release.code();
    }

    void pushState() {
        if (closed) return;
        try {
            JSONObject state = new JSONObject()
                    .put("version", BuildConfig.VERSION_NAME)
                    .put("repository", repository == null ? "" : repository)
                    .put("daily", daily)
                    .put("checkedAt", checkedAt)
                    .put("checking", checking)
                    .put("downloading", downloading)
                    .put("error", error)
                    .put("available", update == null ? JSONObject.NULL : versionLabel(update));
            if (message != null) state.put("message", message);
            activity.sendUpdateState(state);
        } catch (JSONException ignored) {
            // Values above are always valid JSON.
        }
    }

    void close() {
        closed = true;
        worker.shutdownNow();
    }
}
