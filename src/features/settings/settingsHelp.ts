import type { SettingExplanation } from './SettingsGroup';

export const settingsHelp = {
  counting: [
    {
      term: 'Counting sources',
      detail:
        'Choose the apps whose short-video encounters you want to record. Turning a source on still asks for your agreement. Ready, off and last seen describe its current state.',
    },
    {
      term: 'Pause all counting',
      detail:
        'Stops recording until you resume. Your saved history stays in place.',
    },
    {
      term: 'Count ads as videos',
      detail:
        'Includes recognized video ads in the video total. Ads remain a separate tally and can overlap media counts.',
    },
  ],
  permissions: [
    {
      term: 'Accessibility',
      detail:
        'Recognizes supported short-video screens and provides chosen protection controls. A permission grant and your source choices are separate. A disconnected service warning stays visible in its row.',
    },
    {
      term: 'Usage access',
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
      term: 'Live Counter',
      detail:
        'Choose whether the floating counter appears and which numbers and icons it shows. This is a display choice; source counting has separate controls.',
    },
    {
      term: 'Photo encounters',
      detail:
        'Counts recognized photos and carousels separately in enabled sources. One carousel post is one encounter.',
    },
    {
      term: 'Video Watches',
      detail:
        'Optional measurement from short-video players that expose readable position and duration. Only confirmed playback counts toward a three-second watch. Saved measurements stay visible when collection is off.',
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
      term: 'Home-screen widgets',
      detail:
        'Preview five widgets, then choose one to add through your launcher. Long-press a placed widget to customize its layout, stats, order, colors, transparency and appearance.',
    },
    {
      term: 'Not measured',
      detail:
        'Text posts, likes, reactions and submitted comments are not measured.',
    },
  ],
  privacy: [
    {
      term: 'Local history',
      detail:
        'History stays encrypted on this phone. No data is sent to the developer.',
    },
    {
      term: 'Android backup',
      detail:
        'Android-managed backup starts enabled, while saved off choices stay off. Android can transfer history to your device backup account. Open backup & restore for its current controls and recovery.',
    },
    {
      term: 'Manual files',
      detail:
        'Manual archives use a public app key. Anyone holding a file and the app key can open it; it is not a personal password.',
    },
    {
      term: 'Erase history',
      detail:
        'Permanent local deletion requires three confirmations and turns automatic backup off. Copies already outside the app may remain.',
    },
    {
      term: 'Privacy policy',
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
      term: 'Customization',
      detail:
        'Drag across the full color canvas and hue strip. Text changes text and numbers, Background changes pages and cards, and Accent changes buttons and highlights. Hex and RGB controls provide precision. Preview before saving; text tones adapt for readability. Layout controls adjust card corners, spacing and statistic size.',
    },
    {
      term: 'Gentle animations',
      detail:
        'Adds soft tab transitions. The phone’s reduced-motion setting takes priority.',
    },
  ],
  help: [
    {
      term: 'Report a problem',
      detail:
        'Choose Email or a GitHub issue after review. The draft includes phone model and app versions, never your history or what you watched.',
    },
    {
      term: 'Suggest an idea',
      detail:
        'Share your idea for the app on VibeCodedProjects (vibedprojects.com), as a GitHub issue or by email. Nothing is attached automatically.',
    },
    {
      term: 'Share & rate',
      detail:
        'Sharing opens your phone’s share sheet. Rating opens Google Play. Both are optional.',
    },
    {
      term: 'Welcome tour',
      detail:
        'Reopens the introduction. Source and permission choices stay under your control.',
    },
  ],
} satisfies Record<string, SettingExplanation[]>;
