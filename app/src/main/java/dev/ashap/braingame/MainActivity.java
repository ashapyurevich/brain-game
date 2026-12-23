package dev.ashap.braingame;

import android.Manifest;
import android.animation.ValueAnimator;
import android.content.pm.PackageManager;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.HapticFeedbackConstants;
import android.view.PixelCopy;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;

public final class MainActivity extends Activity {
    private static final int NOTIFICATION_REQUEST = 40;
    private static final String HOME = "https://appassets.androidplatform.net/assets/index.html";
    /** Header and menu colour (#0F525A). The page sends its own colour for every screen, see setBars. */
    private static final int BARS = Color.rgb(15, 82, 90);
    /** The scrim the page draws under an open sheet: #28382E at 28 %. */
    private static final int SCRIM = Color.rgb(40, 56, 46);
    private static final float SCRIM_ALPHA = .28f;

    private FrameLayout root;
    private WebView webView;
    private Distribution distribution;
    private boolean homeLoaded;
    private boolean rendererGone;
    private String pendingChallenge;
    private Store store;
    private boolean updateAvailable;
    private boolean backEnabled;
    private Object backCallback;
    private ValueAnimator barsAnimator;
    private int barsColor = BARS;
    private boolean barsDarkIcons;
    private boolean barsDimmed;
    /** The strip under the system navigation: white while the answer sheet stands on the bottom edge. */
    private final android.graphics.drawable.ColorDrawable bottomStrip = new android.graphics.drawable.ColorDrawable(Color.WHITE);
    private boolean sheetOpen;
    private long lastBackAt;

    /** Longest wait for the page at start, and for its drawing after a return. Then it is shown as it is. */
    private static final long START_WAIT = 2500, RETURN_WAIT = 900;
    /** Lies over the page while the page draws itself: a plain colour at start, the last seen picture after a return. */
    private ImageView cover;
    private Bitmap look;
    private boolean pageReady;
    private boolean stopped;
    private int coverTurn;

    private boolean en() {
        return DailyReminder.english(this);
    }

    @Override
    public void onCreate(Bundle savedState) {
        super.onCreate(savedState);

        webView = new WebView(this);
        webView.setBackgroundColor(BARS);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(false);
        webView.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        webView.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        // Follow the phone's font size setting: WebView text ignores it unless told.
        // Screens are checked up to 130%; larger settings stop there until the layout is ready for them.
        webView.getSettings().setTextZoom(Math.round(Math.min(1.3f, getResources().getConfiguration().fontScale) * 100));
        webView.setHapticFeedbackEnabled(true);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request.isForMainFrame() && HOME.equals(request.getUrl().toString())) {
                    try {
                        return new WebResourceResponse("text/html", "UTF-8", getAssets().open("index.html"));
                    } catch (IOException ignored) {
                        // Only the bundled game can be loaded in this WebView.
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", null,
                        new ByteArrayInputStream(new byte[0]));
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (HOME.equals(request.getUrl().toString())) return false;
                if (request.isForMainFrame() && "https://ashap.dev/".equals(request.getUrl().toString())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://ashap.dev/")));
                    } catch (ActivityNotFoundException e) {
                        Toast.makeText(MainActivity.this, en() ? "No browser found" : "Браузер не найден", Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                // The page renderer died (low memory or a crash). Build the screen anew instead of closing the app.
                if (view != webView) return true;
                if (root != null) root.removeView(view);
                homeLoaded = false;
                rendererGone = true;
                view.destroy();
                recreate();
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (!HOME.equals(url)) return;
                homeLoaded = true;
                updatePage();
                deliverChallenge();
                distribution.pushState();
                pushReminder();
                store.restore();
            }
        });

        distribution = new Distribution(this);
        store = new Store(this, event -> runOnUiThread(() -> {
            if (!isFinishing() && !isDestroyed() && homeLoaded)
                webView.evaluateJavascript("window.storeEvent && window.storeEvent(" + event + ")", null);
        }));
        readChallenge(getIntent());
        webView.addJavascriptInterface(new Bridge(), "BrainGameAndroid");

