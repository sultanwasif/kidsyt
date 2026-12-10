# LG Content Store listing — Hassle Free TV (LG webOS TVs)

Seller Lounge: https://seller.lgappstv.com (sign in with the LG developer account, nickname `ehfservices`).
Field names in Seller Lounge can differ slightly from this guide; match by meaning.

Upload file: `tv-webos/dist/com.ehfservices.hasslefreetv_1.0.1_all.ipk` (build it with
`ares-package tv-webos\app -o tv-webos\dist`). App id `com.ehfservices.hasslefreetv`, version 1.0.1.
One package covers both 1920×1080 and 1280×720 TVs: the TV page scales to the screen.

Tested in the webOS TV 26 Simulator (2026-12-03): pairing, video grid, search, playback keys, PIN pad, Back and exit.

---

## 1. Become a seller (once)
Seller Lounge → register as a seller → **Individual** (or Corporate if you register the business) → country
**India** → contact email ehfservices@gmail.com. LG may take a few days to approve the seller account.

## 2. App information
| Field | Value |
|---|---|
| App name | Hassle Free TV |
| Category | **Entertainment** (or **Kids / Family** if offered) |
| Price | Free · In-app purchases: No · Ads: No |
| Countries | All available (at least India, UAE, US, UK) |
| Languages | English |
| Support email | ehfservices@gmail.com |
| Website | https://tv.ehfservices.com |
| Privacy policy | https://tv.ehfservices.com/privacy |
| Terms of service | https://tv.ehfservices.com/terms |
| Age rating | All ages (no violence, sexual content, language, drugs, gambling in the app itself) |
| Login required | Yes: the parent links the TV with a one-time code from their phone |

**Short description**
> Only the channels and playlists you approve. No YouTube search, no surprise recommendations.

**Description** (same as Amazon, "Fire TV" → "LG TV")
> As a parent of three, I wanted one simple thing: let my kids enjoy videos without worrying about what comes next.
>
> The problem with regular video apps is everything I didn't choose: random recommendations, videos that weren't meant for children, and a search box that lets kids go anywhere. Kids' video apps solve part of that, but they often leave out content my kids enjoyed, especially gaming channels that are fun without being violent or vulgar. I found myself switching between apps all day, and that's not how a family should watch TV.
>
> Hassle Free TV is my answer.
>
> HOW IT WORKS
> • A parent signs in with Google on their phone or computer at tv.ehfservices.com
> • Add whole channels you trust, playlists (including your own that grow over time), or single videos
> • Open Hassle Free TV on your LG TV and link it with a short code shown on screen
> • Your kids see only what's on your list
>
> FOR PARENTS
> • No YouTube search and no surprise recommendations: the search box only finds videos you approved
> • Block words such as "horror" or "GTA": matching videos are hidden automatically
> • Hide Shorts and very short clips
> • Daily screen-time limit that works across every device in the family
> • See what was watched this week, and for how long
> • Everything is protected by a 4-digit parent PIN
> • Change channels from your own phone; the TV updates by itself
>
> MADE FOR THE LG REMOTE
> • Big, easy cards you move between with the arrow keys or the Magic Remote pointer
> • OK to play or pause, left and right to skip 10 seconds, Back to choose another video
> • Kids can't open other websites from the app
>
> PRIVACY
> Children don't create accounts and we don't collect personal information from children. The parent's name and email are used only to save their settings. Watch history is kept for 7 days and can be cleared anytime. No ads.
> Privacy policy: https://tv.ehfservices.com/privacy
>
> I built it for my own family. I hope it makes screen time a little more hassle-free for yours too.
> — Shigufta Zareen, the mind behind Hassle Free TV
>
> Hassle Free TV is an independent app by Hassle Free Services and is not affiliated with or endorsed by YouTube, Google or LG. Videos are played with YouTube's official embedded player and are subject to the YouTube Terms of Service.

## 3. Images
| Seller Lounge field | File |
|---|---|
| App icon 400×400 | `store/lg/icon-400.png` |
| Screenshots 1920×1080 (at least 3) | `store/screenshots-tv/01-home.png` … `05-parent-menu.png` |
| Splash / background 1920×1080 (if asked) | `tv-webos/app/splash.png` |

The screenshots use made-up channels and drawn thumbnails (no YouTube artwork), taken from the same TV page.

## 4. Notes for LG QA (test instructions)
> The TV app is linked to a parent account with a one-time code.
> 1. Open Hassle Free TV on the TV. It shows a 6-character code (e.g. K7P-4QX).
> 2. On a phone or computer, open https://tv.ehfservices.com/tv and sign in with any Google account.
> 3. Create a 4-digit parent PIN (any digits), then type the code from the TV and press "Link TV".
> 4. To show videos: on the phone, tap the gear icon, enter the PIN, under "Approved channels" add @LEGO, tap Save.
>    On the TV press the gear icon > Reload videos (or wait a few seconds).
> Remote: arrows or the Magic Remote pointer to move, OK to play/pause, Left/Right to skip 10 s, Back to close the
> video and, from the home screen, to exit the app. Leaving the app pauses playback. Press Up to reach the search
> box, which only searches the videos the parent approved.

## 5. Before submitting
Go through LG's App Self Checklist: https://webostv.developer.lge.com/distribute/app-self-checklist
(already handled: works with remote and pointer, Back exits from the home screen, no black splash screen,
`requiredACG: []` declared, no links out of the app).

## Updating later
Changes to `public/tv-app.html` go live with the server; no new package. Only changes in `tv-webos/app/` need
a new `.ipk`: bump `version` in `appinfo.json` (e.g. 1.0.1), package, and upload it in Seller Lounge.
