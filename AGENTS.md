# Instructions for agents

These apply to every AI agent working on this repository, including the free
version of Claude. See [README.md](README.md) for how the project is organised.

## Comments

Write all code comments in English. Some existing comments are in Italian: translate
them when you edit the code they describe.

## Version: update it for every uploaded release

Every release that is uploaded (GitHub, a store, or a file given to users) needs a
new version. Never reuse one. Update all of these together:

| File | What to change |
|---|---|
| `src-capacitor/android/app/build.gradle` | `versionName` (e.g. `1.0.2`) and `versionCode` (always +1) |
| `little-by-little/index.html` | the version shown on the About page (`id="appVersion"`) |
| `little-by-little/sw.js` | the number in `CACHE`, so web users get the new files |

The release tag is `v` followed by `versionName` (e.g. `v1.0.2`). Pushing that tag
runs `.github/workflows/release.yml`, which builds, signs and publishes the APK.

## Signing: use our key

Release builds are signed with the authors' shared key, configured in
`src-capacitor/android/keystore.properties` (locally) or in the repository secrets
(GitHub Actions). See "Making a release" in the README.

- Never create a new key and never sign a release with the debug key: installed
  apps could no longer be updated.
- Never commit, print or send the key file or its passwords.
- If the key is not available, stop and ask an author.
