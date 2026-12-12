package com.bramble.tv;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

/**
 * A full-screen window onto the hosted game. Every launch loads the latest
 * deployed version, so updates pushed to the website just appear.
 *
 * Controller input is read natively and handed to the page as
 * window.nativePad (same layout as the browser Gamepad API's "standard"
 * mapping), because Android WebViews don't reliably expose the Gamepad API.
 */
public class MainActivity extends Activity {

    private WebView web;
    private boolean failed = false;
    private long lastBack = 0;

    private final float[] axes = new float[4];
    private final boolean[] btn = new boolean[17];
    private volatile String padJson = "{\"axes\":[0,0,0,0],\"buttons\":[]}";

    /** The page asks for the latest controller state once per frame (no queue to back up). */
    private final class PadBridge {
        @JavascriptInterface
        public String state() { return padJson; }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                 // saves spools, characters, music setting
        s.setMediaPlaybackRequiresUserGesture(false); // music can start from a controller press
        s.setCacheMode(WebSettings.LOAD_DEFAULT);     // revalidates, so new versions arrive
        s.setAllowFileAccess(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String host = Uri.parse(BuildConfig.GAME_URL).getHost();
                return host != null && !host.equals(request.getUrl().getHost());
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showOffline();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (!failed) push(true);
            }
        });
        web.addJavascriptInterface(new PadBridge(), "AndroidPad");
        load();
    }

    private void load() {
        failed = false;
        web.loadUrl(BuildConfig.GAME_URL);
    }

    private void showOffline() {
        failed = true;
        web.loadDataWithBaseURL(null,
                "<html><body style='margin:0;background:#fdf4e6;color:#8a6a3a;font-family:sans-serif;"
                        + "display:flex;align-items:center;justify-content:center;height:100vh;text-align:center'>"
                        + "<div><div style='font-size:64px'>🧵</div>"
                        + "<h1>Can't reach the game</h1>"
                        + "<p style='font-size:24px'>Check the Wi-Fi, then press <b>A</b> to try again.</p></div></body></html>",
                "text/html", "utf-8", null);
    }

    /* ---------------- controller -> page ---------------- */

    private static boolean fromPad(android.view.InputEvent e) {
        int src = e.getSource();
        return (src & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD
                || (src & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
    }

    private static int padIndex(int keyCode) {
        switch (keyCode) {
            case KeyEvent.KEYCODE_BUTTON_A: return 0;
            case KeyEvent.KEYCODE_BUTTON_B: return 1;
            case KeyEvent.KEYCODE_BUTTON_X: return 2;
            case KeyEvent.KEYCODE_BUTTON_Y: return 3;
            case KeyEvent.KEYCODE_BUTTON_L1: return 4;
            case KeyEvent.KEYCODE_BUTTON_R1: return 5;
            case KeyEvent.KEYCODE_BUTTON_L2: return 6;
            case KeyEvent.KEYCODE_BUTTON_R2: return 7;
            case KeyEvent.KEYCODE_BUTTON_SELECT: return 8;
            case KeyEvent.KEYCODE_BUTTON_START: return 9;
            case KeyEvent.KEYCODE_DPAD_UP: return 12;
            case KeyEvent.KEYCODE_DPAD_DOWN: return 13;
            case KeyEvent.KEYCODE_DPAD_LEFT: return 14;
            case KeyEvent.KEYCODE_DPAD_RIGHT: return 15;
            default: return -1;
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        int down = event.getAction();

        if (code == KeyEvent.KEYCODE_BACK) {
            if (down == KeyEvent.ACTION_UP) {
                long now = SystemClock.uptimeMillis();
                if (now - lastBack < 1500) { finish(); return true; }
                lastBack = now;
                // let the game use it as "B" (closes menus), and warn about exiting
                btn[1] = true; push(false);
                web.postDelayed(() -> { btn[1] = false; push(false); }, 150);
                Toast.makeText(this, "Press Back again to leave Bramble", Toast.LENGTH_SHORT).show();
            }
            return true;
        }

        if (failed && down == KeyEvent.ACTION_DOWN
                && (code == KeyEvent.KEYCODE_BUTTON_A || code == KeyEvent.KEYCODE_ENTER || code == KeyEvent.KEYCODE_DPAD_CENTER)) {
            load();
            return true;
        }

        int idx = padIndex(code);
        if (idx >= 0 && fromPad(event)) {
            if (down == KeyEvent.ACTION_DOWN) btn[idx] = true;
            else if (down == KeyEvent.ACTION_UP) btn[idx] = false;
            push(false);
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (fromPad(e) && e.getAction() == MotionEvent.ACTION_MOVE) {
            axes[0] = e.getAxisValue(MotionEvent.AXIS_X);
            axes[1] = e.getAxisValue(MotionEvent.AXIS_Y);
            axes[2] = e.getAxisValue(MotionEvent.AXIS_Z);
            axes[3] = e.getAxisValue(MotionEvent.AXIS_RZ);
            float lt = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE));
            float rt = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS));
            if (lt > 0.5f || btn[6]) btn[6] = lt > 0.5f;
            if (rt > 0.5f || btn[7]) btn[7] = rt > 0.5f;
            float hx = e.getAxisValue(MotionEvent.AXIS_HAT_X), hy = e.getAxisValue(MotionEvent.AXIS_HAT_Y);
            btn[14] = hx < -0.5f; btn[15] = hx > 0.5f;
            btn[12] = hy < -0.5f; btn[13] = hy > 0.5f;
            push(false);
            return true;
        }
        return super.dispatchGenericMotionEvent(e);
    }

    private void push(boolean force) {
        StringBuilder sb = new StringBuilder("{\"axes\":[");
        for (int i = 0; i < 4; i++) sb.append(i > 0 ? "," : "").append(axes[i]);
        sb.append("],\"buttons\":[");
        for (int i = 0; i < btn.length; i++) sb.append(i > 0 ? "," : "").append(btn[i]);
        sb.append("]}");
        padJson = sb.toString();
    }

    /* ---------------- full screen ---------------- */

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        immersive();
    }

    @Override
    protected void onPause() {
        web.onPause();   // stops the music when you leave the app
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
