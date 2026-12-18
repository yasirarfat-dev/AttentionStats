import type { SettingExplanation } from './SettingsGroup';

export const settingsHelp = {
  counting: [
    {
      term: 'Counting Sources',
      detail:
        'Choose the apps whose short-video encounters you want to record. Turning a source on still asks for your agreement. Ready, off and last seen describe its current state.',
    },
    {
      term: 'Pause All Counting',
      detail:
        'Stops recording until you resume. Your saved history stays in place.',
    },
    {
      term: 'Count Ads as Videos',
      detail:
        'Includes recognized video ads in the video total. Ads remain a separate tally and can overlap media counts.',
    },
    {
      term: 'Photo Encounters',
      detail:
        'Counts recognized photos and carousels separately in enabled sources. One carousel post is one encounter.',
    },
    {
      term: 'Video Watches',
      detail:
        'Watch time adds up how long each video stayed on screen. Turn this on to time playback from the player in apps that show a progress bar or clock, which leaves out pauses and skipped parts and adds completions.',
    },
  ],
  permissions: [
    {
      term: 'Accessibility',
      detail:
        'Recognizes supported short-video screens and provides chosen protection controls. A permission grant and your source choices are separate. A disconnected service warning stays visible in its row.',
    },
    {
      term: 'Usage Access',
      detail:
        'Provides recorded whole-app time and observed app entries. It does not prove playback or attention. The badge shows whether usage measurement and Android access are both on.',
    },
    {
      term: 'Battery',
      detail:
        'Some phones stop background helpers. If counting stops, open the app’s battery settings and consider Unrestricted. This does not grant source access.',
    },
  ],
  measurement: [
    {
      term: 'Floating Counter',
      detail:
        'Shows recognized encounters for this unlock session and today over supported apps. Tap it to expand, move or pause it, or drop it on the target at the bottom to hide it until you next open a supported app. Its options choose today’s total across all apps and icons. For quick access, add the Live counter tile to your Quick Settings panel. These are display choices; counting has its own controls.',
    },
    {
      term: 'Auto-Scroll',
      detail:
        'Allow the feature here for this service session. Start and stop a run from the floating counter. Stopping there preserves your Settings choices. Missing video progress waits. Snapchat Spotlight exposes no supported video timing.',
    },
    {
      term: 'Built-in Reels Auto-Scroll',
      detail:
        'Facebook or Instagram may offer Auto-scroll in a Reel’s playback or options menu. Availability varies. The guidance row explains how to check. Stop our scrolling before enabling theirs; our Stop control cannot stop scrolling enabled inside another app.',
    },
    {
      term: 'Skip Ads',
      detail:
        'Choose Skip Ads separately or select Allow + Skip Ads in the auto-scroll permission prompt. A running session swipes past recognized ad pages in TikTok, Instagram Reels, YouTube Shorts and Facebook Reels. Turning Allow Auto-Scroll off in Settings clears this choice.',
    },
    {
      term: 'Home-Screen Widgets',
      detail:
        'Preview five widgets, then choose one to add through your launcher. Long-press a placed widget to customize its layout, stats, order, colors, transparency and appearance.',
    },
    {
      term: 'Not Measured',
      detail:
        'Text posts, likes, reactions and submitted comments are not measured.',
    },
  ],
  privacy: [
    {
      term: 'Local History',
      detail:
        'History stays encrypted on this phone. No data is sent to the developer.',
    },
    {
      term: 'Android Backup',
      detail:
        'Android-managed backup starts enabled, while saved off choices stay off. Android can transfer history to your device backup account. Open backup & restore for its current controls and recovery.',
    },
    {
      term: 'Manual Files',
      detail:
        'Manual archives use a public app key. Anyone holding a file and the app key can open it; it is not a personal password.',
    },
    {
      term: 'Erase History',
      detail:
        'Permanent local deletion requires three confirmations and turns automatic backup off. Copies already outside the app may remain.',
    },
    {
      term: 'Privacy Policy',
      detail:
        'The privacy policy opens on GitHub. Find the source code and open-source licenses in About.',
    },
  ],
  appearance: [
    {
      term: 'Templates',
      detail:
        'Choose Light, Dark or System, then Graphite, Blue, Teal or Violet accent presets. Custom text and background colors are preserved when choosing an accent preset.',
    },
    {
      term: 'Custom',
      detail:
        'Expand Custom to draft colors, layout and animations. The color canvas, hue strip, hex and RGB controls adjust text, background or accent. Layout controls adjust card corners, spacing and statistic size. Use Save appearance to apply the draft.',
    },
    {
      term: 'Gentle Animations',
      detail:
        'Adds soft tab transitions. The phone’s reduced-motion setting takes priority.',
    },
  ],
  help: [
    {
      term: 'Report a Problem',
      detail:
        'Choose Email or a GitHub issue after review. The draft includes phone model and app versions, never your history or what you watched.',
    },
    {
      term: 'Suggest an Idea',
      detail:
        'Share your idea for the app on VibeCodedProjects (vibedprojects.com), as a GitHub issue or by email. Nothing is attached automatically.',
    },
    {
      term: 'Share & Rate',
      detail:
        'Sharing opens your phone’s share sheet. Rating opens Google Play. Both are optional.',
    },
    {
      term: 'Welcome Tour',
      detail:
        'Reopens the introduction. Source and permission choices stay under your control.',
    },
  ],
} satisfies Record<string, SettingExplanation[]>;
