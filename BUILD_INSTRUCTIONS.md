
# Civil Class Hub - Build Manual

This guide explains how to compile your application for Android (APK) and Windows (EXE).

## 1. Prerequisites

Ensure you have installed the project dependencies:
```bash
npm install
```

---

## 2. Icons & Splash Screens (Crucial)

To ensure your app icon and splash screen are synchronized across Android and iOS:

1.  **Source Images:**
    Ensure your master images are in the `assets/` folder:
    - `assets/icon.svg` (or .png)
    - `assets/splash.svg` (or .png)
    - `assets/splash-dark.svg` (or .png)

2.  **Generate Native Assets:**
    Run this command to automatically crop and resize icons for all platforms:
    ```bash
    npm run generate-assets
    ```
    *This uses `@capacitor/assets` to update `android/app/src/main/res`.*

---

## 3. Syncing Code

Before building *any* native platform, you must build the web assets and sync them to the native folders.

**Run this command every time you make changes to the React code:**

```bash
# 1. Build the React App (outputs to /dist)
npm run build

# 2. Sync assets to Android and Electron folders
npx cap sync
```

---

## 4. Building for Android (APK)

**Requirements:**
- Android Studio (Latest version)
- Java JDK 17 or 11

**Steps:**

1.  **Open Android Studio:**
    ```bash
    npx cap open android
    ```
    This will launch Android Studio with your project loaded.

2.  **Wait for Gradle Sync:**
    Let Android Studio finish indexing and syncing Gradle files (bottom status bar).

3.  **Build Signed APK (For Production):**
    - Go to **Build** > **Generate Signed Bundle / APK**.
    - Select **APK**.
    - Create a new Key Store (keep this safe! You need it to update the app later).
    - Select `release` build variant.
    - Click **Finish**.

4.  **Locate APK:**
    - Android Studio will pop up a notification "APK(s) generated successfully".
    - Click "locate". The file `app-release.apk` is your installer.

**Troubleshooting Android:**
- *Cleartext Error:* If network requests fail, ensure `android:usesCleartextTraffic="true"` is in `android/app/src/main/AndroidManifest.xml` (though we are using HTTPS, so it should be fine).
- *Permissions:* Check `metadata.json` or `AndroidManifest.xml` if camera/location doesn't work.

---

## 5. Building for Windows Desktop (EXE)

**Requirements:**
- Node.js installed.

**Steps:**

1.  **Run Build Command:**
    ```bash
    npm run electron:build
    ```

2.  **Wait:**
    This command will:
    - Run `vite build` to create the web `dist/` folder.
    - Use `electron-builder` to package the app.

3.  **Locate EXE:**
    - Go to the `electron-dist/` folder in your project root.
    - You will find an installer (e.g., `Civil Class Hub Setup 1.0.0.exe`).

**Testing Desktop Locally:**
To test without building the EXE:
```bash
npm run electron:dev
```

---

## 6. Offline & PWA

The app is pre-configured with a Service Worker (`sw.js`).
- On **Android/iOS**, it uses Capacitor to intercept requests or the browser cache.
- On **Desktop/Web**, the Service Worker caches the "App Shell" so it loads instantly even without internet.

**Note:** For the offline `submissions` queue to work, the user must re-open the app when they have internet. The app automatically checks for pending submissions in the background.
