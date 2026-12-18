# T17 · Recording guide for Alan (one page)

Everything is Replay mode: no key, no model call, no cost. Alan records; Alan decides the cut (D8).

## Before you record
1. From `rastro-app`: `npm ci --ignore-scripts`, then `npm start` (opens on `http://127.0.0.1:4179`).
2. Use the G4 build (code freeze). Close notifications and other windows; 100 % zoom; light theme.
3. Window: **1920×1080** for the video. A browser app window has no tabs or address bar:
   `chrome --app=http://127.0.0.1:4179/start --window-size=1920,1080`
   (For stills the script also captures at phone width, 390×844.)

## Two ways to record
- **Stills only** (allowed by the rules): `node scripts/demo-capture.mjs --both` saves the four stills plus every beat frame, with alt text ready in `docs/contest/demo/ALT-TEXT.md`.
- **Video**: run `node scripts/demo-capture.mjs --hold 6`. The script walks the storyboard and holds each beat for 6 s (change with `--hold`), so the recorder gets a clean take. Record the window with any tool (OBS Studio, Xbox Game Bar `Win+G` on Windows, QuickTime on macOS, ScreenToGif): 30 fps, MP4/H.264 or MOV.
  - The script also writes the text layer of each frame, so you can read the exact wording off screen.

## Voice (optional, 120 words)
"Every founder has the same question: will this land, and with whom? Rastro answers it by building a society. You drop in your whole project - pitch, pricing, terms, all of it. Savant reads everything in one request, fills the proposal, and finds the places where your own files disagree. Then ten thousand synthetic people, calibrated to Mexico's official statistics, react to it. You see the city fill up, and you see which checks are green and which are red. The report tells you what to change, sector by sector, and every claim is checked by script: click one and you meet the person behind it. It is not reality. It helps you see how complex it is."

## Where the file goes
- Until D4 and D8 are settled: a scratch folder only (`docs/contest/demo/captures/`, not committed).
- After both: `demo/contest/` (the only place new media may live), then the X post - which Alan publishes.

## X media limits (check at posting time)
- Video: **≤ 2:20** and **≤ 512 MB**, MP4 (H.264/AAC) or MOV. Our cut is 88 s, so length is safe; keep the file small with 1080p and 30 fps.
- Images: up to **4 per post**, PNG/JPG, **≤ 5 MB each**. Our four stills fit one post.
- GIF: **≤ 15 MB** (the looping chain clip must stay under it, see below).
- Tags: `@subquadratic` `#BuiltWithSavant` `#contest` + repo link.

## Looping clip (optional)
6–8 s of the chain drawing on the map (GIF or short MP4) for the top of the README and the post.
Record it while `--hold` is running, crop to the map, and keep it under 15 MB. Apply only if the file stays small.

## Posting notes (no paid promotion - the rules forbid it)
Post when the demo is ready, not before the repo is public. One clear video (or four stills), alt text on every image, and a first reply with the technical details (one request, token count, the tier and what did not pass). Ask people a question in the post so replies can start.
