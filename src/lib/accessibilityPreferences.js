export const visualPreferencesKey = 'nae-accessibility-visual';

export function parseVisualPreferences(value) {
  try {
    const saved = JSON.parse(value || '{}') || {};
    const theme = ['default', 'dark', 'light'].includes(saved.theme)
      ? saved.theme : saved.contrast === true ? 'light' : 'default';
    return { theme, reducedMotion: saved.reducedMotion === true };
  } catch {
    return { theme: 'default', reducedMotion: false };
  }
}
