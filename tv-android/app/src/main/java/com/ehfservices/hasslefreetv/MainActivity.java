package com.ehfservices.hasslefreetv;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.UiModeManager;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import org.json.JSONObject;

/**
 * Hassle Free TV for Android: a WebView showing https://tv.ehfservices.com/tv-app on TVs (Android TV / Google TV / Fire TV)
 * and the parent app, https://tv.ehfservices.com/, on phones and tablets.
 * Everything outside Hassle Free TV is blocked, so kids can't wander off to other websites.
 */
public class MainActivity extends Activity {

    private static final String SITE = BuildConfig.SITE_URL;
    private boolean full;                   // phone: video is full screen
    private static final String OFFLINE_HTML =
        "<html><body style='margin:0;background:#1b1446;color:#fff;font-family:sans-serif;display:flex;"
        + "align-items:center;justify-content:center;height:100vh;text-align:center'>"
        + "<div><h1 style='font-size:5vw'>No internet connection</h1>"
        + "<p style='font-size:2.4vw;color:#c9c3ff'>Hassle Free TV will try again in a few seconds&hellip;</p></div></body></html>";

    private WebView web;
    private String start;
    private String host;
    private boolean tv;
    private AlertDialog exitDialog;

    @Override
    protected void onCreate(Bundle state) {
        tv = isTv();
        if (!tv) setTheme(android.R.style.Theme_Material_NoActionBar);      // phones keep their status bar
        super.onCreate(state);
        if (tv) setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);
        start = SITE + (tv ? "/tv-app" : "/");
        host = Uri.parse(SITE).getHost();

