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
Building a native `.ipa` requires **macOS + Xcode** (or the included `.github/workflows/ios-build.yml` macOS GitHub Actions workflow):

```bash
npm install
npm run ios:init   # prepares www/ and generates the ios/ Xcode project
npm run ios:open   # opens ios/App/App.xcworkspace in Xcode
```

Whenever you update the web app files, run `npm run ios:sync` to refresh the iOS project.
