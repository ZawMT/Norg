# Running on Android

How to run and try the app on an Android emulator or phone. Run all commands in `app/`. For the browser, see [05_running_local.md](05_running_local.md).

## How it works

A Capacitor app is the web app (`dist/`) bundled inside an Android app and shown in **Android System WebView**. On Android, the database is native SQLite instead of the browser's IndexedDB. See "How Capacitor works" in [01_stack.md](01_stack.md).

## What you need

- **Android Studio.** It includes the Android SDK and **JDK 21**, which the build needs.
- A device to run on, either:
  - an **emulator**: in Android Studio, open **Device Manager** and create a virtual device, or
  - **your phone**: turn on **Developer options** and **USB debugging**, then connect it by USB cable and allow the computer when the phone asks.

## Run the app

```sh
cd app
npm install     # first time only
npm run android
```

`npm run android` does three steps:

1. `npm run build`: type check and build the web app into `dist/`.
2. `cap sync android`: copy `dist/` and the plugins into the Android project in `android/`.
3. `cap open android`: open the Android project in Android Studio.

In Android Studio, wait for the Gradle sync to finish, pick your device at the top, and press **Run ▶**.

## After changing code

There's **no live reload** on Android. After each change:

1. Run `npm run android` again (or `npm run build && npx cap sync android` if Android Studio is already open).
2. Press **Run ▶** in Android Studio again.

If you skip `cap sync`, the app on the device still runs the old code.

## Where the data is saved

Notes are saved in a SQLite database inside the app's own storage on the device. They survive closing and reopening the app, and reinstalling with **Run ▶**.

- Data on Android is **separate** from the data in the browser.
- **To start with an empty app:** on the device, **Settings → Apps → Norg → Storage → Clear storage**, or uninstall the app.

## Trying it out

- **Debugging:** while the app runs, open `chrome://inspect` in Chrome on your Mac and click **inspect** under the app's WebView. You get the same DevTools as in the browser: Console, Network and so on.
- **Android logs:** the **Logcat** panel in Android Studio shows native errors, for example from the SQLite plugin.
- **Things to check that the browser can't show:** the phone's back button, the on-screen keyboard covering inputs, screen rotation, and the app working with no internet connection.

## Building from a terminal

Building without Android Studio needs `JAVA_HOME` pointed at a JDK 21. On macOS, use the one in Android Studio:

```sh
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
cd android
./gradlew assembleDebug    # builds the APK into android/app/build/outputs/apk/debug/
```

## Common problems

| Problem | Likely cause |
|---|---|
| The app shows old code | `cap sync android` wasn't run after `npm run build` |
| Gradle error about the Java version | The build isn't using JDK 21. Build from Android Studio, or set `JAVA_HOME` as above. |
| The device isn't listed | The emulator isn't started, or USB debugging isn't allowed on the phone |
| White screen on start | Open `chrome://inspect` and check the Console for errors |

## Check your setup

Run these in a terminal to check that everything the Android build needs is in place.

| Check | Command | Good result |
|---|---|---|
| Android Studio is installed | `ls -d "/Applications/Android Studio.app"` | The path prints back |
| Android Studio's JDK is 21 | `"/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/java" -version` | `openjdk version "21..."` |
| The terminal's JDK is 21 (only for `./gradlew`) | `java -version` and `echo $JAVA_HOME` | `openjdk version "21..."` |
| The Android SDK is found | `echo $ANDROID_HOME` | A folder path, such as `~/Library/Android/sdk` (the default) |
| The SDK version the project needs | `grep Sdk app/android/variables.gradle` | Shows `compileSdkVersion`, for example `37` |
| That SDK version is installed | `ls $ANDROID_HOME/platforms` | Includes a matching `android-37...` folder |
| An emulator exists | `$ANDROID_HOME/emulator/emulator -list-avds` | At least one name |
| A device is connected or running | `adb devices` | A line ending in `device`, such as `emulator-5554  device` |

**Android Studio and the terminal can use different JDKs.** Pressing **Run ▶** uses Android Studio's own JDK 21, so it works even if the terminal still uses an older Java. Only terminal builds (`./gradlew`) need `JAVA_HOME` set (see [Building from a terminal](#building-from-a-terminal)). To make the change permanent, update the `JAVA_HOME` line in `~/.zshrc`.

**Fixing a missing part in Android Studio:**
- **SDK location and versions:** **Settings → Languages & Frameworks → Android SDK**. Tick the missing Android version under **SDK Platforms** and apply.
- **Gradle's JDK:** **Settings → Build, Execution, Deployment → Build Tools → Gradle → Gradle JDK**.
- **Emulators:** **Device Manager → Create Virtual Device**.

**Other results:**
- `adb devices` showing `unauthorized`: unlock the phone and accept the USB debugging prompt.
- `adb devices` showing nothing: start an emulator, or check the USB cable and USB debugging.
- `ANDROID_HOME` empty: Android Studio still builds, because it writes the SDK path into `android/local.properties`. Set `ANDROID_HOME` in `~/.zshrc` to use `adb` and `./gradlew` from the terminal.
