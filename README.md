# Fretboard Studio — Organized Guitar Chord Trainer

A modular front-end web app for learning guitar chords, finger placement, string sound playback, and chord-transition timing.

## Project Structure

```text
guitar-chord-trainer/
├── index.html          # Page layout and semantic structure
├── css/
│   └── styles.css      # Styling, responsive layout, and theme tokens
├── data/
│   └── chords.js       # Chord definitions, fingerings, steps, and image URLs
└── js/
    ├── audio.js        # Web Audio API string plucks, strums & metronome
    ├── fretboard.js    # Interactive SVG fretboard renderer
    ├── trainer.js      # Tempo-based chord-switching practice loop
    └── app.js          # State management and DOM event wiring
```

## Running Locally

Because `index.html` uses `<script type="module" src="js/app.js"></script>`, serve the folder over a local static server rather than opening `file://`:

```bash
cd guitar-chord-trainer
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

## Deploy
https://nathan00yiu.github.io/guitar-chord-trainer_v1/

## Using on iOS

### Option 1: Install as an Offline iOS Home Screen App (PWA)
1. Open the deployed HTTPS site (or local network server) in **Safari** on your iPhone/iPad.
2. Tap the **Share** button, then tap **Add to Home Screen**.
3. Launch **Fretboard Studio** from your Home Screen — it opens full-screen without Safari's address bar and works offline via `sw.js`.

### Option 2: Build a Native iOS App (Capacitor + Xcode)
Building a native iOS app requires **macOS + Xcode** (or the included `.github/workflows/ios-build.yml` macOS GitHub Actions workflow). Android builds require **Android Studio and the Android SDK**. Install dependencies once, then add the platform you want:

```bash
npm install
npm run ios:init       # first time only: prepares www/ and generates ios/
npm run ios:sync       # after web changes: refreshes the iOS project
npm run ios:open       # opens ios/App/App.xcworkspace in Xcode

npm run android:init   # first time only: prepares www/ and generates android/
npm run android:sync   # after web changes: refreshes the Android project
npm run android:open   # opens the Android project in Android Studio
```

If the platform directory already exists, skip its `*:init` command and use `*:sync`. For an Android terminal build, run `cd android` then `.\gradlew.bat assembleDebug` in PowerShell (`./gradlew assembleDebug` on macOS/Linux). iOS native builds must be performed on macOS using Xcode.
