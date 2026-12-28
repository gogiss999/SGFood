# SGFood Android

SGFood Android is built from the existing React/Vite application using Capacitor.
It uses the same Supabase project and Cloudflare-backed services as the web/PWA
client; it does not create a second user database or a separate chat.

## Build APK

The GitHub Actions workflow `.github/workflows/android-apk.yml` builds a
debug APK on pushes to `android/**` branches or by manual workflow dispatch.

The generated artifact is named `SGFood-Android-debug`. Download the APK from
the completed workflow run's Artifacts section.

## Application identity

- Android application ID: `com.sgfood.app`
- App name: `SGFood`
- Web bundle: `dist`
- Capacitor Android bridge: version 7

## Important

The debug APK is for private testing and is signed with the Android debug key
created by the build environment. A stable release keystore must be created
and safely backed up before distributing upgrade builds to multiple devices.
Never commit keystores, passwords, Supabase service-role keys, or Cloudflare
tokens to this repository.

The existing browser client stores nutrition and personal tracking state in
IndexedDB. That local data is not automatically synchronized by wrapping the
web app in Android. Cross-device synchronization for those personal modules
must be implemented separately with authenticated Supabase tables and RLS.
