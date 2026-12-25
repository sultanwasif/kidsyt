# JioStore listing — Hassle Free TV (Jio set-top box)

Developer console: https://developer.jio.com (company account: Hassle Free Services, approved 2026-12-04).
Platform: **STB**. Upload the same signed APK as Amazon (`com.ehfservices.hasslefreetv`, 1.0.3 / versionCode 4 — tv-android/release/hasslefreetv-1.0.3.apk; adds the exit confirmation JioStore asked for).

## Basic details
| Field | Value |
|---|---|
| App name | Hassle Free TV |
| Category | Entertainment |
| Age rating | 3 |
| Privacy policy | https://tv.ehfservices.com/privacy |
| Terms | https://tv.ehfservices.com/terms |
| Keywords | kids, children, videos, parental, family, safe, cartoons, learning, educational, screentime |
| Publisher | Hassle Free Services · ehfservices@gmail.com · https://tv.ehfservices.com |

## Product details (English - en-US)
**Title:** Hassle Free TV

**Short description** (max 100):
<!-- short -->
Only the channels and playlists you approve. No YouTube search, no surprise recommendations.
<!-- /short -->

**Description** (max 2000):
<!-- long -->
As a parent of three, I wanted one simple thing: let my kids enjoy videos without worrying about what comes next. Regular video apps are full of things I didn't choose: random recommendations, videos not meant for children, and a search box that goes anywhere. Hassle Free TV is my answer.

HOW IT WORKS
- A parent signs in with Google on their phone or computer at tv.ehfservices.com
- Add whole channels you trust, playlists (including your own), or single videos
- Open Hassle Free TV on your Jio Set-Top Box and link it with the short code on screen
- Your kids see only what's on your list

FOR PARENTS
- No YouTube search and no surprise recommendations: the search box only finds videos you approved
- Block words such as "horror": matching videos are hidden automatically
- Hide Shorts and very short clips
- Daily screen-time limit across every device in the family
- See what was watched this week, and for how long
- Everything is protected by a 4-digit parent PIN
- Change channels from your phone; the TV updates by itself

MADE FOR THE TV REMOTE
- Big, easy cards you move between with the arrow keys
- OK to play or pause, left and right to skip 10 seconds, Back to choose another video
- Kids can't open other websites or apps from Hassle Free TV

PRIVACY
Children don't create accounts and we don't collect personal information from children. The parent's name and email are used only to save their settings. Watch history is kept for 7 days. No ads.

Hassle Free TV is an independent app by Hassle Free Services and is not affiliated with or endorsed by YouTube, Google or Jio. Videos play in YouTube's official embedded player and are subject to the YouTube Terms of Service.
<!-- /long -->

## Reply to reviewer: video player issue (25 December 2026)
Paste into the resubmission notes / reply to the JioStore reviewer.

> Thank you for the video. It helped us find the cause, and the issue is now fixed.
>
> **What happened:** in the Jio browser, pressing Up on the remote moved focus into YouTube's video player. YouTube then showed its own settings, captions and volume buttons, and the next OK press paused the video through YouTube.
>
> **What we changed:** the video player no longer shows any of YouTube's buttons, and the remote can no longer move into the player. The remote now controls the video only through our app:
> - OK = pause / play (a "Paused" screen appears while paused)
> - Left / Right = skip 10 seconds
> - Back = return to the video list
> - The remote's volume buttons work as normal
>
> **Why:** Hassle Free TV is made for children. A child holding the remote should only be able to watch, pause, skip and go back, with no menus to change. Picture quality is still set automatically by YouTube based on the internet speed.
>
> The fix is live on our server (the app loads it from there), so no new app file is needed. Please open any video and press Up / Down: nothing from YouTube appears and the video keeps playing.
