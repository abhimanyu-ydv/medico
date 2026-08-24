/**
 * Medico Nova — clinical-tech design tokens.
 * Cyan phosphor + violet aurora on a deep navy canvas.
 */

export type ColorScheme = 'light' | 'dark';

const palette = {
  brand: '#00D4A8',
  brandDark: '#00A884',
  brandLight: '#5EFFD4',
  brandSoft: '#D1FFF4',
  accent: '#7C6CFF',
  accentSoft: '#E4E0FF',
  danger: '#FF4D6D',
  dangerSoft: '#FFE0E6',
  warn: '#FFB020',
  warnSoft: '#FFF1D0',
  ok: '#00D4A8',
  okSoft: '#D1FFF4',
  info: '#4CC9F0',
  violet: '#C77DFF',
};

export const lightColors = {
  ...palette,
  bg: '#E8F1F6',
  bgTint: '#D5E8F2',
  surface: 'rgba(255,255,255,0.72)',
  surfaceAlt: 'rgba(255,255,255,0.55)',
  surfaceSunken: 'rgba(15, 36, 56, 0.06)',
  surfaceHover: 'rgba(255,255,255,0.88)',
  border: 'rgba(15, 36, 56, 0.10)',
  borderSoft: 'rgba(15, 36, 56, 0.06)',
  borderStrong: 'rgba(15, 36, 56, 0.18)',
  text: '#071422',
  textMuted: '#3E5A70',
  textFaint: '#6E8A9E',
  textInverse: '#F4FFFC',
  overlay: 'rgba(6, 14, 28, 0.55)',
  sidebar: '#06101C',
  sidebarAlt: '#0B1A2C',
  sidebarText: '#8FB0C8',
  sidebarActive: '#12263C',
  glass: 'rgba(255,255,255,0.58)',
  focusRing: 'rgba(0,212,168,0.28)',
};

export const darkColors: typeof lightColors = {
  ...palette,
  brandSoft: 'rgba(0,212,168,0.16)',
  accentSoft: 'rgba(124,108,255,0.18)',
  dangerSoft: 'rgba(255,77,109,0.16)',
  warnSoft: 'rgba(255,176,32,0.16)',
  okSoft: 'rgba(0,212,168,0.16)',
  bg: '#050910',
  bgTint: '#08131F',
  surface: 'rgba(16, 28, 46, 0.72)',
  surfaceAlt: 'rgba(20, 34, 54, 0.55)',
  surfaceSunken: 'rgba(4, 10, 18, 0.55)',
  surfaceHover: 'rgba(28, 46, 70, 0.8)',
  border: 'rgba(140, 190, 220, 0.12)',
  borderSoft: 'rgba(140, 190, 220, 0.07)',
  borderStrong: 'rgba(140, 190, 220, 0.22)',
  text: '#E8F4FF',
  textMuted: '#93B0C8',
  textFaint: '#6A849C',
  textInverse: '#050910',
  overlay: 'rgba(2, 6, 12, 0.72)',
  sidebar: '#04080F',
  sidebarAlt: '#0A1524',
  sidebarText: '#7FA3BC',
  sidebarActive: '#12263C',
  glass: 'rgba(12, 22, 38, 0.55)',
  focusRing: 'rgba(0,212,168,0.32)',
};

export type Colors = typeof lightColors;

export const gradients = {
  brand: ['#5EFFD4', '#00B894'],
  brandDeep: ['#00D4A8', '#007A6A'],
  accent: ['#9D8CFF', '#5B4CFF'],
  violet: ['#E0A6FF', '#9B5DE5'],
  sunset: ['#FFD166', '#FF6B6B'],
  danger: ['#FF8FA3', '#FF4D6D'],
  neutral: ['#8BA3B8', '#4A6278'],
  sidebar: ['#07111C', '#04101A'],
  hero: ['#041018', '#06352F', '#1A1040'],
  aurora: ['#00D4A8', '#4CC9F0', '#7C6CFF'],
} as const;

export type GradientName = keyof typeof gradients;

export const tint = {
  brand: 'rgba(0,212,168,0.14)',
  accent: 'rgba(124,108,255,0.14)',
  info: 'rgba(76,201,240,0.14)',
  ok: 'rgba(0,212,168,0.14)',
  warn: 'rgba(255,176,32,0.14)',
  danger: 'rgba(255,77,109,0.14)',
  neutral: 'rgba(140,170,190,0.10)',
};

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const radius = {
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
};

export const fontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 22,
  xxl: 30,
  display: 42,
};

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export const fontFamily = {
  sans: 'Outfit, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
  mono: 'JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace',
};

export const shadow = {
  xs: {
    shadowColor: '#041018',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  card: {
    shadowColor: '#00D4A8',
    shadowOpacity: 0.08,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
  hover: {
    shadowColor: '#7C6CFF',
    shadowOpacity: 0.22,
    shadowRadius: 36,
    shadowOffset: { width: 0, height: 16 },
    elevation: 10,
  },
  raised: {
    shadowColor: '#00D4A8',
    shadowOpacity: 0.28,
    shadowRadius: 48,
    shadowOffset: { width: 0, height: 18 },
    elevation: 14,
  },
};

export const glow = (color: string, opacity = 0.45) => ({
  shadowColor: color,
  shadowOpacity: opacity,
  shadowRadius: 24,
  shadowOffset: { width: 0, height: 10 },
  elevation: 8,
});

export const glassStyle = {
  backdropFilter: 'blur(28px) saturate(160%)',
  WebkitBackdropFilter: 'blur(28px) saturate(160%)',
} as const;

export const breakpoint = {
  phone: 0,
  tablet: 760,
  desktop: 1100,
  wide: 1500,
};
