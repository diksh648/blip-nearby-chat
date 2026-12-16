package com.blip.nearbychat;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Real phone-to-phone Bluetooth chat.
 *
 * Every phone listens on a private RFCOMM service. Nearby Blip phones are found with normal
 * Bluetooth discovery. When a phone changes its Bluetooth name to "blip:<name>", other Blip
 * phones can show it on the radar. Requests, accepts and messages are sent as small JSON frames
 * over a direct Bluetooth socket, so no internet or Wi-Fi is used.
 */
@CapacitorPlugin(
    name = "BluetoothChat",
    permissions = {
        @Permission(
            alias = "nearby31",
            strings = {
                Manifest.permission.BLUETOOTH_SCAN,
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_ADVERTISE
            }
        ),
        @Permission(
            alias = "location30",
            strings = {
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.BLUETOOTH,
                Manifest.permission.BLUETOOTH_ADMIN
            }
        )
    }
)
public class BluetoothChatPlugin extends Plugin {

    private static final UUID APP_UUID = UUID.fromString("7b6c2f0e-4a7d-4d1e-9a53-0f4f2e0c8b21");
    private static final String NAME_PREFIX = "blip:";
    private static final int MAX_FRAME = 12 * 1024 * 1024;
    private static final String PREFS = "blip_bt_prefs";

    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService pool = Executors.newCachedThreadPool();
    private final Map<String, Long> lastSeen = new HashMap<>();
    private final Map<String, Integer> lastSignal = new HashMap<>();

    private BluetoothAdapter adapter;
    private volatile boolean watching = false;
    private volatile boolean resumed = true;
    private volatile boolean discovering = false;
    private volatile boolean serverRunning = false;
    private volatile BluetoothServerSocket serverSocket;

    private String myName = "Blip user";
    private String myHandle = "";
    private String myBio = "";
    private String myColor = "#ff8a6a";
    private JSONArray myInterests = new JSONArray();

