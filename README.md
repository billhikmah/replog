<div align="center">

<img src="docs/logo.svg" width="96" alt="RepLog logo">

# RepLog

### Count every rep. Log every set. Train at home.

**A home workout log for dumbbell training that runs entirely in your browser.**

No account, no server, no install. Open `index.html`, press **Start**, and train.

![Offline](https://img.shields.io/badge/offline-100%25-46e0bd?style=flat-square&labelColor=0a0e16)
![No build](https://img.shields.io/badge/build-none-46e0bd?style=flat-square&labelColor=0a0e16)
![Vanilla JS](https://img.shields.io/badge/vanilla-HTML_·_CSS_·_JS-3b8cff?style=flat-square&labelColor=0a0e16)
![Languages](https://img.shields.io/badge/language-English_·_Indonesia-3b8cff?style=flat-square&labelColor=0a0e16)

<img src="docs/screenshots/dashboard.png" alt="Workout page with a running session">

</div>

## Rep · Log · Home Workout

| | |
|---|---|
| **Rep** | Tick each set as you finish it. A rest countdown starts and beeps when it is time for the next one. |
| **Log** | Reps, weight and duration are saved. Last session's numbers sit beside you while you train. |
| **Home workout** | Six ready-made programs built around dumbbells and bodyweight, each exercise with a 3D demo. |

## Features

| | |
|---|---|
| **Programs in order** | Finish Day 1 and Day 2 is next. Taking a few days off does not skip anything. |
| **Session timer** | Start, pause, finish. It keeps running when you close the dialog or the browser. |
| **Rest timer** | Counts down after every set (or each L/R side). Choose 15s, 30s, 1m or 2m, or skip. |
| **Set checklist** | Progress shows under the banner. One-sided exercises get separate L and R ticks. |
| **3D animations** | The working muscles are highlighted. Pause or slow down the movement. |
| **History and insights** | Previous sets, last time trained, heaviest weight and volume change. |
| **Rest day reminder** | Appears after 6 days in a row, or after a full round of programs. |
| **Statistics** | 6-week trend and progress per exercise. |
| **Editable programs** | Change exercises, sets, reps and weight, or add your own programs (up to 30). |
| **Two languages** | English and Indonesian. Switch any time in **Settings**. |
| **Dark and light mode** | Dark by default. Switch in **Settings**. |

## Screens

### Training session

Exercise animation, set inputs, timer and previous sessions on one screen.

<img src="docs/screenshots/sesi.png" alt="Session dialog with a squat animation and previous sessions">

### History

Every session, with the weekly trend and progress per exercise.

<img src="docs/screenshots/riwayat.png" alt="History and statistics page">

### Rest day

<img src="docs/screenshots/istirahat.png" alt="Rest day reminder">

### On a small screen

<div align="center">
<img src="docs/screenshots/hp-latihan.png" width="330" alt="Workout page on a phone">
&nbsp;&nbsp;
<img src="docs/screenshots/hp-sesi.png" width="330" alt="Session dialog on a phone">
</div>

> The screenshots show sample data.

## Run it

```bash
git clone https://github.com/billhikmah/replog.git
```

Then open `index.html` in a recent **Chrome** or **Edge**. The animations need WebGL. The app is tested in Edge.

## How to use

1. Press **Start** on the banner.
2. Tap a set number when you finish it, or tap an exercise row to see the animation and change the weight.
3. Press **Finish**, then save.

The app starts in Indonesian if your browser is set to Indonesian, otherwise in English.

## Your data

- Stored only in this browser's `localStorage`. Nothing is sent anywhere.
- Back it up through **Settings → Export Backup** (JSON), or **Download CSV** for spreadsheets.
- Export a backup before you clear browser data, switch browsers or move the app folder.

## Structure

```text
index.html      Page skeleton
css/style.css   All styling
js/data.js      Default programs, icons, helpers, language
js/app.js       Pages, dialogs, sessions, history, program editor
js/events.js    Interaction and screen size handling
js/pose.js      3D model and animation (WebGL, no library)
docs/           Logo and screenshots
```
