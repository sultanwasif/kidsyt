# TV video player: why YouTube's own buttons are switched off

**Changed:** 25 December 2026 · **Applies to:** the TV page (`public/tv-app.html`), used by Android TV, Google TV, Fire TV, LG TV and the Jio browser · **Not changed:** the phone and computer pages

---

## What changed

When a video plays on the TV, YouTube's own buttons no longer appear: no settings gear, no captions (CC) button and no volume button. The TV remote also can no longer move into YouTube's player.

Our own remote controls do everything instead:

| Remote button | What it does |
|---|---|
| **OK** | Pause / play (a "Paused" screen covers the video while paused) |
| **◀ ▶** | Skip back / forward 10 seconds |
| **Back** | Close the video and return to the list |
| **Volume buttons** | The TV's own volume, as always |

## Why we did it

1. **Jio rejected the app.** The JioStore reviewer sent a video. In the Jio browser, pressing **Up** on the remote moved focus into YouTube's player. YouTube then showed its settings, captions and volume buttons, and the next **OK** press paused the video through YouTube instead of through our app. Jio counted this as a failure.
2. **It's safer for children.** A child holding the remote should only be able to watch, pause, skip and go back. YouTube's menus are just more things to fiddle with, and a child could end up in places that parents haven't chosen.
3. **We already had our own controls.** Everything a family needs works with the remote, so YouTube's buttons only got in the way.

## What families lose (and why it's fine)

| YouTube setting | What it did | Now |
|---|---|---|
| **Quality** (360p, 720p, 1080p…) | Pick picture quality by hand | YouTube still picks quality automatically from the internet speed. That's what almost everyone uses anyway. |
| **Playback speed** | Play faster or slower | Videos play at normal speed. Kids don't need this. |
| **Captions / subtitles** | Turn subtitles on or off | Videos that show subtitles by default still show them. They can't be switched on or off on the TV. |
| **Volume button** | On-screen volume | The remote's volume buttons work as before. |

**Possible future addition:** if parents ask for subtitles (for example, for a deaf child or for learning another language), we can add a "Subtitles on/off" switch in **Parent settings** that applies on the TV. The parent would control it, not the child, and nothing from YouTube would appear on screen.

## What YouTube still shows

YouTube always draws a few things over its own player: the video title, the YouTube logo, a link icon and a "More videos" button. On the TV these **can't be clicked or reached with the remote**, so children can't open anything from them. When a video is paused, our "Paused" screen covers them.

## Technical details (for whoever works on the code)

- The player is loaded with `controls: 0` (no YouTube buttons) and `disablekb: 1` (YouTube ignores keyboard and remote keys).
- After the player loads, its frame is made unfocusable and inert (`tabIndex = -1`, `inert`), so the remote can't move focus into it.
- If a browser still puts focus inside the player, the page takes it straight back.
- No new app versions were needed: the TV apps all load this page from our server, so the fix went live with the server update.
- **To undo:** remove `controls: 0, disablekb: 1` from `playerVars` and the `lockFrame()` call in `public/tv-app.html`. Jio would then likely reject the app again.

## How it was tested

Tested in Chrome on a computer with a real YouTube video, on 25 December 2026:

- Pressing Up, Down and Tab kept focus on our page, and the video kept playing.
- Forcing focus into the player sent it straight back.
- OK paused and played, and ◀ ▶ skipped.

It hadn't yet been tested on a real Jio box when this note was written.
