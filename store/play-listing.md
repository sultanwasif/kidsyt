# Google Play listing — Hassle Free TV (Android TV / Google TV)

Copy-paste into Play Console. Package: `com.ehfservices.hasslefreetv` · Upload file: `tv-android/app/build/outputs/bundle/release/app-release.aab`

---

## App name (max 30)
Hassle Free TV

## Short description (max 80)
Only the channels and playlists you approve. No search, no surprise videos.

## Full description (max 4000)

As a parent of three, I wanted one simple thing: let my kids enjoy videos without worrying about what comes next.

The problem with regular video apps is everything I didn't choose: random recommendations, videos that weren't meant for children, and a search box that lets kids go anywhere. Kids' video apps solve part of that, but they often leave out content my kids enjoyed, especially gaming channels that are fun without being violent or vulgar. I found myself switching between apps all day, and that's not how a family should watch TV.

Hassle Free TV is my answer.

HOW IT WORKS
• A parent signs in with Google on their phone or computer at tv.ehfservices.com
• Add whole channels you trust, playlists (including your own that grow over time), or single videos
• Open Hassle Free TV on your Android TV or Google TV, and link it with a short code shown on screen
• Your kids see only what's on your list

FOR PARENTS
• No YouTube search and no surprise recommendations on the TV: the search box only finds videos you approved
• Block words such as "horror" or "GTA": matching videos are hidden automatically
• Hide Shorts and very short clips
• Daily screen-time limit that works across every device in the family
• See what was watched this week, and for how long
• Everything is protected by a 4-digit parent PIN
• Change channels from your own phone; the TV updates by itself

MADE FOR THE TV REMOTE
• Big, easy cards you move between with the arrow keys
• OK to play or pause, left and right to skip 10 seconds, Back to choose another video
• Kids can't open other websites from the app

PRIVACY
Children don't create accounts and we don't collect personal information from children. The parent's name and email are used only to save their settings. Watch history is kept for 7 days and can be cleared anytime. No ads.
Privacy policy: https://tv.ehfservices.com/privacy

I built it for my own family. I hope it makes screen time a little more hassle-free for yours too.
— Sultan Wasif, founder of Hassle Free Services

Hassle Free TV is an independent app by Hassle Free Services and is not affiliated with or endorsed by YouTube or Google. Videos are played with YouTube's official embedded player and are subject to the YouTube Terms of Service.

---

## Store settings
- App category: **Parenting** (alternative: Entertainment)
- Contact email: ehfservices@gmail.com
- Website: https://tv.ehfservices.com
- Privacy policy: https://tv.ehfservices.com/privacy
- Terms of Service (trader declaration): https://tv.ehfservices.com/terms
- Contains ads: **No** · In-app purchases: **No**

## Form factors
- Advanced settings → Form factors → **Add Android TV**, upload the TV screenshots and the TV banner (1280×720:
  render `tv-android/app/src/main/res/drawable-xxhdpi/banner.png` larger if asked, or ask Claude for a 1280×720 export).
- Opt in to Android TV and submit the TV release for TV review.

## Release notes (version 1.0)
First release: parent-approved channels, playlists and videos on your TV, with a parent PIN, daily time limit
and watch history. Link your TV with a short code from tv.ehfservices.com/tv.

## App access (instructions for reviewers)
> The TV app is linked to a parent account with a one-time code.
> 1. Open Hassle Free TV on the TV. It shows a 6-character code (e.g. K7P-4QX).
> 2. On a phone or computer, open https://tv.ehfservices.com/tv and sign in with any Google account.
> 3. Create a 4-digit parent PIN (any digits), then type the code from the TV and press "Link TV".
> 4. To show videos: on the phone, tap ⚙️ → enter the PIN → under "Approved channels" add `@LEGO` → tap Save.
>    The TV shows the videos within a few seconds (or press ⚙️ on the TV → Reload videos).
> Remote: arrows to move, OK to play/pause, Back to close the video.

## Data safety
| Question | Answer |
|---|---|
| Collects data? | Yes |
| Personal info → Name, Email address | Collected, **not shared**, required, purpose: Account management |
| Personal info → User IDs (Google account ID) | Collected, not shared, required, purpose: Account management |
| App activity → App interactions (watch history, screen-time totals) | Collected, not shared, purpose: App functionality |
| Device or other IDs | Not collected |
| Location, contacts, photos, audio, files, messages, financial, health | Not collected |
| Encrypted in transit | Yes (HTTPS only) |
| Users can request deletion | Yes: Parent settings → Delete account (or email ehfservices@gmail.com) |

## Target audience and content
- Target age groups: select the parent group (**18+**) **and** the children's groups the app is meant for
  (e.g. 6–8, 9–12). This makes it a *mixed audience* app → the **Families policy** applies (we comply: no ads,
  no SDKs, children never sign in, privacy policy covers children).
- Content rating questionnaire: category **Reference, News, or Educational**/"Other"; no violence, sexuality,
  language, drugs, gambling in the app itself. Answer **Yes** to "users can access/view content from the internet"
  (parent-selected YouTube videos) where asked.
- News app: No · COVID app: No · Government app: No · Financial features: None

## Graphics (ready in `store/`)
| Play Console field | File |
|---|---|
| App icon (512×512) | `store/graphics/icon-512.png` |
| Feature graphic (1024×500) | `store/graphics/feature-graphic-1024x500.png` |
| Android TV banner (1280×720) | `store/graphics/tv-banner-1280x720.png` |
| Android TV screenshots (1920×1080) | `store/screenshots-tv/01-home.png` … `05-parent-menu.png` |

The screenshots use made-up channels and drawn thumbnails (no third-party video artwork), taken from the real TV page.
Phone/tablet screenshots are only needed if you later publish the app for phones too.
