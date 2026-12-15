# Roadmap

Planned work after 1.1.0, most valuable first within each group. Development progress is marked explicitly; nothing is promised by a date; each item ships only with fixtures, phone checks and, where it changes what the app reads or does, an updated privacy policy, Data safety answers and accessibility declaration. Decisions that bind these plans are in [DECISIONS](DECISIONS.md); the current state is in [STATUS](STATUS.md).

## Next release candidates

| Idea | Why it matters | Notes |
|---|---|---|
| **Pause before opening** | A short, calm pause when a chosen short-video app opens ("Open anyway" after a few breaths, or pick something real). Interrupting the automatic open is the single strongest habit lever and works before the first video, not after the tenth | Settings review, countdown, Open anyway and immediate Go home passed on YouTube (ADR-128). Go home also passed while all counting was paused. Per-source consent withdrawal, overlapping rules and lifecycle checks remain |
| **Daily budget** | One short-video budget across all apps, with a calm view of progress | Shared daily encounter budget implemented on `develop` (ADR-127). Parent-approved save, cover persistence, Okay/Back and the five-minute allowance and expiry passed on YouTube Shorts. Today progress explains gaps. The earlier streak proposal conflicts with ADR-019 and stays deferred (ADR-125) |
| **Weekly reflection** | An on-device recap of the two most recent completed weeks, leading sources, peak hours and a mindful-break suggestion | Reflection, suggestion review and a single queued Sunday alarm passed on the current Android 17 phone preview (ADR-126, ADR-130, ADR-131). The reminder delivered, opened Insights, rescheduled on a time-zone change and recovered after reboot on an Android 17 emulator. Physical delivery, secure lock-screen visibility and reboot recovery remain open |
| **One-tap presets** | Ready-made Bedtime, Study and Work time slots and Quick Settings access to focus or counter display | All three preset drafts passed phone smoke checks. On Android 17, Study kept its time after weekday edits, saved off and stayed off when activation was cancelled (ADR-125). Parent approval and enabled enforcement remain open. Live-counter display tile implemented (ADR-126), phone toggle/restore smoke check passed; lock-screen and lifecycle qualification remain. Focus tile opened the existing review on Android 17 (ADR-127). Lock-screen and active-session qualification remain |
| **Languages** | Translated app text and detection fixtures | Next release is English-only. Existing shared catalogs are kept for a future decision based on user demand or maintainer direction (ADR-144). Counting qualification requires captures for each source version and language |
| **Permission activity** | Named notification-shade alerts and an in-app timeline for actual camera, microphone and location access | Requires a supported cross-app event source for app identity, timestamps, available durations and default camera/dialer alert exclusions. Other sensors, file reads and access to sensitive input need separate sources. History would record metadata only (F-11, ADR-147) |
| **Parent summary** | A Protection Lock-protected page with the last completed week's totals and an optional on-device note of the most recent observed Accessibility disconnection | Phone approval and cancellation passed (ADR-129). Isolated Android checks cover the note's export exclusion, import rejection and clearing on applied restore. Live note consent and disconnection lifecycle qualification remain |

## Detection and sources

- Attention Stats recognized the Reels tab in Instagram 457.0.0.55.73 and recorded a video and an ad. Exact counting on that route, Facebook auto-scroll, and TikTok regional and Lite builds still need qualification.
- More sources and entry routes (for example short videos inside Reddit, X, LinkedIn and Pinterest), each with fixtures and live checks.
- Watch statistics cover every source (ADR-153): player clock or progress fraction with measurement on, otherwise time on screen. Qualify completions, paused playback, seeks and manual page changes by source and app version, and look for progress signals in Facebook Reels and Snapchat Spotlight.
- Non-English seek-bar readings for YouTube auto-scroll.

## Quality and platform

- R8 is enabled for release builds (ADR-138). The unsigned APK/AAB with the English copy and permission shortcut removal passed static audit and release lint. Signed phone startup and upgrade qualification remain.
- Seven-day battery and CPU baseline (ADR-112). Read-only sampling passed a phone pilot, and the current arm64 preview has an opening sample. Collect comparable on-battery periods using the [baseline procedure](../CONTRIBUTING.md#battery-and-cpu-baseline).
- Focus recovery passed Android 17 owner checks with synthetic earlier-boot records. Persisted schedules passed spring-forward, fall-back and time-zone cases using explicit timestamps on Android 17. Actual reboot, time-zone changes and daylight-saving transitions remain open.
- Break and block actions passed attached-view checks at 200% text in a 320 × 480 dp test viewport on Android 17. Spoken TalkBack and covers on a physically short phone remain open.
- Tablet and foldable layouts.

## Data and backup

- Selective export scopes and summary-only archives (ADR-026), and a shareable summary for a coach or parent.
- Per-app network usage, notification metadata and other usage families (ADR-085), each behind its own consent.
- App Activity screen (camera, microphone and network context): needs feasibility work, as most of it has no public Android API for other apps.
- Future multi-device merge using the recorded fact origins (ADR-050, ADR-074).

## Not planned

iOS, web, desktop or browser-extension clients (ADR-024), direct Google Drive backup (F-05), cloud accounts, ads or analytics.
