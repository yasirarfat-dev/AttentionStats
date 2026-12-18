import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'sun'
  | 'walk'
  | 'bolt'
  | 'shield'
  | 'lock'
  | 'code'
  | 'phone'
  | 'noads'
  | 'cloudoff'
  | 'check'
  | 'chevron'
  | 'clock'
  | 'play'
  | 'image'
  | 'launch'
  | 'pause'
  | 'bell'
  | 'block'
  | 'eye'
  | 'battery'
  | 'chart'
  | 'bug'
  | 'heart'
  | 'trash'
  | 'info'
  | 'spark'
  | 'idea'
  | 'layers'
  | 'hud'
  | 'timer'
  | 'scroll'
  | 'grid'
  | 'archive'
  | 'share'
  | 'book'
  | 'home';

/** Simple 24px line icons; colour comes from the caller so they follow the theme. */
export function Icon({
  name,
  size = 22,
  color,
}: {
  name: IconName;
  size?: number;
  color: string;
}) {
  const stroke = {
    stroke: color,
    strokeWidth: 1.8,
    fill: 'none',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      {name === 'sun' && (
        <>
          <Circle cx={12} cy={12} r={4} {...stroke} />
          <Path
            d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"
            {...stroke}
          />
        </>
      )}
      {name === 'walk' && (
        // Footprints, adapted from Lucide (ISC); see Open-source licenses.
        <Path
          d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0zM20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0zM16 17h4M4 13h4"
          {...stroke}
        />
      )}
      {name === 'bolt' && <Path d="M13 2L4 14h7l-1 8L20 9h-7V2z" {...stroke} />}
      {name === 'shield' && (
        <Path
          d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6l7-3z"
          {...stroke}
        />
      )}
      {name === 'lock' && (
        <>
          <Rect x={5} y={10.5} width={14} height={10} rx={2.5} {...stroke} />
          <Path d="M8 10.5V8a4 4 0 018 0v2.5" {...stroke} />
        </>
      )}
      {name === 'code' && <Path d="M9 7l-5 5 5 5M15 7l5 5-5 5" {...stroke} />}
      {name === 'phone' && (
        <>
          <Rect x={7} y={2.5} width={10} height={19} rx={2.5} {...stroke} />
          <Path d="M11 18.5h2" {...stroke} />
        </>
      )}
      {name === 'noads' && (
        <>
          <Circle cx={12} cy={12} r={8.5} {...stroke} />
          <Path d="M6 6l12 12" {...stroke} />
        </>
      )}
      {name === 'cloudoff' && (
        <Path
          d="M7.5 18h9a4 4 0 00.9-7.9A6 6 0 006.2 9.3 4.4 4.4 0 007.5 18zM4 4l16 16"
          {...stroke}
        />
      )}
      {name === 'check' && <Path d="M5 12.5l4.5 4.5L19 7.5" {...stroke} />}
      {name === 'chevron' && <Path d="M9.5 6l6 6-6 6" {...stroke} />}
      {name === 'clock' && (
        <>
          <Circle cx={12} cy={12} r={8.5} {...stroke} />
          <Path d="M12 7.5V12l3 2" {...stroke} />
        </>
      )}
      {name === 'play' && <Path d="M8 5.5v13l10.5-6.5L8 5.5z" {...stroke} />}
      {name === 'image' && (
        <>
          <Rect x={3} y={4} width={18} height={16} rx={3} {...stroke} />
          <Circle cx={8.5} cy={9} r={1.25} {...stroke} />
          <Path d="m4 17 4-4 3 3 4.5-5 4.5 5" {...stroke} />
        </>
      )}
      {name === 'launch' && (
        <Path
          d="M13 4h7v7M20 4l-9 9M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"
          {...stroke}
        />
      )}
      {name === 'pause' && <Path d="M9 6v12M15 6v12" {...stroke} />}
      {name === 'bell' && (
        <Path
          d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 1.5h-15L6 16.5zM10 20.5h4"
          {...stroke}
        />
      )}
      {name === 'block' && (
        <>
          <Rect x={4} y={4} width={16} height={16} rx={4} {...stroke} />
          <Path d="M8 8l8 8" {...stroke} />
        </>
      )}
      {name === 'eye' && (
        <>
          <Path
            d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"
            {...stroke}
          />
          <Circle cx={12} cy={12} r={3} {...stroke} />
        </>
      )}
      {name === 'battery' && (
        <>
          <Rect x={3} y={7.5} width={16} height={9} rx={2} {...stroke} />
          <Path d="M21 10.5v3M6.5 10.5v3M9.5 10.5v3" {...stroke} />
        </>
      )}
      {name === 'chart' && (
        <Path d="M5 19V11M10 19V6M15 19v-5M20 19V9" {...stroke} />
      )}
      {name === 'bug' && (
        <>
          <Rect x={8} y={7} width={8} height={12} rx={4} {...stroke} />
          <Path
            d="M12 7V5M5 10h3M16 10h3M5 15h3M16 15h3M9.5 4.5L8 3M14.5 4.5L16 3"
            {...stroke}
          />
        </>
      )}
      {name === 'heart' && (
        <Path
          d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0112 7.3 4.3 4.3 0 0119.5 10c0 5.4-7.5 10-7.5 10z"
          {...stroke}
        />
      )}
      {name === 'trash' && (
        <Path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" {...stroke} />
      )}
      {name === 'info' && (
        <>
          <Circle cx={12} cy={12} r={8.5} {...stroke} />
          <Path d="M12 11v5.5M12 7.8v.2" {...stroke} />
        </>
      )}
      {name === 'spark' && (
        <Path
          d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"
          {...stroke}
        />
      )}
      {name === 'idea' && (
        // Adapted from Lucide "lightbulb" (ISC License; see NOTICE).
        <Path
          d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4"
          {...stroke}
        />
      )}
      {name === 'layers' && (
        <Path
          d="M12 4l8.5 4.5L12 13 3.5 8.5 12 4zM3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5"
          {...stroke}
        />
      )}
      {name === 'hud' && (
        <>
          <Rect x={6} y={2.5} width={12} height={19} rx={2.5} {...stroke} />
          <Rect x={8.5} y={5.5} width={7} height={3.5} rx={1.75} {...stroke} />
        </>
      )}
      {name === 'timer' && (
        <>
          <Circle cx={12} cy={13.5} r={7.5} {...stroke} />
          <Path d="M12 10v3.5l2.5 1.5M10 2.5h4M12 2.5V6" {...stroke} />
        </>
      )}
      {name === 'scroll' && (
        <Path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4" {...stroke} />
      )}
      {name === 'grid' && (
        <>
          <Rect x={4} y={4} width={7} height={7} rx={2} {...stroke} />
          <Rect x={13} y={4} width={7} height={7} rx={2} {...stroke} />
          <Rect x={4} y={13} width={7} height={7} rx={2} {...stroke} />
          <Rect x={13} y={13} width={7} height={7} rx={2} {...stroke} />
        </>
      )}
      {name === 'archive' && (
        <>
          <Rect x={3.5} y={4} width={17} height={5} rx={1.5} {...stroke} />
          <Path
            d="M5 9v9.5A1.5 1.5 0 006.5 20h11a1.5 1.5 0 001.5-1.5V9M10 13h4"
            {...stroke}
          />
        </>
      )}
      {name === 'share' && (
        <>
          <Circle cx={18} cy={5} r={2.5} {...stroke} />
          <Circle cx={6} cy={12} r={2.5} {...stroke} />
          <Circle cx={18} cy={19} r={2.5} {...stroke} />
          <Path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" {...stroke} />
        </>
      )}
      {name === 'book' && (
        <Path
          d="M12 6.5C10 5 7.5 4.5 4 4.5v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-14c-3.5 0-6 .5-8 2zM12 6.5v14"
          {...stroke}
        />
      )}
      {name === 'home' && (
        <Path
          d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 01-1.5 1.5h-4v-6h-5v6h-4A1.5 1.5 0 014 19v-8.5z"
          {...stroke}
        />
      )}
    </Svg>
  );
}
