package ci.horizcom.register;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import com.google.android.gms.nearby.Nearby;
import com.google.android.gms.nearby.connection.AdvertisingOptions;
import com.google.android.gms.nearby.connection.ConnectionInfo;
import com.google.android.gms.nearby.connection.ConnectionLifecycleCallback;
import com.google.android.gms.nearby.connection.ConnectionResolution;
import com.google.android.gms.nearby.connection.ConnectionsClient;
import com.google.android.gms.nearby.connection.DiscoveredEndpointInfo;
import com.google.android.gms.nearby.connection.DiscoveryOptions;
import com.google.android.gms.nearby.connection.EndpointDiscoveryCallback;
import com.google.android.gms.nearby.connection.Payload;
import com.google.android.gms.nearby.connection.PayloadCallback;
import com.google.android.gms.nearby.connection.PayloadTransferUpdate;
import com.google.android.gms.nearby.connection.Strategy;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

public class MainActivity extends Activity {

    private static final int REQ_FILE = 11;
    private static final int REQ_PERMS = 12;
    private static final String SERVICE_ID = "ci.horizcom.register.sync";

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private Uri cameraUri;

    // Synchronisation
    private ConnectionsClient nearby;
    private String syncMode = "wifi";
    private String syncName = "HorizCom";
    private String pendingMode;
    private String pendingName;
    private final Map<String, String> endpointNames = new HashMap<>();
    private final Set<String> requested = new HashSet<>();
    private final Map<Long, Payload> incoming = new HashMap<>();
    private final Map<String, String> received = new HashMap<>();
    private final Map<Long, String> payloadOwner = new HashMap<>();
    private long handleCounter = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.parseColor("#1F2A52"));
        getWindow().setNavigationBarColor(Color.parseColor("#FFFFFF"));

        if (Build.VERSION.SDK_INT >= 23 && Build.VERSION.SDK_INT <= 28) {
            if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, 13);
            }
        }

        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (fileCallback != null) {
                    fileCallback.onReceiveValue(null);
                }
                fileCallback = callback;
                boolean image = false;
                String[] types = params.getAcceptTypes();
                if (types != null) {
                    for (String t : types) {
                        if (t != null && t.startsWith("image")) image = true;
                    }
                }
                try {
                    if (image && params.isCaptureEnabled()) {
                        File dir = new File(getCacheDir(), "photos");
                        dir.mkdirs();
                        File f = File.createTempFile("cap", ".jpg", dir);
                        cameraUri = FileProvider.getUriForFile(MainActivity.this,
                                getPackageName() + ".files", f);
                        Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                        i.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
                        i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                                | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivityForResult(i, REQ_FILE);
                    } else {
                        cameraUri = null;
                        startActivityForResult(params.createIntent(), REQ_FILE);
                    }
                } catch (Exception e) {
                    fileCallback = null;
                    cameraUri = null;
                    callback.onReceiveValue(null);
                    return false;
                }
                return true;
            }
        });

        web.addJavascriptInterface(new Bridge(), "Android");
        web.loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE && fileCallback != null) {
            Uri[] result = null;
            if (resultCode == RESULT_OK) {
                if (cameraUri != null) {
                    result = new Uri[]{cameraUri};
                } else {
                    result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
                }
            }
            fileCallback.onReceiveValue(result);
            fileCallback = null;
            cameraUri = null;
        }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.hzBack?window.hzBack():false)", value -> {
            if (!"true".equals(value)) {
                moveTaskToBack(true);
            }
        });
    }

    @Override
    protected void onDestroy() {
        stopSync();
        super.onDestroy();
    }

    // ------------------------------------------------------------------
    // Pont JavaScript <-> Android
    // ------------------------------------------------------------------
    private class Bridge {

        @JavascriptInterface
        public String appVersion() {
            return "1.0.0";
        }

        /** Enregistre un fichier dans Téléchargements/HorizCom. Retourne le chemin ou "ERR:...". */
        @JavascriptInterface
        public String saveFile(String name, String mime, String base64) {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                    v.put(MediaStore.Downloads.MIME_TYPE, mime);
                    v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/HorizCom");
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) return "ERR:insert";
                    try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                        if (os == null) return "ERR:stream";
                        os.write(bytes);
                    }
                } else {
                    File dir = new File(Environment.getExternalStoragePublicDirectory(
                            Environment.DIRECTORY_DOWNLOADS), "HorizCom");
                    if (!dir.exists() && !dir.mkdirs()) return "ERR:dossier";
                    try (FileOutputStream os = new FileOutputStream(new File(dir, name))) {
                        os.write(bytes);
                    }
                }
                return "Téléchargements/HorizCom/" + name;
            } catch (Exception e) {
                return "ERR:" + e.getMessage();
            }
        }

        /** Ouvre la feuille de partage Android (WhatsApp, Bluetooth, e-mail...). */
        @JavascriptInterface
        public String shareFile(String name, String mime, String base64) {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                File dir = new File(getCacheDir(), "share");
                dir.mkdirs();
                final File f = new File(dir, name);
                try (FileOutputStream os = new FileOutputStream(f)) {
                    os.write(bytes);
                }
                final String m = mime;
                runOnUiThread(() -> {
                    Uri uri = FileProvider.getUriForFile(MainActivity.this,
                            getPackageName() + ".files", f);
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType(m);
                    send.putExtra(Intent.EXTRA_STREAM, uri);
                    send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(send, "Partager"));
                });
                return "ok";
            } catch (Exception e) {
                return "ERR:" + e.getMessage();
            }
        }

        @JavascriptInterface
        public void toast(final String text) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, text, Toast.LENGTH_SHORT).show());
        }

        @JavascriptInterface
        public boolean syncAvailable() {
            return true;
        }

        @JavascriptInterface
        public void syncStart(String mode, String name) {
            pendingMode = mode;
            pendingName = name;
            runOnUiThread(MainActivity.this::askPermissionsThenStart);
        }

        @JavascriptInterface
        public void syncStop() {
            runOnUiThread(MainActivity.this::stopSync);
        }

        @JavascriptInterface
        public void syncSend(String endpointId, String text) {
            sendText(endpointId, text);
        }

        @JavascriptInterface
        public String syncRead(String handle) {
            synchronized (received) {
                String s = received.remove(handle);
                return s == null ? "" : s;
            }
        }
    }

    // ------------------------------------------------------------------
    // Synchronisation directe (Nearby Connections : Wi-Fi ou Bluetooth)
    // ------------------------------------------------------------------
    private void emit(JSONObject o) {
        final String js = "window.onSyncEvent&&window.onSyncEvent(" + o.toString() + ")";
        runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    private void emit(String type, String id, String name, String extra) {
        try {
            JSONObject o = new JSONObject();
            o.put("type", type);
            if (id != null) o.put("id", id);
            if (name != null) o.put("name", name);
            if (extra != null) o.put("extra", extra);
            emit(o);
        } catch (Exception ignored) {
        }
    }

    private String[] neededPermissions() {
        List<String> p = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 31) {
            p.add(Manifest.permission.BLUETOOTH_ADVERTISE);
            p.add(Manifest.permission.BLUETOOTH_CONNECT);
            p.add(Manifest.permission.BLUETOOTH_SCAN);
        }
        if (Build.VERSION.SDK_INT >= 33) {
            p.add(Manifest.permission.NEARBY_WIFI_DEVICES);
        }
        if (Build.VERSION.SDK_INT <= 32) {
            p.add(Manifest.permission.ACCESS_FINE_LOCATION);
        }
        return p.toArray(new String[0]);
    }

    private void askPermissionsThenStart() {
        List<String> missing = new ArrayList<>();
        for (String perm : neededPermissions()) {
            if (checkSelfPermission(perm) != PackageManager.PERMISSION_GRANTED) missing.add(perm);
        }
        if (missing.isEmpty()) {
            startSync(pendingMode, pendingName);
        } else {
            requestPermissions(missing.toArray(new String[0]), REQ_PERMS);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_PERMS) {
            boolean ok = grantResults.length > 0;
            for (int r : grantResults) {
                if (r != PackageManager.PERMISSION_GRANTED) ok = false;
            }
            if (ok) {
                startSync(pendingMode, pendingName);
            } else {
                emit("error", null, null, "Autorisations refusées : la synchronisation a besoin du Bluetooth et du Wi-Fi à proximité.");
            }
        }
    }

    /** Active le mode « Bluetooth seul » (basse consommation) quand la bibliothèque le permet. */
    private Object applyLowPower(Object builder, boolean low) {
        if (!low) return builder;
        try {
            Method m = builder.getClass().getMethod("setLowPower", boolean.class);
            m.invoke(builder, true);
        } catch (Throwable ignored) {
        }
        return builder;
    }

    private void startSync(String mode, String name) {
        stopSync();
        syncMode = mode == null ? "wifi" : mode;
        syncName = name == null || name.isEmpty() ? "HorizCom" : name;
        nearby = Nearby.getConnectionsClient(this);
        boolean low = "bluetooth".equals(syncMode);
        try {
            AdvertisingOptions.Builder ab = new AdvertisingOptions.Builder().setStrategy(Strategy.P2P_CLUSTER);
            applyLowPower(ab, low);
            nearby.startAdvertising(syncName, SERVICE_ID, lifecycle, ab.build())
                    .addOnFailureListener(e -> emit("error", null, null, "Annonce impossible : " + e.getMessage()));
            DiscoveryOptions.Builder db = new DiscoveryOptions.Builder().setStrategy(Strategy.P2P_CLUSTER);
            applyLowPower(db, low);
            nearby.startDiscovery(SERVICE_ID, discovery, db.build())
                    .addOnFailureListener(e -> emit("error", null, null, "Recherche impossible : " + e.getMessage()));
            emit("state", null, null, "Recherche des téléphones à proximité…");
        } catch (Exception e) {
            emit("error", null, null, "Erreur : " + e.getMessage());
        }
    }

    private void stopSync() {
        if (nearby != null) {
            try {
                nearby.stopAdvertising();
                nearby.stopDiscovery();
                nearby.stopAllEndpoints();
            } catch (Exception ignored) {
            }
        }
        endpointNames.clear();
        requested.clear();
        incoming.clear();
        payloadOwner.clear();
    }

    private final EndpointDiscoveryCallback discovery = new EndpointDiscoveryCallback() {
        @Override
        public void onEndpointFound(String endpointId, DiscoveredEndpointInfo info) {
            endpointNames.put(endpointId, info.getEndpointName());
            emit("peer-found", endpointId, info.getEndpointName(), null);
            // Un seul des deux téléphones lance la demande, pour éviter les collisions.
            if (syncName.compareTo(info.getEndpointName()) <= 0 && requested.add(endpointId)) {
                nearby.requestConnection(syncName, endpointId, lifecycle)
                        .addOnFailureListener(e -> {
                            requested.remove(endpointId);
                            emit("failed", endpointId, info.getEndpointName(), e.getMessage());
                        });
            }
        }

        @Override
        public void onEndpointLost(String endpointId) {
            emit("peer-lost", endpointId, endpointNames.get(endpointId), null);
        }
    };

    private final ConnectionLifecycleCallback lifecycle = new ConnectionLifecycleCallback() {
        @Override
        public void onConnectionInitiated(String endpointId, ConnectionInfo info) {
            endpointNames.put(endpointId, info.getEndpointName());
            emit("connecting", endpointId, info.getEndpointName(), null);
            nearby.acceptConnection(endpointId, payloads);
        }

        @Override
        public void onConnectionResult(String endpointId, ConnectionResolution result) {
            if (result.getStatus().isSuccess()) {
                emit("connected", endpointId, endpointNames.get(endpointId), null);
            } else {
                requested.remove(endpointId);
                emit("failed", endpointId, endpointNames.get(endpointId), "Connexion refusée");
            }
        }

        @Override
        public void onDisconnected(String endpointId) {
            requested.remove(endpointId);
            emit("disconnected", endpointId, endpointNames.get(endpointId), null);
        }
    };

    private final PayloadCallback payloads = new PayloadCallback() {
        @Override
        public void onPayloadReceived(String endpointId, Payload payload) {
            if (payload.getType() == Payload.Type.FILE) {
                incoming.put(payload.getId(), payload);
                payloadOwner.put(payload.getId(), endpointId);
            }
        }

        @Override
        public void onPayloadTransferUpdate(String endpointId, PayloadTransferUpdate update) {
            long total = update.getTotalBytes();
            if (total > 0) {
                int pct = (int) (update.getBytesTransferred() * 100L / total);
                try {
                    JSONObject o = new JSONObject();
                    o.put("type", "progress");
                    o.put("id", endpointId);
                    o.put("pct", pct);
                    o.put("incoming", incoming.containsKey(update.getPayloadId()));
                    emit(o);
                } catch (Exception ignored) {
                }
            }
            if (update.getStatus() == PayloadTransferUpdate.Status.SUCCESS) {
                Payload p = incoming.remove(update.getPayloadId());
                if (p != null) {
                    try {
                        ParcelFileDescriptor pfd = p.asFile().asParcelFileDescriptor();
                        ByteArrayOutputStream bos = new ByteArrayOutputStream();
                        try (InputStream in = new FileInputStream(pfd.getFileDescriptor())) {
                            byte[] buf = new byte[65536];
                            int n;
                            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
                        }
                        pfd.close();
                        String handle = "h" + (++handleCounter);
                        synchronized (received) {
                            received.put(handle, new String(bos.toByteArray(), StandardCharsets.UTF_8));
                        }
                        JSONObject o = new JSONObject();
                        o.put("type", "received");
                        o.put("id", endpointId);
                        o.put("handle", handle);
                        emit(o);
                    } catch (Exception e) {
                        emit("error", endpointId, null, "Lecture impossible : " + e.getMessage());
                    }
                } else {
                    emit("sent", endpointId, null, null);
                }
            } else if (update.getStatus() == PayloadTransferUpdate.Status.FAILURE) {
                emit("error", endpointId, null, "Le transfert a échoué");
            }
        }
    };

    private void sendText(String endpointId, String text) {
        try {
            if (nearby == null) return;
            File dir = new File(getCacheDir(), "share");
            dir.mkdirs();
            File f = File.createTempFile("sync", ".json", dir);
            try (FileOutputStream os = new FileOutputStream(f)) {
                os.write(text.getBytes(StandardCharsets.UTF_8));
            }
            Payload p = Payload.fromFile(f);
            nearby.sendPayload(endpointId, p);
        } catch (Exception e) {
            emit("error", endpointId, null, "Envoi impossible : " + e.getMessage());
        }
    }
}
