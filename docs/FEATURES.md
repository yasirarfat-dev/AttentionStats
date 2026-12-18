# Features

What the app does in 1.1.0 and the rules it follows, with explicitly marked development additions. For how counting works see [DETECTION](DETECTION.md); for verification status see [STATUS](STATUS.md).

## Design principles

- **Useful by choice.** Every source, reminder and rule is off until the person turns it on. Hiding a display never disables a rule or collection; those are separate, named controls (ADR-052).
- **Calm and honest.** No streaks, scores, guilt text or engagement loops (ADR-019). Unknown is shown as unknown, never as zero. Counts are labelled as encounters, not "watched".
- **Always an exit.** Covers and breaks never block Android Settings, Home, the dialer or emergency calls, and never prevent uninstalling. Protection is best effort, not tamper-proof.
- **Compact screens.** Cards show a heading, data and controls; explanations sit behind an information button (ADR-096). Every app name has its icon (ADR-098).
- **Accessible.** 48 dp touch targets, screen-reader names and states, layouts that reflow at 200% text, and the system reduced-motion setting wins over app animations.

## Navigation

Four tabs (ADR-083): **Today**, **Insights**, **Protect**, **Settings**. New features go inside these hubs. A three-page welcome tour (ADR-163) leads with facts anyone can check: no Internet permission, no account, open source, off at any time. Then it shows what the app does, and then a guided setup. That setup explains the Accessibility warning Android is about to show, and the **Allow restricted settings** step that Android asks for when the app was installed outside a store. Text stays at full size: the page scrolls between a header with Back and the step dots, and actions stay pinned at the bottom. The tour also introduces the information-button convention and can be reopened from Settings.

## Today

- **Summary** shows video encounters with a bar by source, then nine statistics in an even grid: this session, time on screen, breaks, photos, ads, app launches, Reels apps time, screen time and the busiest hour (ADR-160). A recognized ad can also be a photo or a video.
- **Viewing Details** appears whenever the day has video visits. It shows watch time, average watch per video, three-second watches and their rate, video visits, observed completions and watch time by app (ADR-153). With **Measure Video Watches** on, apps that show a progress bar or clock (YouTube Shorts, TikTok, Instagram Reels) are timed from the player, leaving out pauses and skips; other visits use how long the video stayed on screen, and their app row says so.
- **Reels by Apps** shows video encounters and wraps available Video Time, Opens, Images, Ads and App Time below each app name. A tilde marks partial App Time when it falls below Video Time, for example after watching in a work profile or Secure Folder: counting covers every profile, but Android shares app time only for the profile Attention Stats runs in (ADR-159).
- **Screen Time** shows a Total row above the individual apps and their opens. Total includes every app with recorded time, including those shown after expanding the list (ADR-151).
- **Quick Actions** (top-right menu): Focus Now, Breaks, Blocks, Schedules.
- A banner shows when the accessibility service is disconnected, with a button to reconnect.

## Perspective

Today and Insights include a **Perspective** card (ADR-115, ADR-143, ADR-155). The first line is a reading estimate. Then the card alternates what you could have done in that time (a language lesson, a walk, a simple dinner, a game of chess) with what happened in the world meanwhile (light leaving the Sun, Voyager 1 drifting further out, your own heartbeats and breaths). Each figure has a cited source in one hand-written catalog, and a card never repeats a category. Visiting either tab draws a new set for the displayed day or date range. The thumb travel row shows the distance above its analogy. The information button explains how recorded short-video time, reading pace and swipe distance shape the estimates.

## Insights

- A **Summary** card at the top uses Today's layout for the whole selected range, with a daily average in place of this session (ADR-160).
- **Week**, **Month** and **All Time** ranges. Week and Month are fixed 7- and 30-day pages counted from the install day, not calendar months.
- **Explore a Day:** one grouped view of a selected date (encounters, video time, app time, opens, breaks, hourly encounters); All Time uses a calendar picker.
- **Explore an App:** searchable per-app history with daily rows and sorting.
- Ranges are prewarmed in memory and finished days are reused, so switching ranges and returning to the app keeps results on screen while they refresh (ADR-157); nothing is cached to disk. Dates use DD/MM/YYYY.

