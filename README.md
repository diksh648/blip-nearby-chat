# Blip — nearby chat

Blip is a mobile app for chatting with people nearby. You can make an account, see nearby people on a radar, send a chat request, accept requests, and chat with text, images and voice notes.

## Download the Android APK

1. Open the [latest release](https://github.com/diksh648/blip-nearby-chat/releases/latest).
2. Download `Blip-1.0.0.apk`.
3. On your Android phone (Android 8.0 or newer), open the file. If Android asks, allow "Install unknown apps" for your browser or file manager.

The APK is a debug build, signed with the Android debug key. It is fine for testing and sharing. A Play Store release needs its own signing key.

## What is simulated

This version cannot do real Bluetooth discovery. In the app:

- 5 nearby people are simulated.
- A sent request is accepted automatically after about 2 seconds.
- Simulated people send replies.

Real Bluetooth discovery needs a native Android Bluetooth layer.

## Run the web app

```bash
npm install
npm run dev
```

Open `http://localhost:3001`.

## Build the web app

```bash
npm run build
```

The web app is a PWA. It also opens offline after the first load.

## Build the Android app

The Android project is in `android/` and uses Capacitor.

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

- `src/` — React app (screens, state, storage).
- `public/` — manifest, offline service worker, and generated icons.
- `scripts/make_assets.py` — draws the PWA icons, Android launcher icons and splash screens.
- `android/` — Capacitor Android project.
- `.github/workflows/` — GitHub Actions workflow that builds and publishes the APK.
