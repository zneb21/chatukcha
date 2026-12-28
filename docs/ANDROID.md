# The Android app

The APK is the same game as the website, packed with [Capacitor](https://capacitorjs.com). It is only needed on tablets where installing from Chrome is not an option.

## Build a test version

You need Node 24, pnpm 10, a Java 21 runtime and the Android SDK. Android Studio brings the last two. On Windows, in PowerShell:

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
pnpm install
pnpm build:android
cd android
.\gradlew assembleDebug
```

The result is `android/app/build/outputs/apk/debug/app-debug.apk`. The first build downloads Gradle and may add missing SDK parts.

## Make the signing key, once

Android only installs an update when it is signed with the same key as the version before it. If the key is lost, players have to uninstall the game, and their saves go with it. So make the key once, keep a copy somewhere safe, and never put it in Git.

```powershell
& "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -v -keystore "$HOME\chatukcha.jks" -alias chatukcha -keyalg RSA -keysize 4096 -validity 10000
```

It asks for a password. Then create `android/keystore.properties`, which Git ignores:

```properties
storeFile=C:/Users/you/chatukcha.jks
storePassword=your password
keyAlias=chatukcha
keyPassword=your password
```

## Build a release

Raise `versionCode` and `versionName` in `android/app/build.gradle`, then:

```powershell
pnpm build:android
cd android
.\gradlew assembleRelease
```

The result is `android/app/build/outputs/apk/release/app-release.apk`. Without `keystore.properties` the file is called `app-release-unsigned.apk`, and tablets refuse to install it.

Build releases from a fresh clone, so nothing private from a working folder ends up inside.

## Install it on a tablet

Open the APK on the tablet and allow installs from that app when Android asks. Or connect the tablet by cable, with USB debugging on:

```powershell
& "$env:ANDROID_HOME\platform-tools\adb.exe" install -r app\build\outputs\apk\release\app-release.apk
```

Saves in the app and saves in the browser are separate. Use **Save a backup** and **Use a backup** on the shops screen to move a shop from one to the other.