Expand **Weekly reflection** in Insights to see recorded video encounters and surface time for the latest completed week. The **Week starts** arrows cycle through weekdays. The choice stays on the device and defaults to Monday. Weekly bars show up to four completed weeks in the history window. The day-by-day chart aligns the latest and preceding weeks when both are available, and tapping a day reveals exact counts. Leading sources and peak media hours include ties. Collection gaps can affect the totals, and missing surface time remains unknown. **Review mindful breaks** opens settings. If breaks are off, a separate review offers to apply a break after 30 videos or 15 minutes, using the existing parent approval when enabled (ADR-130). Reflection runs only when expanded (ADR-126, ADR-145, ADR-148). The opt-in at the bottom of the card can show a private Sunday-evening notification that opens Insights (ADR-131).

## Floating counter

Turn it on in **Settings → Display & Experience** (ADR-156). An optional floating button drawn by the accessibility service over supported short-video screens.

- Shows this-session and today counts (today across all observed apps by default, or the current app only). A ring fills toward the next break.
- Tap to expand local statistics; drag anywhere; hide for this visit from its menu or by dragging it onto the "Drop to hide" target near the bottom (ADR-154). It returns the next time you open a supported app. Hiding never pauses counting.
- Translucent over the video, with a 2 dp outline and soft contrasting halos so counts stay legible on bright and dark frames (ADR-038, ADR-154).
- Numbers change with a short vertical page animation (instant with reduced motion).
- It disappears on unknown, private, typing, locked or foreign screens.

Development addition (ADR-126): add **Live counter** when editing Android’s Quick Settings panel to change the display preference. The tile does not enable counting or protection, grant consent or turn on Accessibility. Its on state means the display preference is on; a supported enabled source and connected service are still required. Phone unlock is required when using it from the lock screen.

## Mindful breaks

- Trigger after a chosen number of videos or minutes in supported apps (defaults 30 videos / 15 minutes, ADR-091), counted across the unlock session.
- Before the break screen, the app pauses the video with one tap: on a visible Pause button, confirmed by Play appearing (ADR-077), or on TikTok and YouTube on the video itself, only when progress shows it is playing and confirmed only when progress stops (ADR-116). It never taps twice or presses Play. If it cannot confirm the pause, it shows a smaller centred reminder instead.
- The break screen is vivid and interactive (ADR-115): a centred card with a slowly drifting background in the hue of the person's own theme colour (ADR-117), a breathing guide of six soft petals that open as you breathe in and gather as you breathe out (in 4 s, hold 2 s, out 6 s), with a thin ring that fills and empties in time, the words below it and three dots for three breaths (ADR-162), one real-life comparison (for example thumb travel against a landmark, or the time as pages of a book), one of 36 short invitations, and **Do something real** choices (walk, read, drink water, stretch, call someone, step outside) that go Home with a short encouragement. A lifetime count of those choices is shown; it is not a streak. "Keep watching" unlocks after a configurable delay (default 3 seconds, may be zero); "I'm done" goes Home. The waiting button fills from the left as its wait runs out. Where Android 12 or later composes cross-window blur, the paused app behind the card is frosted. Blocks fill the screen with the count in a slow halo and keep their actions at the bottom; buttons sink slightly when pressed. Animations follow the system reduced-motion setting.
- Leaving supported apps for five minutes resets the break timer.

## Blocks, limits and schedules

| Tool | Behavior |
|---|---|
| Per-app short-video limit | Off, Daily limit (videos per day) or Always. When reached, the app presses Back once to leave the short-video player; the rest of the app works. Audio may continue |
| App groups | Editable named sets of installed apps. Starter groups (Reels apps, Social apps, Distracting apps, Games, Productive apps, Essentials) are suggestions and fully editable |
| Time slots | Recurring weekday periods or all day, for a group or one app, covering the whole app or only its short videos. Overnight slots belong to their start day. New slots save off until activated |
| Allow Only | During a slot or focus session, every other launchable app is covered |
| Focus sessions | 5–180 minutes, Block Apps or Allow Only, on a frozen set of apps; End works immediately |
| Covers | A full-screen cover explains which rule applies and offers "Open Attention Stats" and one "− Allow 5 min +" control: minus, plus or a sideways swipe change the minutes (5, 10 or 15) and tapping allows them (ADR-122). Covers fit any screen height without scrolling. Android Settings, Home, keyboards, the dialer and system UI are never covered |