        web = new WebView(this);
        web.setBackgroundColor(0xFF1B1446);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xFF1B1446);
        root.addView(web);
        setContentView(root);
        if (!tv && Build.VERSION.SDK_INT >= 30) {                           // keep clear of the status bar, notch and keyboard
            root.setOnApplyWindowInsetsListener((v, in) -> {
                // Full-screen video uses the whole screen; the page itself keeps the video clear of the camera.
                int around = full ? 0 : WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout();
                Insets i = in.getInsets(around | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);       // videos start when picked with the remote
        s.setSupportMultipleWindows(false);                 // links that try to open a new window stay here (and get blocked)
        s.setUserAgentString(s.getUserAgentString() + " HassleFreeTV/" + BuildConfig.VERSION_NAME);

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(web, true);      // the YouTube player runs in an iframe

        web.addJavascriptInterface(new Bridge(), "HassleFreeTV");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                if (!req.isForMainFrame()) return false;             // the YouTube player iframe is fine
                if (host.equals(req.getUrl().getHost())) return false;
                if (!tv) view.evaluateJavascript("window.kytBlocked && window.kytBlocked()", null);
                return true;                                         // block every other website
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (!req.isForMainFrame()) return;
                view.loadDataWithBaseURL(null, OFFLINE_HTML, "text/html", "utf-8", null);
                view.postDelayed(() -> view.loadUrl(start), 8000);
            }
        });

        String link = signInLink(getIntent());
        if (state != null) web.restoreState(state);
        else web.loadUrl(link != null ? link : start);
    }

    private boolean isTv() {
        UiModeManager ui = getSystemService(UiModeManager.class);
        PackageManager pm = getPackageManager();
        return (ui != null && ui.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION)
            || pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK)
            || pm.hasSystemFeature("amazon.hardware.fire_tv")
            || (!pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN) && !pm.hasSystemFeature("org.chromium.arc"));   // set-top boxes
    }

    /** A sign-in link tapped in one of our emails, or null. Only that one path of our own site is accepted. */
    private String signInLink(Intent i) {
        Uri u = i == null ? null : i.getData();
        return !tv && u != null && "https".equals(u.getScheme()) && host.equals(u.getHost()) && "/app-signin".equals(u.getPath())
            ? u.toString() : null;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String link = signInLink(i);
        if (link != null) web.loadUrl(link);
    }

    /** Back on the remote: let the page close the player / PIN pad first; on the home screen, ask before exiting. */
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.KEYCODE_BACK) {
            if (e.getAction() == KeyEvent.ACTION_UP) {
                web.evaluateJavascript("(window.kytBack && window.kytBack()) ? 'y' : 'n'", result -> {
                    if ("\"y\"".equals(result)) return;
                    if (tv) { askExit(); return; }
                    String path = web.getUrl() == null ? null : Uri.parse(web.getUrl()).getPath();
                    if (path != null && !"/".equals(path) && web.canGoBack()) web.goBack();      // e.g. the privacy page
                    else moveTaskToBack(true);
                });
            }
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    /** Exit confirmation (required by JioStore). "Cancel" has focus, so an accidental OK doesn't close the app; Back closes the dialog. */
    private void askExit() {
        if (isFinishing() || (exitDialog != null && exitDialog.isShowing())) return;
        exitDialog = new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle("Exit Hassle Free TV?")
            .setMessage("Do you want to close the app?")
            .setPositiveButton("Exit", (d, w) -> finish())
            .setNegativeButton("Cancel", null)
            .create();
        exitDialog.setOnShowListener(d -> exitDialog.getButton(AlertDialog.BUTTON_NEGATIVE).requestFocus());
        exitDialog.show();
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.kytPause && window.kytPause()", null);
        CookieManager.getInstance().flush();
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onDestroy() {
        if (exitDialog != null) exitDialog.dismiss();
        web.destroy();
        super.onDestroy();
    }

    /** Android's own Google account picker. The result goes to window.kytGoogle(idToken, error) on our page. */
    private void startGoogleSignIn(String clientId, String nonce) {
        GetCredentialRequest req = new GetCredentialRequest.Builder()
            .addCredentialOption(new GetSignInWithGoogleOption.Builder(clientId).setNonce(nonce).build()).build();
        CredentialManager.create(this).getCredentialAsync(this, req, null, getMainExecutor0(),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse r) {
                    Credential c = r.getCredential();
                    if (GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                        googleResult(GoogleIdTokenCredential.createFrom(c.getData()).getIdToken(), null);
                    } else googleResult(null, "Google sign-in didn't work. Please sign in with your email below.");
                }

                @Override
                public void onError(GetCredentialException e) {
                    android.util.Log.w("HassleFreeTV", "Google sign-in: " + e.getType() + " " + e.getMessage());
                    googleResult(null, e instanceof GetCredentialCancellationException ? null
                        : "Google sign-in isn't available on this device. Please sign in with your email below.");
                }
            });
    }

    private java.util.concurrent.Executor getMainExecutor0() { return this::runOnUiThread; }    // getMainExecutor() needs Android 9

    private void googleResult(String token, String error) {
        if (isDestroyed() || web.getUrl() == null || !host.equals(Uri.parse(web.getUrl()).getHost())) return;
        web.evaluateJavascript("window.kytGoogle && window.kytGoogle(" + (token == null ? "null" : JSONObject.quote(token))
            + "," + (error == null ? "null" : JSONObject.quote(error)) + ")", null);
    }

    @SuppressWarnings("deprecation")
    private void fullscreen(boolean on) {
        full = on;
        View root = (View) web.getParent();
        root.setBackgroundColor(on ? 0xFF000000 : 0xFF1B1446);
        root.requestApplyInsets();
        setRequestedOrientation(on ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (on) c.hide(WindowInsets.Type.systemBars()); else c.show(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(on ? View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY : 0);
        }
    }

    /** Small bridge the page can call as window.HassleFreeTV.* */
    private class Bridge {
        @JavascriptInterface
        public void keepAwake(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        @JavascriptInterface
        public boolean isPhone() { return !tv; }

        @JavascriptInterface
        public void googleSignIn(String clientId, String nonce) {
            if (!tv) runOnUiThread(() -> startGoogleSignIn(clientId, nonce));
        }

        @JavascriptInterface
        public void setFullscreen(boolean on) {
            if (!tv) runOnUiThread(() -> fullscreen(on));
        }

        /** Android's app pinning: the child can't leave the app until it is unpinned. */
        @JavascriptInterface
        public void pinApp() {
            if (!tv) runOnUiThread(() -> { try { startLockTask(); } catch (RuntimeException ignored) { } });
        }

        @JavascriptInterface
        public void saveCookies() {
            CookieManager.getInstance().flush();
        }
    }
}
