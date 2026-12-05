export type ThemeId = 'palms';

export interface VibelyTheme {
  id: ThemeId;
  name: string;
  tagline: string;
  isLight: boolean;
  swatches: [string, string, string];
}

export const PALMS_THEME: VibelyTheme = {
  id: 'palms',
  name: 'Palms & Emerald',
  tagline: 'Daylight editorial',
  isLight: true,
  swatches: ['#F7F5F0', '#0A5C46', '#B45309'],
};

export const VIBELY_THEMES: VibelyTheme[] = [PALMS_THEME];

export const THEME_STORAGE_KEY = 'vibely_theme_v1';

export function getStoredTheme(): ThemeId {
  return 'palms';
}

export function applyThemeToDocument(themeId: ThemeId = 'palms'): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-vibely-theme', themeId);
}
