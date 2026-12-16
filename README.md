# Blip — nearby chat

Blip is a mobile app for chatting with real people nearby. You make an account, see nearby Blip phones on a radar, send a chat request, accept requests, and chat with text, images and voice notes. It uses your phone's Bluetooth directly. No internet, Wi-Fi, server or chatbot is used.

## Download the Android APK

1. Open the [latest release](https://github.com/diksh648/blip-nearby-chat/releases/latest).
2. Download `Blip-1.0.0.apk`.
3. On your Android phone (Android 8.0 or newer), open the file. If Android asks, allow "Install unknown apps" for your browser or file manager.

The APK is a debug build, signed with the Android debug key. It is fine for testing and sharing. A Play Store release needs its own signing key.

## How nearby chat works

- Both phones need Android 8.0 or newer, the Blip app open, and Bluetooth on.
- Both phones need to be within about 10 metres.
- When a phone opens the radar for the first time, Android asks to allow nearby devices and to make the phone visible. Tap Allow on both phones.
- On Android 11 and older, Bluetooth scanning needs the location permission and location turned on. Blip does not use your location for anything else.
- Blip changes your phone's Bluetooth name to `blip:<your name>` while the radar is on, so other Blip phones can list you. It changes the name back when you turn Bluetooth off in the app.
- Found phones appear on the radar with a distance estimate from the Bluetooth signal. Tap a phone to send a request. The other person gets a notification and can accept or decline.
- After they accept, the chat opens. Text, photos and voice notes are sent directly over Bluetooth. Each message shows "Not sent" if the other phone cannot be reached.
- In a normal web browser, nearby phones cannot be found. The web preview only shows the screens.

## Run the web app

```bash
npm install
npm run dev
```

Open `http://localhost:3001`. The web version cannot use Bluetooth; use the Android app for real nearby chat.

## Build the web app

```bash
npm run build
```

The web app is a PWA. It also opens offline after the first load.

## Build the Android app

The Android project is in `android/` and uses Capacitor. The native Bluetooth code is in `android/app/src/main/java/com/blip/nearbychat/BluetoothChatPlugin.java`.

The easiest way is to push to `main`. The [Build Android APK](.github/workflows/android-apk.yml) workflow then builds the APK and attaches it to the `v1.0.0` release.

To build on your computer you need Node.js 24, JDK 21, Gradle 9.8.2, Android SDK 37, and Python 3 with Pillow.

```bash
pip install pillow
python scripts/make_assets.py   # draws icons and splash screens
npm install
npm run build
npx cap sync android
cd android && gradle assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. You can also open the `android/` folder in Android Studio.

## Project layout

- `src/` — React app (screens, state, storage) and `src/bluetooth.ts` (bridge to the native Bluetooth code).
- `public/` — manifest, offline service worker, and generated icons.
- `scripts/make_assets.py` — draws the PWA icons, Android launcher icons and splash screens.
- `android/` — Capacitor Android project with the native Bluetooth plugin.
- `.github/workflows/` — GitHub Actions workflow that builds and publishes the APK.
