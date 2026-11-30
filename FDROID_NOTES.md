# F-Droid / Mobile Conversion Notes — Little by Little

Planning notes only. Nothing described here has been implemented yet.

## Project summary
- Progressive Web App (PWA): plain HTML/CSS/JS, no framework, no build step, no backend.
- Files: `index.html`, `style.css`, `app.js` (~3,900 lines), `icons.js` (1.9 MB of base64 WebP images), `sw.js`, `manifest.webmanifest`.
- UI language: Italian.
- Data is local only: `localStorage` (key `beanflow_data_v1`) and IndexedDB (`little_by_little_photos`).

## Converting to Android / iOS
**Recommended: Capacitor** (WebView shell, one codebase, no rewrite).
Alternatives: TWA via Bubblewrap/PWABuilder (Android only, needs HTTPS hosting); Cordova (older); React Native/Flutter (full rewrite, not worth it).

### Plan
1. Add `package.json` with `@capacitor/core`, `cli`, `android`, `ios`.
2. `npx cap init`, set `webDir`.
3. `npx cap add android` / `npx cap add ios`.
4. Fix compatibility issues (table below).
5. Generate icons/splash with `@capacitor/assets`.
6. Test on device, build signed AAB (Play) / APK (F-Droid, GitHub).
7. iOS: Xcode on a Mac, signing, TestFlight, App Store Connect.

### Compatibility issues
| Area | Problem | Fix |
|---|---|---|
| Notifications | `Notification` / `showNotification` (`app.js` ~2838–2890) unreliable in WebView; Android 13+ needs `POST_NOTIFICATIONS` | `@capacitor/local-notifications` (biggest code change) |
| Service worker | Not needed when assets are bundled; not supported on iOS custom scheme | Skip registration in the native build |
| Storage | iOS may evict WebView storage | Move to `@capacitor/preferences` / SQLite; photos to `@capacitor/filesystem` |
| Existing PWA users | Native app has separate storage | Make export/import work; tell users to use them |
| Export/backup | Blob / `<a download>` fails in WebView | `@capacitor/filesystem` + `@capacitor/share` |
| Photos | `<input type=file>` permissions inconsistent | `@capacitor/camera` |
| Google Fonts | Online only, cached after first run | Bundle Nunito locally |
| Audio | Web Audio blocked until user gesture; paused on iOS in background | Resume `AudioContext` on first tap; test |
| Safe areas | Notch / home indicator | `env(safe-area-inset-*)`, `@capacitor/status-bar` |
| Back button (Android) | Closes app instead of dialogs | `@capacitor/app` `backButton` handler |
| Performance | Single 3,800-line file | Probably fine; test on a low-end phone |

### Effort estimate
- Basic working Android build: ~1–2 days
- Native notifications, export, fonts, back button: ~2–4 days
- iOS build, testing, submission: ~2–3 days + review time

## Cost
- Tools (Capacitor, Android Studio, SDK, plugins): free. Android builds work on Linux.
- Sideloading an APK: free.
- Google Play: ~$25 one-time. Newer personal accounts must run a closed test (~12 testers, 14 days) before publishing.
- Apple App Store: ~$99/year, requires a Mac.
- F-Droid: free. GitHub Releases: free.

## F-Droid requirements
1. Source code public, with an OSI-approved license (MIT, GPL-3.0, ...).
2. All dependencies open source; no Google Play Services, Firebase or FCM. Local notifications are fine.
3. No network-loaded Google Fonts.
4. All assets under compatible (free) licenses.
5. Build must work from source: `npm ci` + `npx cap sync` + Gradle, no manual steps. Commit `package-lock.json`.
6. Submit a metadata file via merge request to `fdroiddata` (GitLab); review takes days to weeks.
7. F-Droid signs with its own key by default, so F-Droid and Play installs can't be switched without reinstalling (reproducible builds can fix this).
8. Supply store text and screenshots in `fastlane/metadata/android/`.

## Audit results (code read only)
**Fine**
- No third-party libraries, trackers, analytics, ads or Firebase.
- Only network reference: the Google Fonts URL (`index.html:8`).
- Sound and music are generated in code via Web Audio (no audio files). The music is a note table in `app.js`.
- The cat's meow is a user-uploaded recording; the fallback is synthesized.

**To fix**
1. Bundle Nunito (SIL OFL 1.1) as `.woff2` with `@font-face`; remove the Google Fonts `<link>` and the font-cache branch in `sw.js`; include the OFL text.
2. Add `LICENSE` and a README (neither exists).
3. Keep a clean original of the 512px icon for generating launcher icons.

**Main risk: artwork**
- `icons.js` holds 206 embedded WebP images (creatures, moods, animals, activities) plus 5 PNG app icons.
- The images are **AI-generated**, so license clarity must be documented (see below).
- Optional cleanup: extract the images into an `assets/` folder as real files. This makes per-file licensing easy and cuts size by about a third (base64 overhead).
- Fallback if the license can't be confirmed: ship F-Droid builds with placeholder emoji and keep the artwork for the Play build.

## Documenting AI-generated art
Put this in `CREDITS.md` / `ASSETS.md` and link it from the README:
1. Tool and version (e.g. "Midjourney v6").
2. Account and plan used (free tiers often restrict redistribution or commercial use).
3. Date of generation.
4. Link to the terms in force, ideally with a saved copy (PDF, archive link or screenshot of the clause).
5. Who wrote the prompts and who made any edits (human edits strengthen authorship).
6. The license you grant (CC-BY-SA 4.0, CC0, or the same as the code).
7. A plain statement that the images are AI-generated.

Also keep the original prompts and pre-WebP originals as provenance.

### Points to check
- **Redistribution rights:** do the tool's terms for your plan allow an open license? Non-commercial terms are NOT F-Droid compatible.
- **Copyright is uncertain:** purely AI-generated images may not be copyrightable in the US and other jurisdictions, so the license is partly symbolic. Don't assume exclusive rights.
- **Prompts or references:** artist names, existing characters or image-to-image from others' art could create resemblance or licensing issues.
- **F-Droid has no fixed AI-art rule.** Maintainers review per submission; clear documentation helps. Consider asking in an `fdroiddata` issue or the F-Droid forum before investing heavily.

### Suggested `CREDITS.md` structure
```
- Code: MIT (see LICENSE)
- Font: Nunito, SIL OFL 1.1 (see licenses/OFL.txt)
- Illustrations: AI-generated with <tool/version>, <date>, <plan>,
  by <author>. Terms: <link>. Released under <license>.
- Sounds/music: synthesized in code, covered by the code license
```

## Overall plan / next steps
1. Confirm the artwork origin and terms, and choose a license (blocks everything else).
2. Add `LICENSE`, README and `CREDITS.md` (with a `licenses/` folder for the font).
3. Bundle Nunito locally; remove Google Fonts and the font branch in `sw.js`.
4. Optional: extract images from `icons.js` into files with a manifest.
5. Set up Capacitor; verify no Google/proprietary libs with `./gradlew dependencies`.
6. Add fastlane metadata, then submit the `fdroiddata` merge request.
7. Decide early whether to publish on both F-Droid and Google Play (signing-key implication).
