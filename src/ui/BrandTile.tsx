import Svg, {
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { brandPaths } from './brandPaths';

type Brand = keyof typeof brandPaths;

const byMark: Record<string, Brand> = {
  IG: 'instagram',
  f: 'facebook',
  YT: 'youtube',
  TT: 'tiktok',
  SC: 'snapchat',
};

/** The supported app a source mark stands for, if any. */
export function brandFor(mark: string): Brand | undefined {
  return byMark[mark];
}

/**
 * An app-style tile in the brand's own colours, for a supported app that is not installed (so Android has
 * no icon to give). Installed apps always show the phone's real icon instead.
 */
export function BrandTile({ brand, size }: { brand: Brand; size: number }) {
  const glyph = brandPaths[brand];
  // Glyphs are 24 units; the tile is 32. Circular and wide marks sit a little larger.
  const span = brand === 'facebook' || brand === 'youtube' ? 22 : 18;
  const at = (32 - span) / 2;
  const place = `translate(${at} ${at}) scale(${span / 24})`;
  const tile =
    brand === 'instagram'
      ? 'url(#brand-instagram)'
      : brand === 'tiktok'
        ? '#000000'
        : brand === 'snapchat'
          ? '#FFFC00'
          : '#FFFFFF';
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {brand === 'instagram' && (
        <Defs>
          <LinearGradient id="brand-instagram" x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0" stopColor="#FEDA75" />
            <Stop offset="0.3" stopColor="#FA7E1E" />
            <Stop offset="0.55" stopColor="#D62976" />
            <Stop offset="0.8" stopColor="#962FBF" />
            <Stop offset="1" stopColor="#4F5BD5" />
          </LinearGradient>
        </Defs>
      )}
      <Rect
        x="0.25"
        y="0.25"
        width="31.5"
        height="31.5"
        rx="9"
        fill={tile}
        stroke="#000000"
        strokeOpacity={tile === '#FFFFFF' ? 0.1 : 0}
        strokeWidth="0.5"
      />
      {brand === 'tiktok' && (
        <>
          <G transform={`translate(-0.7 -0.7) ${place}`}>
            <Path d={glyph} fill="#25F4EE" />
          </G>
          <G transform={`translate(0.7 0.7) ${place}`}>
            <Path d={glyph} fill="#FE2C55" />
          </G>
        </>
      )}
      <G transform={place}>
        <Path
          d={glyph}
          fill={
            brand === 'facebook'
              ? '#0866FF'
              : brand === 'youtube'
                ? '#FF0000'
                : '#FFFFFF'
          }
          stroke={brand === 'snapchat' ? '#000000' : undefined}
          strokeWidth={brand === 'snapchat' ? 1.1 : undefined}
          strokeLinejoin="round"
        />
      </G>
    </Svg>
  );
}