    private final BroadcastReceiver btReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (intent == null || intent.getAction() == null) return;
            String action = intent.getAction();
            if (BluetoothAdapter.ACTION_STATE_CHANGED.equals(action)) {
                int state = intent.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR);
                boolean on = state == BluetoothAdapter.STATE_ON;
                JSObject data = new JSObject();
                data.put("on", on);
                notifyMain("bluetoothState", data);
                if (on && watching && resumed && adapter != null && adapter.isEnabled()) {
                    ensureServer();
                    startDiscoverLoop();
                }
            } else if (BluetoothDevice.ACTION_FOUND.equals(action)) {
                BluetoothDevice device;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    device = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE, BluetoothDevice.class);
                } else {
                    device = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
                }
                if (device == null) return;
                int rssi = intent.getShortExtra(BluetoothDevice.EXTRA_RSSI, (short) -70);
                handleFound(device, rssi);
            } else if (BluetoothAdapter.ACTION_DISCOVERY_FINISHED.equals(action)) {
                discovering = false;
                if (watching && resumed) {
                    main.postDelayed(BluetoothChatPlugin.this::safeStartDiscovery, 1200);
                }
            }
        }
    };

    @Override
    public void load() {
        BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        adapter = manager != null ? manager.getAdapter() : null;
        IntentFilter filter = new IntentFilter();
        filter.addAction(BluetoothAdapter.ACTION_STATE_CHANGED);
        filter.addAction(BluetoothDevice.ACTION_FOUND);
        filter.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED);
        try {
            ContextCompat.registerReceiver(getContext(), btReceiver, filter, ContextCompat.RECEIVER_EXPORTED);
        } catch (Exception ignored) {
            // The radar will still work for phones that find us first.
        }
    }

    @Override
    protected void handleOnPause() {
        resumed = false;
        try {
            if (adapter != null && adapter.isEnabled() && adapter.isDiscovering()) {
                adapter.cancelDiscovery();
            }
        } catch (Exception ignored) {}
        discovering = false;
    }

    @Override
    protected void handleOnResume() {
        resumed = true;
        if (!watching || adapter == null) return;
        try {
            if (adapter.isEnabled()) {
                requestDiscoverable();
                ensureServer();
                startDiscoverLoop();
            }
        } catch (Exception ignored) {}
    }

    @Override
    protected void handleOnDestroy() {
        watching = false;
        stopServer();
        try {
            getContext().unregisterReceiver(btReceiver);
        } catch (Exception ignored) {}
        try {
            if (adapter != null && adapter.isEnabled() && adapter.isDiscovering()) {
                adapter.cancelDiscovery();
            }
        } catch (Exception ignored) {}
        pool.shutdownNow();
    }

    // ---------------------------------------------------------------- JS methods

    @PluginMethod
    public void startRadar(PluginCall call) {
        if (adapter == null) {
            call.reject("This phone has no Bluetooth.", "NO_BLUETOOTH");
            return;
        }
        if (!hasAllPermissions()) {
            requestPermissionForAlias(neededAlias(), call, "onRadarPermissions");
            return;
        }
        continueStart(call);
    }

    @PermissionCallback
    private void onRadarPermissions(PluginCall call) {
        if (call == null) return;
        if (!hasAllPermissions()) {
            call.reject("Allow Nearby devices (Bluetooth) so Blip can find people near you.", "PERMISSION_DENIED");
            return;
        }
        continueStart(call);
    }

    @PluginMethod
    public void stopRadar(PluginCall call) {
        watching = false;
        discovering = false;
        stopServer();
        try {
            if (adapter != null && adapter.isEnabled()) adapter.cancelDiscovery();
        } catch (Exception ignored) {}
        restoreAdapterName();
        lastSeen.clear();
        lastSignal.clear();
        call.resolve();
    }

    @PluginMethod
    public void sendRequest(PluginCall call) {
        sendSimple(call, "request");
    }

    @PluginMethod
    public void acceptRequest(PluginCall call) {
        sendSimple(call, "accept");
    }

    @PluginMethod
    public void declineRequest(PluginCall call) {
        sendSimple(call, "decline");
    }

    @PluginMethod
    public void sendMessage(PluginCall call) {
        String mac = call.getString("mac");
        if (mac == null || mac.isEmpty()) {
            call.reject("Missing phone address.");
            return;
        }
        try {
            JSONObject frame = new JSONObject();
            frame.put("type", "message");
            frame.put("from", profileJson());
            frame.put("id", call.getString("id", UUID.randomUUID().toString()));
            frame.put("kind", call.getString("kind", "text"));
            String text = call.getString("text");
            if (text != null) frame.put("text", text);
            String media = call.getString("media");
            if (media != null) frame.put("media", media);
            Double duration = call.getDouble("duration");
            if (duration != null) frame.put("duration", duration);
            Long createdAt = call.getLong("createdAt");
            frame.put("createdAt", createdAt != null ? createdAt : System.currentTimeMillis());
            sendFrame(mac, frame, call);
        } catch (Exception e) {
            call.reject("Could not send the message.");
        }
    }

    // ---------------------------------------------------------------- Radar

    private String neededAlias() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? "nearby31" : "location30";
    }

    private boolean hasAllPermissions() {
        return getPermissionState(neededAlias()) == PermissionState.GRANTED;
    }

    @SuppressLint("MissingPermission")
    private void requestEnable() {
        Activity activity = getActivity();
        if (activity == null) return;
        try {
            activity.startActivity(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE));
        } catch (Exception ignored) {}
    }

    private void requestDiscoverable() {
        try {
            if (adapter == null || adapter.getScanMode() == BluetoothAdapter.SCAN_MODE_CONNECTABLE_DISCOVERABLE) return;
        } catch (Exception ignored) {
            return;
        }
        Activity activity = getActivity();
        if (activity == null) return;
        try {
            Intent intent = new Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE);
            intent.putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, 3600);
            activity.startActivity(intent);
        } catch (Exception ignored) {}
    }

    @SuppressLint("MissingPermission")
    private void applyAdapterName() {
        try {
            String current = adapter.getName();
            SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            if (!prefs.contains("original_name") && current != null && !current.toLowerCase(Locale.US).startsWith(NAME_PREFIX)) {
                prefs.edit().putString("original_name", current).apply();
            }
            String shortName = myName.replace("|", " ").replace("\n", " ").trim();
            if (shortName.isEmpty()) shortName = "user";
            if (shortName.length() > 20) shortName = shortName.substring(0, 20);
            String wanted = NAME_PREFIX + shortName;
            if (!wanted.equals(current)) adapter.setName(wanted);
        } catch (Exception ignored) {}
    }

    @SuppressLint("MissingPermission")
    private void restoreAdapterName() {
        try {
            SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String original = prefs.getString("original_name", null);
            if (original == null || adapter == null || !adapter.isEnabled()) return;
            String current = adapter.getName();
            if (current != null && current.toLowerCase(Locale.US).startsWith(NAME_PREFIX)) {
                adapter.setName(original);
            }
        } catch (Exception ignored) {}
    }

    private void continueStart(PluginCall call) {
        String name = call.getString("name", "Blip user");
        myName = name == null || name.trim().isEmpty() ? "Blip user" : name.trim();
        myHandle = call.getString("handle", "");
        myBio = call.getString("bio", "");
        myColor = call.getString("color", "#ff8a6a");
        JSArray interests = call.getArray("interests");
        myInterests = interests != null ? interests : new JSONArray();

        if (!adapter.isEnabled()) {
            requestEnable();
            call.reject("Bluetooth is off. Turn it on to find people nearby.", "BLUETOOTH_OFF");
            return;
        }
        watching = true;
        applyAdapterName();
        requestDiscoverable();
        ensureServer();
        startDiscoverLoop();
        call.resolve();
    }

    private void startDiscoverLoop() {
        if (!watching || !resumed || discovering) return;
        safeStartDiscovery();
    }

    @SuppressLint("MissingPermission")
    private void safeStartDiscovery() {
        if (!watching || !resumed || adapter == null) return;
        try {
            if (!adapter.isEnabled()) return;
            if (adapter.isDiscovering()) {
                discovering = true;
                return;
            }
            discovering = adapter.startDiscovery();
            if (!discovering) {
                main.postDelayed(this::safeStartDiscovery, 2500);
            }
        } catch (Exception ignored) {
            discovering = false;
            main.postDelayed(this::safeStartDiscovery, 2500);
        }
    }

    @SuppressLint("MissingPermission")
    private void handleFound(BluetoothDevice device, int rssi) {
        if (!hasAllPermissions()) return;
        String name;
        String address;
        try {
            name = device.getName();
            address = device.getAddress();
        } catch (SecurityException e) {
            return;
        }
        if (name == null || address == null) return;
        if (!name.toLowerCase(Locale.US).startsWith(NAME_PREFIX)) return;
        String display = name.substring(NAME_PREFIX.length()).trim();
        if (display.isEmpty()) display = "Blip user";

        long now = System.currentTimeMillis();
        Long seenAt = lastSeen.get(address);
        Integer seenRssi = lastSignal.get(address);
        if (seenAt != null && seenRssi != null && now - seenAt < 2500 && Math.abs(seenRssi - rssi) < 5) return;
        lastSeen.put(address, now);
        lastSignal.put(address, rssi);

        double meters = Math.pow(10.0, ((-59.0 - rssi) / 20.0));
        double distance = Math.max(1.0, Math.min(100.0, Math.round(meters)));

        JSObject data = new JSObject();
        data.put("mac", address);
        data.put("name", display);
        data.put("rssi", rssi);
        data.put("distance", distance);
        notifyMain("device", data);
    }

    // ---------------------------------------------------------------- Server

    @SuppressLint("MissingPermission")
    private synchronized void ensureServer() {
        if (serverRunning || adapter == null) return;
        serverRunning = true;
        pool.execute(() -> {
            BluetoothServerSocket ss = null;
            try {
                ss = adapter.listenUsingRfcommWithServiceRecord("Blip", APP_UUID);
                serverSocket = ss;
                while (serverRunning) {
                    BluetoothSocket socket;
                    try {
                        socket = ss.accept();
                    } catch (IOException e) {
                        break;
                    }
                    if (socket == null) continue;
                    pool.execute(() -> handleSocket(socket));
                }
            } catch (Exception ignored) {
                // Listening can fail while Bluetooth is turning off. We retry below.
            } finally {
                try {
                    if (ss != null) ss.close();
                } catch (IOException ignored) {}
                serverSocket = null;
                serverRunning = false;
                if (watching && adapter != null) {
                    try {
                        if (adapter.isEnabled()) main.postDelayed(BluetoothChatPlugin.this::ensureServer, 2000);
                    } catch (Exception ignored) {}
                }
            }
        });
    }

    private synchronized void stopServer() {
        serverRunning = false;
        BluetoothServerSocket ss = serverSocket;
        serverSocket = null;
        if (ss != null) {
            try {
                ss.close();
            } catch (IOException ignored) {}
        }
    }

    private void handleSocket(BluetoothSocket socket) {
        String remoteMac = "";
        try {
            remoteMac = socket.getRemoteDevice().getAddress();
        } catch (Exception ignored) {}
        try (BluetoothSocket s = socket) {
            DataInputStream in = new DataInputStream(s.getInputStream());
            while (true) {
                int length;
                try {
                    length = in.readInt();
                } catch (EOFException eof) {
                    break;
                }
                if (length <= 0 || length > MAX_FRAME) break;
                byte[] buf = new byte[length];
                in.readFully(buf);
                JSONObject frame = new JSONObject(new String(buf, StandardCharsets.UTF_8));
                deliverFrame(frame, remoteMac);
            }
        } catch (Exception ignored) {
            // The other phone closed the socket, or the frame was bad.
        }
    }

    private void deliverFrame(JSONObject frame, String remoteMac) {
        try {
            JSObject data = new JSObject();
            data.put("type", frame.optString("type", ""));
            data.put("fromMac", remoteMac);
            if (frame.has("id")) data.put("id", frame.optString("id", ""));
            if (frame.has("kind")) data.put("kind", frame.optString("kind", "text"));
            if (frame.has("text")) data.put("text", frame.optString("text", ""));
            if (frame.has("media")) data.put("media", frame.optString("media", ""));
            if (frame.has("duration")) data.put("duration", frame.optDouble("duration", 0));
            data.put("createdAt", frame.optLong("createdAt", System.currentTimeMillis()));
            JSONObject from = frame.optJSONObject("from");
            if (from != null) {
                data.put("name", from.optString("name", "Nearby phone"));
                data.put("handle", from.optString("handle", ""));
                data.put("bio", from.optString("bio", ""));
                data.put("color", from.optString("color", "#84c9ea"));
                JSONArray interests = from.optJSONArray("interests");
                data.put("interests", interests != null ? interests : new JSONArray());
            }
            notifyMain("frame", data);
        } catch (Exception ignored) {}
    }

    // ---------------------------------------------------------------- Client

    private JSONObject profileJson() {
        JSONObject from = new JSONObject();
        try {
            from.put("name", myName);
            from.put("handle", myHandle);
            from.put("bio", myBio);
            from.put("color", myColor);
            from.put("interests", myInterests);
        } catch (Exception ignored) {}
        return from;
    }

    private void sendSimple(PluginCall call, String type) {
        String mac = call.getString("mac");
        if (mac == null || mac.isEmpty()) {
            call.reject("Missing phone address.");
            return;
        }
        try {
            JSONObject frame = new JSONObject();
            frame.put("type", type);
            frame.put("from", profileJson());
            frame.put("createdAt", System.currentTimeMillis());
            sendFrame(mac, frame, call);
        } catch (Exception e) {
            call.reject("Could not send over Bluetooth.");
        }
    }

    @SuppressLint("MissingPermission")
    private void sendFrame(String mac, JSONObject frame, PluginCall call) {
        pool.execute(() -> {
            BluetoothSocket socket = null;
            try {
                if (adapter == null || !adapter.isEnabled()) throw new IOException("Bluetooth is off");
                BluetoothDevice device = adapter.getRemoteDevice(mac);
                try {
                    adapter.cancelDiscovery();
                } catch (Exception ignored) {}
                discovering = false;
                socket = device.createRfcommSocketToServiceRecord(APP_UUID);
                socket.connect();
                DataOutputStream out = new DataOutputStream(socket.getOutputStream());
                byte[] bytes = frame.toString().getBytes(StandardCharsets.UTF_8);
                out.writeInt(bytes.length);
                out.write(bytes);
                out.flush();
                try {
                    Thread.sleep(350);
                } catch (InterruptedException ignored) {}
                main.post(() -> {
                    if (call != null) call.resolve();
                });
            } catch (Exception e) {
                main.post(() -> {
                    if (call != null) {
                        call.reject("Could not reach that phone. Move closer, keep Bluetooth on, and make sure Blip is open on both phones.");
                    }
                });
            } finally {
                if (socket != null) {
                    try {
                        socket.close();
                    } catch (IOException ignored) {}
                }
                if (watching && resumed) {
                    main.postDelayed(BluetoothChatPlugin.this::safeStartDiscovery, 1200);
                }
            }
        });
    }

    private void notifyMain(String event, JSObject data) {
        main.post(() -> {
            try {
                notifyListeners(event, data);
            } catch (Exception ignored) {}
        });
    }
}
