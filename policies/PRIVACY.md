# Attention Stats privacy policy

Last updated: 18 November 2026 · App: **Attention Stats** (`attention.stats`), for Android · Contact: **consciousbiobot@gmail.com**

Attention Stats is a free, open-source digital wellbeing app created by Yasir Arfat ([yasirarfat.com](https://yasirarfat.com)) and published on Google Play by Convenience Labs. Its [source code](https://github.com/yasirarfat-dev/AttentionStats) is public, so anyone can verify everything below.

## The short version

- **Private local storage, Android-managed backup.** No developer account, server, telemetry, advertising or automatic crash reporting. The app has no Internet permission. When available and explicitly chosen, manual export writes a file to your selected destination; that provider may upload it under its own policy. Automatic Android backup starts enabled the first time you open the app unless you already saved a choice. Turn it off in Settings → Backup & restore. Android backup must also be enabled on your phone.
- **We never receive your history automatically.** Local history is encrypted. You can disable Android backup and control manual external archives and support messages.
- **You are in control.** Features are optional. When optional Protection Lock is configured, protected in-app changes you choose, allowances and history erase require parent authorization. Android permission settings, clear storage and uninstall remain available.

## What the app uses, and why

### Accessibility service (counting and optional protection)

When you turn it on, Attention Stats uses Android's Accessibility service **only while Instagram, Facebook, YouTube, TikTok or Snapchat is on screen**. It reads the layout of the screen and its on-screen labels (for example a video's caption or author name) **in memory** to:

- recognise when a short-video player (Reels, Shorts, TikTok, Spotlight) or a video in a feed is on screen; and
- distinguish settled video/photo encounters and returns. An encounter does not establish a watch. One carousel post is one encounter.

The labels are turned into an irreversible fingerprint in memory and then discarded. The app **does not save, record or send** what you watch, captions, names, messages, what you type, passwords, screenshots, audio or video. If you allow Measure Video Watches in Settings, the app saves confirmed playback time, three-second watches and observed completions from short-video players that expose readable position and duration. Playback measurement is off by default. Missing timing stays unknown, and you can turn measurement off at any time. Saved measurements remain in your history until erased. Text posts and social-action counts are not measured in this build.

Optional app schedules check only foreground package ownership for apps or groups you choose, never their screen content. A cover keeps Attention Stats, Android Settings and Home reachable and offers a 5, 10 or 15 minute allowance (which can require the parent PIN when Protection Lock is set up); system navigation, Settings, launcher, keyboard and emergency/dialer access are excluded. Android may stop the service, so blocking is best effort.

In next-release development, a parent can approve opening a summary of the last completed week. If separately enabled, the app keeps the time of the most recent Accessibility disconnection it observed. Android or app lifecycle events can cause one, and some disconnections are missed. The note stays on this phone and is cleared by turning notes off, erasing history or restoring a backup.

You can separately turn on a Sunday reflection reminder. Android may ask for permission to show notifications. The reminder stays on this phone, opens Insights and shows no usage details. Android can delay delivery. Turning it off, erasing history or restoring a backup clears the local reminder choice and last reminder date.

The accessibility service also draws the optional floating counter, and, **only if you turn these features on**, it shows mindful-break screens, pauses the video just before a break screen with a single tap, on a visible Pause control or, in TikTok and YouTube, on the video itself, and only counts it as paused when playback progress stops (it never taps again and never presses Play; when pausing cannot be confirmed it only shows a reminder), presses Back to leave a short-video player you chose to block, covers and pauses a picture-in-picture video window when one of your rules covers that app or you left it through a cover (it reads only the window's position, app and, for a counted app, its layout IDs; it sends one standard media pause and counts nothing there), or swipes to the next video (auto-scroll), including, if you separately allow it, past a page the app itself labels as an ad. It never likes, comments, follows, messages or buys anything.

Pause-before-opening development: if you choose this separate feature for an app, Accessibility checks which application is in the foreground to recognise entries, including when that app's counting is off. It does not read a disabled source's screen content. Your chosen apps and pause durations are encrypted settings; entry state stays in memory and no entry timeline is kept. Restoring a backup leaves these pauses off.

### Usage access (optional screen time)

If you allow Usage Access, the app reads Android's app-usage events (app package names and times) to show how long you spend in each app and how often you open it.

## What is stored on your device

- For each short video counted: time, app, whether it was in a full-screen player or a feed, its kind (video, photo or ad), how long it stayed on screen, whether you had already seen it in this unlock session, the app version, and a random key derived on your device so repeat views can be recognised. No caption, name or other content is stored.
- Time a recognized surface was on screen, separate optional numeric playback evidence and, if allowed, time and observed opens per app. Watch time uses the player's clock or progress bar when you turn on watch measurement and the app shows one; otherwise it is how long each video stayed on screen, so a paused video still adds time there.
- Break and block events, and what you chose (for example "took a break").
- Your settings, consent choices and selected app-group/schedule configuration. Appearance, motion and Weekly Reflection’s starting weekday are device-local display preferences.

This data is kept in an encrypted database in the app's private storage, protected by a key in the Android Keystore. The live database, device keys and preferences are excluded from Android backup and device transfer. Unless you turn off Android-managed backup, only a bounded logical copy of your history and supported choices is offered to Android. Local history stays until you delete it.

## Automatic backup and manual files

Backup files require no password to remember. They use the app's public package name as their key; anyone who obtains a file can read or modify it. Keep manual exports in private storage and protect your cloud account. The public app key is not secret encryption protection.

Automatic Android backup initializes without an app account, password or destination setup. Previously saved off choices remain off, including after local deletion. When enabled, Android uses the backup account/provider configured on your device. Android controls timing, typically roughly nightly when eligible, and may delay or skip runs. Our agent requires Android 9 or newer, a secure screen lock and a transport reporting client-side encryption; device-to-device transfer remains excluded. Android's transport protection is separate from the public archive key. The app does not read your backup-account email or authorize the Drive API. No data is sent to the developer.

Restored files are kept in private staging for review before replacement; tracking and protection remain off until you choose to enable them. Disabling backup stops future app participation. Deleting local history disables future system backup and removes pending restores but cannot erase files or older copies already held by your provider. Manual exports are chosen through Android's file picker. In-app daily/weekly scheduling and continuous cross-device synchronization are not implemented.

## Sharing

We do not automatically receive, sell or share your activity history. Enabled activity is recorded locally; manual exports go to your chosen storage and automatic backups go to your Android backup provider. No advertising or developer analytics SDK receives it. If you tap a link (for example to this policy, GitHub, Google Play or the app's listing on VibeCodedProjects at vibedprojects.com), your browser or that service handles it under its own policy.

If you contact us or open a GitHub issue, we receive only what you choose to send. The in-app "Report a problem" form pre-fills your phone model, Android version and app versions so we can fix detection; it never includes your history. You can edit it before sending.

## Your choices and deletion

- Turn automatic backup off or on in Settings → Backup & restore. Existing provider copies may remain.
- Turn counting on or off per app, pause everything, or hide the counter at any time.
- Turn off the accessibility service or usage access in Android settings at any time.
- **Settings → Erase history** removes local counts, timers, events and settings, turns counting off and disables future automatic backups. Protection Lock stays configured; manage it in Protect. Uninstalling or clearing storage also removes local data; external backup copies may remain.

## Optional Protection Lock

Next-release development: the optional daily video budget combines existing recorded video encounters across supported sources. It excludes photos and follows your ad-count choice. Your budget settings stay in the encrypted database and can be included in backups; restoring keeps the budget off until you enable it. Reaching it uses the existing short-video block and temporary-visit controls. The Focus session Quick Settings tile opens focus for review and does not start or end a session by itself. These features add no data source or permission.

Protect → Protection Lock offers optional parent approval, off until configured, in one of two ways: the phone's fingerprint, or an app PIN or pattern that works only in this app. Verifiers for the PIN or pattern and up to three backup phrases, and the retry state, stay in private no-backup storage protected by Android Keystore. We do not receive these secrets. Android performs strong biometric authentication (for example fingerprint); the app receives the authentication result and uses an authorized cryptographic operation, without accessing biometric templates. Any fingerprint already enrolled on the device can authorize actions, so only choose phone fingerprint when those enrollments belong to the parent.

Lock credentials and biometric keys are excluded from exports and Android backup. Set up the lock again on a new installation. In-app history erase preserves Protection Lock; turn the lock off separately in Protect. The phone's screen lock approves only if a parent turns that on, and resets fingerprint approval only when no backup phrase is saved. Android settings, clear storage, uninstall and emergency access remain available; this is not tamper-proof device management.

## Children

Attention Stats is intended for people aged 13 and over and is not directed at children. It does not provide medical advice.

## Changes

If the app's data handling ever changes, we will update this policy and ask for your agreement in the app before anything new is used.

Questions: **consciousbiobot@gmail.com** · [Data deletion](DATA-DELETION.md) · [Support](SUPPORT.md)