        // Target SDK 36 always draws edge-to-edge. WebView ignores its own padding for page layout,
        // so the page lives in a container that is inset by the status bar, navigation bar,
        // display cutout and keyboard. The container colour shows behind the system bars.
        root = new FrameLayout(this);
        root.setBackgroundColor(BARS);
        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        cover = new ImageView(this);
        cover.setScaleType(ImageView.ScaleType.MATRIX);
        cover.setBackgroundColor(BARS);
        cover.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        root.addView(cover, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        holdSplash();
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            }
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        setContentView(root);

        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
        } else {
            root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
        tintBarIcons(false);
        if (Build.VERSION.SDK_INT >= 29) {
            getWindow().setStatusBarContrastEnforced(false);
            getWindow().setNavigationBarContrastEnforced(false);
        }

        webView.loadUrl(HOME);
    }

    /** Methods the page can call. They arrive on a WebView thread and hop to the UI thread. */
    private final class Bridge {
        @JavascriptInterface
        public void haptic(String kind) {
            runOnUiThread(() -> performHaptic(kind));
        }

        /** The first screen is laid out and its fonts are in place. */
        @JavascriptInterface
        public void ready() {
            runOnUiThread(() -> {
                if (pageReady || isDestroyed()) return;
                pageReady = true;
                liftCover();
            });
        }

        @JavascriptInterface
        public void setBackEnabled(boolean enabled) {
            runOnUiThread(() -> updateBackHandling(enabled));
        }

        @JavascriptInterface
        public void setSheetOpen(boolean open) {
            runOnUiThread(() -> {
                barsDimmed = open;
                paintSystemBars();
                if (open) distribution.onSheetOpened();
                else distribution.onSheetClosed();
            });
        }

        /** The page tells its edge colour (#rrggbb) and whether the status icons must be dark on it. */
        @JavascriptInterface
        public void setBars(String color, boolean darkIcons) {
            final int parsed;
            try {
                parsed = Color.parseColor(color) | 0xFF000000;
            } catch (RuntimeException ignored) {
                return;
            }
            runOnUiThread(() -> {
                barsColor = parsed;
                barsDarkIcons = darkIcons;
                paintSystemBars();
            });
        }

        @JavascriptInterface
        public void setSheet(boolean open) {
            runOnUiThread(() -> {
                sheetOpen = open;
                paintBottomStrip();
            });
        }

        @JavascriptInterface
        public void checkUpdates() {
            onPage(() -> distribution.checkNow());
        }

        @JavascriptInterface
        public void installUpdate() {
            onPage(() -> distribution.install());
        }

        @JavascriptInterface
        public void setDailyCheck(boolean enabled) {
            onPage(() -> distribution.setDailyCheck(enabled));
        }

        @JavascriptInterface
        public void setLanguage(String lang) {
            DailyReminder.language(MainActivity.this, lang);
        }

        @JavascriptInterface
        public void setRepository(String repository) {
            onPage(() -> distribution.setRepository(repository == null ? "" : repository.trim()));
        }

        @JavascriptInterface
        public void setReminderEnabled(boolean enabled, boolean completed) {
            onPage(() -> {
                DailyReminder.syncCompletion(MainActivity.this, completed);
                if (enabled && Build.VERSION.SDK_INT >= 33
                        && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    if (getPreferences(MODE_PRIVATE).getBoolean("asked_reminder", false)
                            && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) {
                        DailyReminder.enable(MainActivity.this, true);
                        openNotificationSettings();
                    } else {
                        getPreferences(MODE_PRIVATE).edit().putBoolean("asked_reminder", true).apply();
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATION_REQUEST);
                    }
                } else if (enabled && !DailyReminder.allowed(MainActivity.this)) {
                    DailyReminder.enable(MainActivity.this, true);
                    openNotificationSettings();
                } else {
                    DailyReminder.enable(MainActivity.this, enabled);
                }
                pushReminder();
            });
        }

        // 0.9.0: Chip picks the time himself (SmartTime). Kept so an older page does not throw.
        @JavascriptInterface
        public void setReminderTime(int minute) {
        }

        /** A task was answered: no reminder today. */
        @JavascriptInterface
        public void played() {
            onPage(() -> DailyReminder.played(MainActivity.this));
        }

        /** What the game waits with, for the reminder's words. */
        @JavascriptInterface
        public void nudge(int lessonLeft, boolean riddle, int streak, int shields) {
            onPage(() -> DailyReminder.nudge(MainActivity.this, lessonLeft, riddle, streak, shields));
        }

        /** 0.9.1 · Numbers for the home screen widget. */
        @JavascriptInterface
        public void widget(int streak, int goal, int need, String lesson, boolean played) {
            ChipWidget.save(getApplicationContext(), streak, goal, need, lesson, played);
        }

        /** Asked once, after the first finished lesson. Never asks again. */
        @JavascriptInterface
        public void askReminder() {
            onPage(() -> {
                if (Build.VERSION.SDK_INT < 33 || !DailyReminder.active(MainActivity.this)
                        || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
                        || getPreferences(MODE_PRIVATE).getBoolean("asked_reminder", false)) return;
                getPreferences(MODE_PRIVATE).edit().putBoolean("asked_reminder", true).apply();
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATION_REQUEST);
            });
        }

        @JavascriptInterface
        public void shareGrid(String grid) {
            if (grid == null || grid.length() > 320 ||
                    !(grid.startsWith("Огоньки · ") || grid.startsWith("Lights · ") || grid.startsWith("Brain Game · "))) return;
            onPage(() -> {
                Intent share = new Intent(Intent.ACTION_SEND).setType("text/plain")
                        .putExtra(Intent.EXTRA_TEXT, grid);
                try {
                    startActivity(Intent.createChooser(share, en() ? "Share the puzzle" : "Поделиться задачей"));
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, en() ? "No apps to share with" : "Нет приложений для отправки", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void shareRoute(String code) {
            if (code == null || !code.matches("v1[345][0-9a-o][udlr]{2,11}[0-9a-o]")) return;
            onPage(() -> {
                Intent share = new Intent(Intent.ACTION_SEND).setType("text/plain")
                        .putExtra(Intent.EXTRA_TEXT, (en() ? "Can you find the finish on the first try?" : "Найдёшь финиш с первого раза?") + "\nhttps://ashap-route.inform76.chatgpt.site/#" + code);
                try {
                    startActivity(Intent.createChooser(share, en() ? "Challenge a friend" : "Вызвать друга"));
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, en() ? "No apps to share with" : "Нет приложений для отправки", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void shareChallenge(String code) {
            if (code == null || !code.matches("[0-9A-HJKMNP-TV-Z]{11}|[0-9A-HJKMNP-TV-Z]{15}")) return;
            onPage(() -> {
                boolean en = en();
                String intro = code.length() == 15
                        ? (en ? "My answer to a Brain Game challenge." : "Мой ответ на вызов в Brain Game.")
                        : (en ? "A Brain Game challenge: three games, who solves more?" : "Вызов в Brain Game: три игры, кто больше решит?");
                Intent share = new Intent(Intent.ACTION_SEND).setType("text/plain")
                        .putExtra(Intent.EXTRA_TEXT, intro + (en ? "\nCode: " : "\nКод: ") + code + "\nhttps://ashap.dev/brain/#" + code);
                try {
                    startActivity(Intent.createChooser(share, en() ? "Challenge a friend" : "Вызвать друга"));
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, en() ? "No apps to share with" : "Нет приложений для отправки", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void storeQuery(String productId) {
            onPage(() -> store.query(productId));
        }

        @JavascriptInterface
        public void storeBuy(String productId) {
            onPage(() -> store.buy(productId));
        }

        @JavascriptInterface
        public void storeRestore() {
            onPage(store::restore);
        }

        @JavascriptInterface
        public void dailyRemaining(String day, int remaining) {
            onPage(() -> DailyReminder.progress(MainActivity.this, day, remaining));
        }

        @JavascriptInterface
        public void finishDaily() {
            onPage(() -> DailyReminder.complete(MainActivity.this));
        }

        private void onPage(Runnable action) {
            runOnUiThread(() -> {
                if (!isFinishing() && !isDestroyed() && HOME.equals(webView.getUrl())) action.run();
            });
        }
    }

    private void performHaptic(String kind) {
        int feedback;
        switch (kind == null ? "" : kind) {
            case "confirm":
                feedback = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM
                        : HapticFeedbackConstants.VIRTUAL_KEY;
                break;
            case "reject":
                feedback = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.REJECT
                        : HapticFeedbackConstants.LONG_PRESS;
                break;
            case "tick":
                feedback = HapticFeedbackConstants.CLOCK_TICK;
                break;
            default:
                feedback = HapticFeedbackConstants.KEYBOARD_TAP;
        }
        webView.performHapticFeedback(feedback);
    }

    /** Fades the colour behind the system bars to the colour of the screen, darker under an open sheet. */
    private void paintSystemBars() {
        if (isDestroyed()) return;
        if (barsAnimator != null) barsAnimator.cancel();
        int from = root.getBackground() instanceof android.graphics.drawable.ColorDrawable
                ? ((android.graphics.drawable.ColorDrawable) root.getBackground()).getColor() : BARS;
        int to = barsDimmed ? mix(barsColor, SCRIM, SCRIM_ALPHA) : barsColor;
        tintBarIcons(barsDarkIcons && !barsDimmed);
        if (from == to) return;
        // Nobody sees the page yet: the strips take its colour at once.
        if (cover.getVisibility() == View.VISIBLE) {
            root.setBackgroundColor(to);
            return;
        }
        barsAnimator = ValueAnimator.ofArgb(from, to);
        barsAnimator.setDuration(220);
        barsAnimator.addUpdateListener(animation -> root.setBackgroundColor((int) animation.getAnimatedValue()));
        barsAnimator.start();
    }

    private void paintBottomStrip() {
        if (isDestroyed() || root == null) return;
        root.getOverlay().remove(bottomStrip);
        if (sheetOpen && root.getPaddingBottom() > 0) {
            bottomStrip.setBounds(0, root.getHeight() - root.getPaddingBottom(), root.getWidth(), root.getHeight());
            root.getOverlay().add(bottomStrip);
        }
        tintBarIcons(barsDarkIcons && !barsDimmed);
    }

    private static int mix(int base, int over, float alpha) {
        return Color.rgb(
                Math.round(Color.red(base) * (1 - alpha) + Color.red(over) * alpha),
                Math.round(Color.green(base) * (1 - alpha) + Color.green(over) * alpha),
                Math.round(Color.blue(base) * (1 - alpha) + Color.blue(over) * alpha));
    }

    /** Dark icons on a light screen, white icons on a dark one. */
    private void tintBarIcons(boolean dark) {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller == null) return;
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            controller.setSystemBarsAppearance((dark ? light : 0)
                    | (sheetOpen ? WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS : 0), light);
            return;
        }
        int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        int flags = root.getSystemUiVisibility();
        root.setSystemUiVisibility(dark ? flags | light : flags & ~light);
    }

    /** Android back closes the sheet or leaves a game; on the home screen it behaves as usual. */
    private void updateBackHandling(boolean enabled) {
        backEnabled = enabled;
        if (Build.VERSION.SDK_INT < 33) return;
        OnBackInvokedDispatcher dispatcher = getOnBackInvokedDispatcher();
        if (enabled && backCallback == null) {
            OnBackInvokedCallback callback = this::sendBackToPage;
            dispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, callback);
            backCallback = callback;
        } else if (!enabled && backCallback != null) {
            dispatcher.unregisterOnBackInvokedCallback((OnBackInvokedCallback) backCallback);
            backCallback = null;
        }
    }

    private void sendBackToPage() {
        // Some Android versions deliver one press through both back paths: handle it once.
        long now = android.os.SystemClock.uptimeMillis();
        if (now - lastBackAt < 250) return;
        lastBackAt = now;
        webView.evaluateJavascript("window.handleBack && window.handleBack()", null);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (backEnabled && homeLoaded) sendBackToPage();
        else super.onBackPressed();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        readChallenge(intent);
        deliverChallenge();
    }

    // Links like https://ashap.dev/brain/#K7M2Q4XPZTA carry only a challenge code.
    private void readChallenge(Intent intent) {
        Uri data = intent == null ? null : intent.getData();
        if (data == null || !"https".equals(data.getScheme()) || !"ashap.dev".equals(data.getHost())) return;
        String path = data.getPath();
        if (path == null || !("/brain".equals(path) || "/brain/".equals(path))) return;
        String code = data.getFragment();
        if (code == null) return;
        code = code.toUpperCase(java.util.Locale.ROOT).replace("-", "")
                .replace('O', '0').replace('I', '1').replace('L', '1');
        if (code.matches("[0-9A-HJKMNP-TV-Z]{11}|[0-9A-HJKMNP-TV-Z]{15}")) {
            pendingChallenge = code;
            // Do not reopen an already delivered challenge on activity recreation.
            intent.setData(null);
        }
    }

    private void deliverChallenge() {
        if (!homeLoaded || pendingChallenge == null) return;
        webView.evaluateJavascript("window.openChallenge && window.openChallenge('" + pendingChallenge + "')", null);
        pendingChallenge = null;
    }

    /** The system splash stays until the first screen is ready, so the player never sees it being put together. */
    private void holdSplash() {
        final long born = SystemClock.uptimeMillis();
        root.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
            @Override
            public boolean onPreDraw() {
                boolean late = SystemClock.uptimeMillis() - born > START_WAIT;
                if (!pageReady && !late) return false;
                root.getViewTreeObserver().removeOnPreDrawListener(this);
                if (!pageReady) {
                    pageReady = true;
                    liftCover();
                }
                return true;
            }
        });
    }

    /**
     * Android throws away the drawn page while the game is in the background and draws it back in pieces.
     * The picture of the last screen hides that.
     */
    private void takeLook() {
        int w = webView.getWidth(), h = webView.getHeight();
        if (!pageReady || rendererGone || w == 0 || h == 0 || !webView.isAttachedToWindow()) return;
        final Bitmap picture;
        try {
            picture = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        } catch (OutOfMemoryError e) {
            return;
        }
        int[] at = new int[2];
        webView.getLocationInWindow(at);
        final int turn = coverTurn;
        try {
            PixelCopy.request(getWindow(), new Rect(at[0], at[1], at[0] + w, at[1] + h), picture, result -> {
                if (result != PixelCopy.SUCCESS || turn != coverTurn || isDestroyed()) {
                    picture.recycle();
                    return;
                }
                Bitmap old = look;
                look = picture;
                cover.setImageBitmap(picture);
                if (old != null) old.recycle();
                if (stopped) showCover();
            }, new Handler(Looper.getMainLooper()));
        } catch (IllegalArgumentException e) {
            // The window has no surface any more.
            picture.recycle();
        }
    }

    private void showCover() {
        if (look == null) return;
        cover.animate().cancel();
        cover.setAlpha(1);
        cover.setVisibility(View.VISIBLE);
    }

    /** Takes the cover away when the page under it is really on the screen. */
    private void liftCover() {
        final int turn = ++coverTurn;
        if (cover.getVisibility() != View.VISIBLE) {
            dropLook();
            return;
        }
        cover.animate().cancel();
        cover.setAlpha(1);
        webView.postVisualStateCallback(turn, new WebView.VisualStateCallback() {
            @Override
            public void onComplete(long id) {
                // The state is ready to be drawn. Two frames more and it has been drawn.
                webView.postOnAnimation(() -> webView.postOnAnimation(() -> fadeCover(turn)));
            }
        });
        webView.postDelayed(() -> fadeCover(turn), RETURN_WAIT);
    }

    private void fadeCover(int turn) {
        if (turn != coverTurn || cover.getVisibility() != View.VISIBLE || cover.getAlpha() < 1) return;
        cover.animate().alpha(0).setDuration(120).withEndAction(() -> {
            if (turn != coverTurn) return;
            cover.setVisibility(View.GONE);
            dropLook();
        }).start();
    }

    /** The phone was unfolded or turned while the game was away: the old picture has another size, its colour is enough. */
    @Override
    public void onConfigurationChanged(Configuration changed) {
        super.onConfigurationChanged(changed);
        if (look == null || cover.getVisibility() != View.VISIBLE) return;
        cover.setBackgroundColor(look.getPixel(1, look.getHeight() - 2));
        cover.setImageDrawable(null);
    }

    private void dropLook() {
        cover.setImageDrawable(null);
        cover.setBackground(null);
        if (look != null) look.recycle();
        look = null;
    }

    @Override
    protected void onStop() {
        stopped = true;
        showCover();
        super.onStop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        stopped = false;
        if (pageReady) liftCover();
        distribution.onResume();
        if (homeLoaded) webView.evaluateJavascript("window.resumeSounds && window.resumeSounds()", null);
        // Pending payments finish and refunds arrive while the game is closed.
        if (homeLoaded) store.restore();
        // The player opened the game: Chip learns this as a free time of day.
        DailyReminder.seen(this);
        pushReminder();
    }

    @Override
    protected void onPause() {
        takeLook();
        // A running game turns into its pause screen: the picture must show that one.
        if (homeLoaded) webView.evaluateJavascript("window.pauseIfPlaying && window.pauseIfPlaying()", done -> {
            if (!isDestroyed() && !rendererGone) webView.postVisualStateCallback(0, new WebView.VisualStateCallback() {
                @Override
                public void onComplete(long id) {
                    if (!stopped && !isDestroyed()) webView.postOnAnimation(MainActivity.this::takeLook);
                }
            });
        });
        super.onPause();
    }

    private void openNotificationSettings() {
        startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName()));
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != NOTIFICATION_REQUEST) return;
        // A "no" from the system dialog only means no notifications; the switch stays as the player set it.
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) DailyReminder.enable(this, true);
        pushReminder();
    }

    private void pushReminder() {
        if (!homeLoaded) return;
        boolean active = DailyReminder.active(this);
        webView.evaluateJavascript("window.updateReminder && window.updateReminder("
                + active + "," + DailyReminder.allowed(this) + ","
                + JSONObject.quote(DailyReminder.timeText(this)) + ")", null);
    }

    @Override
    protected void onDestroy() {
        if (barsAnimator != null) barsAnimator.cancel();
        distribution.close();
        store.close();
        if (!rendererGone) {
            webView.removeJavascriptInterface("BrainGameAndroid");
            webView.destroy();
        }
        super.onDestroy();
    }

    void setUpdateAvailable(boolean available) {
        updateAvailable = available;
        updatePage();
    }

    /** Sends the update card state to the page; no-op until the page has loaded. */
    void sendUpdateState(JSONObject state) {
        if (!homeLoaded) return;
        webView.evaluateJavascript("window.updateState && window.updateState(" + state + ")", null);
    }

    private void updatePage() {
        if (!homeLoaded) return;
        String version = "v" + BuildConfig.VERSION_NAME + (BuildConfig.DEBUG ? " Debug" : "");
        webView.evaluateJavascript("window.configureApp({version:"
                + JSONObject.quote(version) + ",debug:" + BuildConfig.DEBUG
                + ",updates:" + Distribution.ENABLED
                + ",available:" + updateAvailable + "})", null);
    }
}