Whole-app rules check only which app is in the foreground, never its screen content. Short-video rules apply only on recognised players; an unknown screen releases them rather than blocking the whole app. Overlapping rules show one cover with all reasons.

Development addition (ADR-125): new time slots offer **Bedtime** (10 PM–7 AM daily, ending the next day), **Study** (4–6 PM weekdays), and **Work** (9 AM–5 PM weekdays). Tapping a preset fills only days and times; choose apps and the rule separately, edit anything, then save off and enable through the existing review. Presets do not change existing slots or activate protection.

Development additions (ADR-127): **Protect → Daily video budget** offers one optional daily encounter limit across supported sources, initially off. Photos are excluded; the ad-count choice still applies. Editing stays in a draft until Review and Save, with parent approval when configured. Today shows recorded progress and explains collection gaps. At the limit, existing short-video block and temporary-visit controls apply; other app screens remain available. The total resets at local midnight, not when a visit is allowed. **Focus session** can be added to Android Quick Settings; it opens the existing review or active-session page after unlock and changes no rule by itself.

**Pause before opening** (ADR-128) lets you review selected supported apps and a 1–30 second pause for each. The cover offers Go home immediately and Open anyway after the timer. It checks foreground app ownership and keeps no opening history. Counting consent is separate, and continuing leaves other protection rules in effect.

**Picture-in-picture** (ADR-152): a pinned video window from an app gets a small "Paused" cover when a focus session or schedule covers that app, when you left the app through a cover, or when the window came from a short-video player that a limit, block, budget or time slot covers. The cover pauses the video with one media pause key and holds audio focus while it stays. Touches inside the window go to the cover; the rest of the phone stays usable. Close the window from the media notification or by opening the app. Short videos watched in a pinned window are not counted, because the window shows no item details (F-12). Opening-pause covers now also pause audio while they are shown.

**Parent summary** (ADR-129) opens from Protect with Protection Lock approval and shows recorded video encounters from the last completed week. A separate choice records the most recent Accessibility disconnection the app observed on this phone. Android lifecycle events can cause disconnections, and some disconnections are missed. Today and Insights remain available.

## Protection Lock

Optional parental lock (ADR-111, ADR-113, ADR-117, ADR-120, ADR-121), under **Protect → Parent approval**.

- Two exclusive ways to approve, shown as two tabs like the schedule views: **Phone fingerprint** and **App PIN**. A status card says whether the lock is on and which way approves; a dot marks the tab in use, and the other tab offers to switch.
- **Phone fingerprint:** "Turn on with fingerprint" opens the system prompt at once, and one touch turns the lock on. A backup phrase is recommended afterwards but optional on Android 11 and later (Android 8–10 asks for one). Any fingerprint saved on the phone approves, so this suits phones where only parents' fingerprints are saved; Android cannot tell an app which finger was used and does not let apps register their own. Adding a fingerprint invalidates the lock's key and pauses approval until a parent resets it: with a backup phrase saved, only the phrase resets it; with none, the phone's screen lock does. Face and the phone's code can be added as extras next to fingerprint (off by default); they never authorize changes.
- **App PIN:** a 4–12 digit PIN or a 3×3 dot pattern (minimum 4 dots) that works only in this app, set up step by step like a phone's own lock: choose a PIN or pattern, confirm it on its own page, then add one backup phrase (3+ characters; up to two more optional). A final page confirms the lock is on. Changing the PIN or pattern asks for the current one first; "Forgot PIN?" resets it with a backup phrase.
- Switching is one flow from the other tab: to fingerprint, enter the current PIN or pattern, then touch the sensor (the key is deleted, phrases stay); to an app PIN, choose and confirm it, then touch the sensor (fingerprint stops approving). Locks from earlier builds that hold a key plus phone shortcuts keep working and offer "Stop phone unlock approving".
- Approval: in fingerprint mode the system prompt opens by itself; in app PIN mode the page asks for the PIN or pattern.
- The parent chooses which changes are protected: allowances, ending focus, editing or removing rules and groups, turning sources or protection off, erasing history and restoring backups.
- Credentials are stored only as PBKDF2-SHA256 verifiers (10,000 rounds, so checks are instant; ADR-122) on the phone, excluded from backups and exports. Turning the lock off deletes them. Set it up again after reinstalling.
- It is not tamper-proof: Android Settings, clearing storage and uninstalling stay available.

