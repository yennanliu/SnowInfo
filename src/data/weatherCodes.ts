/** WMO weather interpretation codes, as Open-Meteo reports them, grouped for display. */

export const WX_KINDS = [
  'clear', 'mostlyClear', 'partlyCloudy', 'overcast', 'fog', 'drizzle', 'freezingRain', 'rain',
  'lightSnow', 'snow', 'heavySnow', 'snowGrains', 'showers', 'snowShowers', 'thunder', 'unknown',
] as const;
export type WxKind = (typeof WX_KINDS)[number];

export function wxKind(code: number | null): WxKind {
  if (code === null) return 'unknown';
  if (code === 0) return 'clear';
  if (code === 1) return 'mostlyClear';
  if (code === 2) return 'partlyCloudy';
  if (code === 3) return 'overcast';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 55) return 'drizzle';
  if (code === 56 || code === 57 || code === 66 || code === 67) return 'freezingRain';
  if (code >= 61 && code <= 65) return 'rain';
  if (code === 71) return 'lightSnow';
  if (code === 73) return 'snow';
  if (code === 75) return 'heavySnow';
  if (code === 77) return 'snowGrains';
  if (code >= 80 && code <= 82) return 'showers';
  if (code === 85 || code === 86) return 'snowShowers';
  if (code >= 95 && code <= 99) return 'thunder';
  return 'unknown';
}

export const WX_ICON: Record<WxKind, string> = {
  clear: '☀️', mostlyClear: '🌤️', partlyCloudy: '⛅', overcast: '☁️', fog: '🌫️', drizzle: '🌦️',
  freezingRain: '🧊', rain: '🌧️', lightSnow: '🌨️', snow: '❄️', heavySnow: '❄️', snowGrains: '🌨️',
  showers: '🌦️', snowShowers: '🌨️', thunder: '⛈️', unknown: '·',
};

export const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
export type Compass = (typeof COMPASS)[number];

/** The compass point a wind blows from. */
export const compass = (deg: number): Compass => COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]!;
