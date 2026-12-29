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
pwsh tools/android-key.ps1
```

It asks for a password, makes `chatukcha.jks` in your home folder, and writes `android/keystore.properties`. Git ignores both.

## Build a release

Raise `version` in `package.json`, then:

```powershell
pnpm build:android
cd android
.\gradlew assembleRelease
```

The result is `android/app/build/outputs/apk/release/app-release.apk`. Without `keystore.properties` the file is called `app-release-unsigned.apk`, and tablets refuse to install it.

Build releases from a fresh clone, so nothing private from a working folder ends up inside.

## Send it to friends

1. Make a GitHub release and attach the APK under the name `cha-tuk-chak.apk`.
2. Put the same version in `public/android/version.json` and publish the website.

Friends get one link that never changes: <https://zneb21.github.io/chatukcha/android/>. Apps that are already installed read `version.json` and show the update sign. The website and the iPad version do not depend on any of this.

## Install it on a tablet

Open the APK on the tablet and allow installs from that app when Android asks. Or connect the tablet by cable, with USB debugging on:

```powershell
& "$env:ANDROID_HOME\platform-tools\adb.exe" install -r app\build\outputs\apk\release\app-release.apk
```

Saves in the app and saves in the browser are separate. Use **Save a backup** and **Use a backup** on the shops screen to move a shop from one to the other.
