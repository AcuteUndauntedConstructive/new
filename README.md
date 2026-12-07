# Top Dog Pomodoro

A full-screen Pomodoro timer made for a phone held sideways.

- **25 min focus, 5 min break, on repeat** until you press stop.
- **Keeps the screen awake** while it runs (Screen Wake Lock, with a silent-video fallback for older phones). The pill in the top bar says whether it is working.
- **Full screen and landscape**: tapping *Start focus* goes full screen and locks landscape where the browser allows it. If your phone's rotation lock is on, the app offers to turn itself sideways (Settings → *Force landscape*).
- **Six animated scenes** that change every 30 minutes of running time: Wall Street after hours, a midnight jazz lounge, a late-night library, a corner office at golden hour, a moonshot, and a winter campus.
- **Lo-fi jazz** generated live in the browser (no audio files), a slower groove during breaks, and chimes between phases.
- A split-flap clock, coins and confetti between phases, a ticker with your sessions, minutes and streak for the day, and the Top Dog mascot with a line for every session.

## Use it on your phone

Open the page, turn the phone sideways and tap **Start focus**.

- **iPhone**: Safari can't go full screen from a web page. Tap *Share → Add to Home Screen*, then open Top Dog from the home screen for a true full-screen app.
- **Android**: Chrome goes full screen on Start. *Add to Home screen* from the menu also works.

Tap anywhere to bring back the controls; they hide themselves after a few seconds.

Keyboard (on a computer): Space start/pause, S skip, N next scene, M music, F full screen.

## Files

Plain HTML, CSS and JavaScript, no build step: `index.html`, `assets/css/style.css`, `assets/js/` (`scenes.js` draws the backgrounds, `jazz.js` plays the music, `app.js` runs the timer). Fonts are bundled under `assets/fonts` (SIL Open Font License; Yellowtail is Apache 2.0).
