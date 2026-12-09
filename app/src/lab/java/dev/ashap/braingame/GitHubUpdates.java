package dev.ashap.braingame;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Collections;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

final class GitHubUpdates {
    private static final Pattern REPOSITORY = Pattern.compile("[A-Za-z0-9-]+/[A-Za-z0-9_.-]+");
    private static final Pattern APK_NAME = Pattern.compile("brain-game-debug-([1-9][0-9]{0,9})\\.apk");
    private static final Pattern DIGEST = Pattern.compile("sha256:[a-f0-9]{64}");
    private static final Set<String> DOWNLOAD_HOSTS = new HashSet<>(Arrays.asList(
            "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"));
    private static final long MAX_APK_BYTES = 100L * 1024 * 1024;

    record Release(int code, String label, URL download, String digest, long size) {}

    static boolean validRepository(String value) {
        return REPOSITORY.matcher(value).matches();
    }

    static Release check(String repository) throws Exception {
        if (!validRepository(repository)) throw new IOException("Укажи GitHub-репозиторий в формате owner/repo.");
        URL endpoint = new URL("https://api.github.com/repos/" + repository + "/releases?per_page=30");
        HttpURLConnection connection = connect(endpoint, Collections.singleton("api.github.com"), "application/vnd.github+json");
        try {
            int status = connection.getResponseCode();
            if (status == 404) throw new IOException("Репозиторий не найден или он закрыт.");
            if (status == 403 || status == 429) throw new IOException("GitHub ограничил запросы. Попробуй позже.");
            if (status != 200) throw new IOException("GitHub вернул ошибку " + status + ".");
            try (InputStream input = connection.getInputStream();
                 ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
                copy(input, buffer, 2 * 1024 * 1024, null);
                return newest(repository, new JSONArray(new String(buffer.toByteArray(), StandardCharsets.UTF_8)));
            }
        } finally {
            connection.disconnect();
        }
    }

    static Release newest(String repository, JSONArray releases) throws Exception {
        Release best = null;
        for (int index = 0; index < releases.length(); index++) {
            JSONObject release = releases.getJSONObject(index);
            if (release.optBoolean("draft") || !release.optBoolean("prerelease")) continue;
            JSONArray assets = release.optJSONArray("assets");
            if (assets == null) continue;
            for (int item = 0; item < assets.length(); item++) {
                JSONObject asset = assets.getJSONObject(item);
                Matcher name = APK_NAME.matcher(asset.optString("name"));
                String digest = asset.optString("digest");
                long size = asset.optLong("size");
                if (!name.matches() || !DIGEST.matcher(digest).matches() || size < 1 || size > MAX_APK_BYTES) continue;
                long code = Long.parseLong(name.group(1));
                if (code > Integer.MAX_VALUE || code <= BuildConfig.VERSION_CODE || (best != null && code <= best.code())) continue;
                URL url = new URL(asset.optString("browser_download_url"));
                String prefix = "/" + repository.toLowerCase(Locale.ROOT) + "/releases/download/";
                if (!"https".equals(url.getProtocol()) || !"github.com".equals(url.getHost())
                        || !url.getPath().toLowerCase(Locale.ROOT).startsWith(prefix)) continue;
                best = new Release((int) code, release.optString("tag_name", String.valueOf(code)), url, digest, size);
            }
        }
        return best;
    }

    static File download(Context context, Release release) throws Exception {
        File directory = new File(context.getCacheDir(), "updates");
        if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("Не удалось создать папку загрузок.");
        File temporary = File.createTempFile("update-", ".part", directory);
        boolean success = false;
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            HttpURLConnection connection = connect(release.download(), DOWNLOAD_HOSTS, "application/octet-stream");
            long total;
            try {
                if (connection.getResponseCode() != 200) throw new IOException("Не удалось загрузить APK.");
                try (InputStream input = connection.getInputStream(); FileOutputStream output = new FileOutputStream(temporary)) {
                    total = copy(input, output, release.size(), digest);
                }
            } finally {
                connection.disconnect();
            }
            if (total != release.size() || !release.digest().equals("sha256:" + hex(digest.digest()))) {
                throw new IOException("Контрольная сумма APK не совпала.");
            }
            verifyPackage(context, temporary, release.code());
            // Use a unique file for each installation request so another request cannot replace it.
            File apk = new File(directory, temporary.getName().replace(".part", ".apk"));
            if (!temporary.renameTo(apk)) throw new IOException("Не удалось сохранить загруженный APK.");
            success = true;
            return apk;
        } finally {
            if (!success) temporary.delete();
        }
    }

    private static HttpURLConnection connect(URL initial, Set<String> hosts, String accept) throws IOException {
        URL url = initial;
        for (int hop = 0; hop < 6; hop++) {
            if (!"https".equals(url.getProtocol()) || !hosts.contains(url.getHost())
                    || url.getUserInfo() != null || (url.getPort() != -1 && url.getPort() != 443)) {
                throw new IOException("GitHub перенаправил запрос на недопустимый адрес.");
            }
            HttpURLConnection connection = (HttpURLConnection) url.openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(12000);
            connection.setReadTimeout(18000);
            connection.setRequestProperty("Accept", accept);
            if ("api.github.com".equals(url.getHost())) {
                connection.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
            }
            int status;
            try {
                status = connection.getResponseCode();
            } catch (IOException e) {
                connection.disconnect();
                throw e;
            }
            if (status < 300 || status >= 400) return connection;
            String location = connection.getHeaderField("Location");
            connection.disconnect();
            if (location == null) throw new IOException("GitHub вернул пустое перенаправление.");
            url = new URL(url, location);
        }
        throw new IOException("Слишком много перенаправлений от GitHub.");
    }

    private static long copy(InputStream input, java.io.OutputStream output, long limit, MessageDigest digest)
            throws IOException {
        byte[] chunk = new byte[16384];
        long received = 0;
        for (int size; (size = input.read(chunk)) != -1;) {
            received += size;
            if (received > limit) throw new IOException("Файл больше ожидаемого размера.");
            if (digest != null) digest.update(chunk, 0, size);
            output.write(chunk, 0, size);
        }
        return received;
    }

    private static void verifyPackage(Context context, File apk, int code) throws Exception {
        PackageManager manager = context.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo installed = manager.getPackageInfo(context.getPackageName(), flags);
        PackageInfo incoming = manager.getPackageArchiveInfo(apk.getAbsolutePath(), flags);
        if (incoming == null || !context.getPackageName().equals(incoming.packageName)
                || version(incoming) != code || version(incoming) <= version(installed)) {
            throw new IOException("APK не соответствует имени или версии Brain Game Debug.");
        }
        Set<Signature> expected = signatures(installed);
        if (expected.isEmpty() || !expected.equals(signatures(incoming))) {
            throw new IOException("APK подписан другим ключом.");
        }
    }

    private static long version(PackageInfo info) {
        return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
    }

    private static Set<Signature> signatures(PackageInfo info) {
        Signature[] values = Build.VERSION.SDK_INT >= 28
                ? (info.signingInfo == null ? null : info.signingInfo.getApkContentsSigners()) : info.signatures;
        return values == null ? Collections.emptySet() : new HashSet<>(Arrays.asList(values));
    }

    private static String hex(byte[] bytes) {
        StringBuilder text = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) {
            text.append(Character.forDigit((value & 0xF0) >>> 4, 16));
            text.append(Character.forDigit(value & 0x0F, 16));
        }
        return text.toString();
    }
}