## Auto-scroll (experimental)

- Off by default. Use **Allow Auto-Scroll** in Settings, with optional **Allow + Skip Ads** in the permission prompt. Start and Stop on the live counter control the run and preserve both Settings choices for the current service session (ADR-150).
- Swipes up once when a video finishes (numeric progress only: TikTok and Instagram player progress, YouTube Shorts seek bar) or after five seconds on an explicitly recognised photo or image post. Missing progress means waiting, never guessing (ADR-114).
- A tap, seek or manual scroll clears completion evidence. Auto-scroll waits for fresh playback and rechecks the current position before swiping. Stop ends the run. Leaving the viewer, lock, a hidden counter, revoked access or an unknown screen suspends swipes.
- Optional **Skip Ads** (separately allowed) swipes past recognised ads at once: standalone Facebook Reels ads, and TikTok, Instagram Reels and YouTube Shorts pages carrying their own "Sponsored"/"Ad" badge. Paid partnerships are not skipped. Provider "Skip Ad" buttons and ad links are never pressed (ADR-093, ADR-114).
- Never likes, comments, follows, shares or opens anything. Works independently of built-in Facebook/Instagram auto-scroll, which Settings only explains how to find (ADR-101).
- Source support: see the table in [DETECTION](DETECTION.md#supported-sources).

## Settings

The next release uses English for app copy (ADR-144). Android system screens follow the device language. Counting support depends on the language and version of each source app.

| Group | Contents |
|---|---|
| Counting | Per-app sources (each asks for consent), Pause all counting, Count ads as videos, photo encounters, video watches |
| Permissions | Accessibility (with connection state), Usage Access, battery guidance (opens Android's app settings; never changes them) |
| Display & experience | Floating counter, today's total across all apps, counter icons, auto-scroll, built-in auto-scroll guidance, Skip Ads, home-screen widgets |
| Data & privacy | Backup & restore, Erase history (three confirmations; turns automatic backup off), privacy policy |
| Appearance | System follows the device by default. Light uses white. Dark shares a near-black fill across the canvas, cards, nested panels, sheets, text fields and navigation bar. Cards and controls use a consistent 1 dp outline. Buttons and switch tracks use black. Focused text fields and enabled switches use the accent, and switch thumb position also indicates state. Blue is the default accent, and Graphite, Teal and Violet are available. Templates stay visible and save the selected preset when tapped. Expand **Custom** to edit colors, card corners, spacing, statistic size and animations, then save or discard the draft. Inset tabs reflow at large text sizes. Navigation, sheets and button motion follow the app and Android motion settings. |
| Help & feedback | Report a problem (email or GitHub issue draft with phone model and app versions only), Suggest an idea (the app's listing on VibeCodedProjects (vibedprojects.com), a GitHub issue or email; nothing attached), share, rate, welcome tour |
| About | App version, creator and publisher, source code, and offline open-source licenses for bundled components |

Templates (theme mode and accent presets) apply as soon as they are tapped; custom colours and layout are previewed and saved explicitly. Choosing a theme mode clears custom text/background colours; accent choices stay (ADR-104, ADR-119).

## Home-screen widgets

Five widgets (ADR-087): **Today Overview**, **One Stat**, **Screen Time**, **Reels by Apps** and **Hourly Rhythm**. Each placed widget is configured separately (layout, statistics and order, colours, transparency) by long-pressing it. The gallery in Settings shows each widget with example values and an **Add to Home Screen** button in the same card. Widgets read the same local history and refresh when it changes.

## Backup, restore and erase

- **Android backup** starts on unless you saved "off" (ADR-079). Only one logical history file is offered, only over client-side-encrypted transport (Android 9+, secure screen lock); device-to-device transfer is excluded.
- **Manual export/restore** uses Android's file picker. Files use a public app key: anyone holding a file can read it (ADR-073).
- **Restore** is staged and previewed, then replaces local history in one transaction. Counting and protection stay off afterwards until re-enabled.
- **Erase history** deletes all local counts, timers, events and consent records, turns counting and automatic backup off, and keeps Protection Lock. Copies already in backups or exported files remain.

See [ARCHITECTURE](ARCHITECTURE.md#backup-and-restore) for the format and [PRIVACY](PRIVACY.md) for data handling.
