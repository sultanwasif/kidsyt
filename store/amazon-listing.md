# Amazon Appstore listing — Hassle Free TV (Fire TV)

Console: https://developer.amazon.com/apps-and-games/console → My Apps → **Hassle Free TV**.
Fill the four **App Setup** pages, then **Release Tracks → Create a release**. Field names can differ slightly
from the console; match by meaning.

Upload file: **`public/downloads/hasslefree-tv.apk`** (version 1.0.2, versionCode 3, release-signed — the same APK
served at tv.ehfservices.com/apk). Amazon re-signs it with its own key; that's normal and changes nothing for us.

---

## 1. App Setup → General Information
| Field | Value |
|---|---|
| App title | Hassle Free TV |
| App SKU (optional) | hasslefree-tv |
| Category | **Entertainment** (if a **Kids** or **Lifestyle → Parenting** category is offered, either fits) |
| Customer support email | ehfservices@gmail.com |
| Customer support website | https://tv.ehfservices.com |
| Phone | optional, leave empty |

## 2. App Setup → Store Listing Information (language: English)

**Short description** (shown first; max 1200 characters)
> Only the channels and playlists you approve. No YouTube search, no surprise recommendations.
> Parents choose the YouTube channels, playlists and videos their kids may watch, set a daily time limit
> protected by a PIN, and link the Fire TV with a short code from their phone.

**Long description** (max 4000 characters)
> As a parent of three, I wanted one simple thing: let my kids enjoy videos without worrying about what comes next.
>
> The problem with regular video apps is everything I didn't choose: random recommendations, videos that weren't meant for children, and a search box that lets kids go anywhere. Kids' video apps solve part of that, but they often leave out content my kids enjoyed, especially gaming channels that are fun without being violent or vulgar. I found myself switching between apps all day, and that's not how a family should watch TV.
>
> Hassle Free TV is my answer.
>
> HOW IT WORKS
> • A parent signs in with Google on their phone or computer at tv.ehfservices.com
> • Add whole channels you trust, playlists (including your own that grow over time), or single videos
> • Open Hassle Free TV on your Fire TV and link it with a short code shown on screen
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
> MADE FOR THE FIRE TV REMOTE
> • Big, easy cards you move between with the arrow keys
> • Select to play or pause, left and right to skip 10 seconds, Back to choose another video
> • Kids can't open other websites from the app
>
> PRIVACY
> Children don't create accounts and we don't collect personal information from children. The parent's name and email are used only to save their settings. Watch history is kept for 7 days and can be cleared anytime. No ads.
> Privacy policy: https://tv.ehfservices.com/privacy
>
> I built it for my own family. I hope it makes screen time a little more hassle-free for yours too.
> — Shigufta Zareen, the mind behind Hassle Free TV
>
> Hassle Free TV is an independent app by Hassle Free Services and is not affiliated with or endorsed by YouTube, Google or Amazon. Videos are played with YouTube's official embedded player and are subject to the YouTube Terms of Service.

**Product feature bullets** (up to 5)
- Only the channels, playlists and videos a parent approves
- No YouTube search and no surprise recommendations
- Block words like "horror" or "GTA" and hide Shorts
- Daily screen-time limit and 7-day watch history, protected by a parent PIN
- Link your TV in seconds with a short code from your phone

**Keywords** (no other brands, e.g. not "youtube": Amazon rejects trademarks in keywords): kids, parental controls, kids videos, safe videos, family, children, screen time, time limit, kid safe, approved channels, playlists, parent PIN

**Images** (all ready in `store/`)
| Amazon field | File |
|---|---|
| Small icon 114×114 | `store/amazon/icon-114.png` |
| Large icon 512×512 | `store/amazon/icon-512.png` |
| Fire TV icon / app tile 1280×720 (this is the full-width tile on the Fire TV home screen) | `store/amazon/firetv-icon-1280x720.png` |
| Fire TV background 1920×1080 | `store/amazon/background-1920x1080.png` |
| Screenshots 1920×1080 (3–10) | `store/screenshots-tv/01-home.png` … `05-parent-menu.png` |
| Promotional image 1024×500 (optional) | `store/graphics/feature-graphic-1024x500.png` |

## 3. App Setup → Pricing and Availability
- Price: **Free**. Countries: **all** (or only the ones you want). Free app of the day / subscriptions: No.
- Release date: as soon as possible (or pick a date).

## 4. App Setup → Policies and Compliance
- Privacy policy URL: https://tv.ehfservices.com/privacy
- In-app purchases: **No**. Ads: **No**. Gambling / contests / casino: **No**.
- "Is this app directed at children under 13?": **Yes**. Children watch it, though only a parent signs in, on
  a phone. This is fine because the app has no ads, no analytics SDKs and collects nothing from children.
- Collects personal information: **Yes**, but only the parent's name and email, from Google sign-in on a phone or
  computer (not on the TV). Used only for the account; not shared or sold.
- Content rating questionnaire: **None** for violence, sex, nudity, language, drugs, alcohol, gambling, horror.
  "Accesses the internet / shows web or user-generated content": **Yes** (it plays parent-approved YouTube videos).
  Location: No. Account required: Yes (parent's account, linked with a code).
- Export compliance: tick the box (the app uses only standard HTTPS).

## 5. Release Tracks → Create a release
1. **Fire OS** binary → upload `public/downloads/hasslefree-tv.apk`. Skip Vega OS (VPKG): that's a different platform.
2. Device support: select **Fire TV** devices only; untick phones and tablets (they use the website). If the Fire TV
   models show as *not supported* because of `android.software.leanback required="true"`, ask Claude for an
   Amazon build with it set to optional.
3. DRM: **No**. Language: English.
4. Release notes: *First release: parent-approved channels, playlists and videos on your Fire TV, with a parent PIN,
   daily time limit and watch history. Link your TV with a short code from tv.ehfservices.com/tv.*
5. **Testing instructions** (for Amazon's reviewers):
   > The TV app is linked to a parent account with a one-time code.
   > 1. Open Hassle Free TV on the Fire TV. It shows a 6-character code (e.g. K7P-4QX).
   > 2. On a phone or computer, open https://tv.ehfservices.com/tv and sign in with any Google account.
   > 3. Create a 4-digit parent PIN (any digits), then type the code from the TV and press "Link TV".
   > 4. To show videos: on the phone, tap ⚙️ → enter the PIN → under "Approved channels" add `@LEGO` → tap Save.
   >    On the TV press ⚙️ → Reload videos (or wait a few seconds).
   > Remote: D-pad to move, Select to play/pause, Left/Right to skip 10 s, Back to close the video and, from the
   > home screen, to exit. Leaving the app (Home button) pauses playback. Press Up to reach the search box, which
   > only searches the videos the parent approved.
6. Submit. Review usually takes a few days; Amazon emails the result.

## Fire TV checks Amazon tests (already handled)
- Everything works with the remote only; Back always goes back and exits from the home screen.
- Video pauses when the app goes to the background (Home button).
- No links that leave the app; no "download from another store" prompts.

## Updating later
Changes to the TV page (`public/tv-app.html`) go live with the server; no new APK. Only changes in `tv-android/`
need a new APK: bump `versionCode`/`versionName`, build, then **Release Tracks → new release** with the new APK.
