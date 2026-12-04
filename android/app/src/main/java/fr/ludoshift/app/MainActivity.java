package fr.ludoshift.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.webkit.JavascriptInterface;
import com.getcapacitor.BridgeActivity;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String PREFS = "mizou_ota_prefs";
    private static final String KEY_OTA_PATH = "ota_path";
    private static final String KEY_OTA_VERSION = "ota_version";
    private static final String KEY_SERVER_URL = "ota_server_url";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new HapticsBridge(this), "AndroidHaptics");
            this.bridge.getWebView().addJavascriptInterface(new OtaBridge(this), "AndroidUpdater");

            // Charge automatiquement la dernière mise à jour OTA déjà téléchargée
            SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
            String otaPath = prefs.getString(KEY_OTA_PATH, null);
            if (otaPath != null) {
                File index = new File(otaPath, "index.html");
                if (index.exists() && index.isFile()) {
                    this.bridge.setServerBasePath(otaPath);
                }
            }
        }
    }

    public static class OtaBridge {
        private final MainActivity activity;

        OtaBridge(MainActivity activity) {
            this.activity = activity;
        }

        private String readBundledVersion() {
            try (InputStream is = activity.getAssets().open("public/version.json")) {
                return parseVersion(readAll(is));
            } catch (Exception e) {
                return "0";
            }
        }

        private String currentVersion() {
            SharedPreferences prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            return prefs.getString(KEY_OTA_VERSION, readBundledVersion());
        }

        private static String parseVersion(String json) {
            try {
                return new JSONObject(json).optString("version", "0");
            } catch (Exception e) {
                return "0";
            }
        }

        private static String readAll(InputStream is) throws Exception {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = is.read(buf)) != -1) out.write(buf, 0, n);
            return out.toString("UTF-8");
        }

        private static void deleteRecursive(File f) {
            if (f == null || !f.exists()) return;
            if (f.isDirectory()) {
                File[] children = f.listFiles();
                if (children != null) {
                    for (File c : children) deleteRecursive(c);
                }
            }
            f.delete();
        }

        private void emitStatus(String status, String message, String version) {
            try {
                JSONObject obj = new JSONObject();
                obj.put("status", status);
                obj.put("message", message);
                obj.put("version", version);
                final String js = "window.__onUpdateStatus && window.__onUpdateStatus(" + obj.toString() + ");";
                activity.runOnUiThread(() -> {
                    if (activity.getBridge() != null && activity.getBridge().getWebView() != null) {
                        activity.getBridge().getWebView().evaluateJavascript(js, null);
                    }
                });
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public String getInfo() {
            try {
                SharedPreferences prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                JSONObject obj = new JSONObject();
                obj.put("version", currentVersion());
                obj.put("serverUrl", prefs.getString(KEY_SERVER_URL, ""));
                obj.put("hasOta", prefs.getString(KEY_OTA_PATH, null) != null);
                return obj.toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public void setServerUrl(String url) {
            String clean = url == null ? "" : url.trim().replaceAll("/+$", "");
            activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_SERVER_URL, clean)
                .apply();
        }

        @JavascriptInterface
        public void checkAndApply(String overrideUrl) {
            final String baseUrl = (overrideUrl != null && !overrideUrl.trim().isEmpty())
                ? overrideUrl.trim().replaceAll("/+$", "")
                : activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_SERVER_URL, "");
            if (baseUrl.isEmpty()) {
                emitStatus("no-url", "Indiquez l'adresse du serveur de mise à jour", currentVersion());
                return;
            }
            setServerUrl(baseUrl);
            new Thread(() -> {
                try {
                    emitStatus("checking", "Vérification en cours…", currentVersion());
                    HttpURLConnection conn = (HttpURLConnection) new URL(baseUrl + "/version.json?t=" + System.currentTimeMillis()).openConnection();
                    conn.setConnectTimeout(6000);
                    conn.setReadTimeout(8000);
                    if (conn.getResponseCode() != 200) {
                        emitStatus("error", "Serveur inaccessible (HTTP " + conn.getResponseCode() + ")", currentVersion());
                        return;
                    }
                    String body = readAll(conn.getInputStream());
                    JSONObject remote = new JSONObject(body);
                    String remoteVersion = remote.optString("version", "");
                    String localVersion = currentVersion();
                    if (remoteVersion.isEmpty() || remoteVersion.equals(localVersion)) {
                        emitStatus("up-to-date", "Application déjà à jour (" + localVersion + ")", localVersion);
                        return;
                    }

                    JSONArray files = remote.optJSONArray("files");
                    if (files == null || files.length() == 0) {
                        emitStatus("error", "Manifeste de mise à jour invalide", localVersion);
                        return;
                    }

                    File staging = new File(activity.getFilesDir(), "ota_staging");
                    deleteRecursive(staging);
                    staging.mkdirs();

                    int total = files.length();
                    for (int i = 0; i < total; i++) {
                        String rel = files.getString(i);
                        if (rel.contains("..")) continue;
                        emitStatus("downloading", "Téléchargement " + (i + 1) + "/" + total + "…", remoteVersion);
                        File dest = new File(staging, rel);
                        File parent = dest.getParentFile();
                        if (parent != null && !parent.exists()) parent.mkdirs();
                        HttpURLConnection fc = (HttpURLConnection) new URL(baseUrl + "/" + rel).openConnection();
                        fc.setConnectTimeout(8000);
                        fc.setReadTimeout(12000);
                        if (fc.getResponseCode() != 200) {
                            emitStatus("error", "Échec fichier : " + rel, localVersion);
                            deleteRecursive(staging);
                            return;
                        }
                        try (InputStream in = new BufferedInputStream(fc.getInputStream());
                             FileOutputStream fos = new FileOutputStream(dest)) {
                            byte[] buf = new byte[8192];
                            int r;
                            while ((r = in.read(buf)) != -1) fos.write(buf, 0, r);
                        }
                    }

                    // Sauvegarde version.json dans le dossier OTA
                    try (FileOutputStream fos = new FileOutputStream(new File(staging, "version.json"))) {
                        fos.write(body.getBytes("UTF-8"));
                    }

                    File live = new File(activity.getFilesDir(), "ota_www");
                    deleteRecursive(live);
                    if (!staging.renameTo(live)) {
                        emitStatus("error", "Impossible d'installer la mise à jour", localVersion);
                        return;
                    }

                    activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                        .edit()
                        .putString(KEY_OTA_PATH, live.getAbsolutePath())
                        .putString(KEY_OTA_VERSION, remoteVersion)
                        .apply();

                    emitStatus("updated", "Mise à jour " + remoteVersion + " installée !", remoteVersion);
                    activity.runOnUiThread(() -> {
                        if (activity.getBridge() != null) {
                            activity.getBridge().setServerBasePath(live.getAbsolutePath());
                        }
                    });
                } catch (Exception e) {
                    emitStatus("error", "Erreur réseau : " + e.getMessage(), currentVersion());
                }
            }).start();
        }
    }

    public static class HapticsBridge {
        private final Context context;

        HapticsBridge(Context context) {
            this.context = context.getApplicationContext();
        }

        private Vibrator getVibrator() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                return vm != null ? vm.getDefaultVibrator() : null;
            }
            return (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
        }

        @JavascriptInterface
        public void impact(int durationMs, int amplitude) {
            Vibrator v = getVibrator();
            if (v == null || !v.hasVibrator()) return;
            int ms = Math.max(6, Math.min(35, durationMs));
            int amp = Math.max(1, Math.min(255, amplitude));
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && ms <= 14 && amp < 130) {
                v.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK));
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                v.vibrate(VibrationEffect.createOneShot(ms, amp));
            } else {
                v.vibrate(ms);
            }
        }

        @JavascriptInterface
        public void pattern(String csv) {
            Vibrator v = getVibrator();
            if (v == null || !v.hasVibrator() || csv == null || csv.isEmpty()) return;
            String[] parts = csv.split(",");
            long[] timings = new long[parts.length + 1];
            timings[0] = 0;
            for (int i = 0; i < parts.length; i++) {
                try {
                    timings[i + 1] = Math.max(8, Long.parseLong(parts[i].trim()));
                } catch (NumberFormatException e) {
                    timings[i + 1] = 20;
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                v.vibrate(VibrationEffect.createWaveform(timings, -1));
            } else {
                v.vibrate(timings, -1);
            }
        }
    }
}
