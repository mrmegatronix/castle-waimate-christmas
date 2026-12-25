// Dynamic Waimate, NZ weather (Open-Meteo) & Pacific/Auckland time-of-day
const WAIMATE_LAT = -44.7283;
const WAIMATE_LON = 171.0388;

const WMO_LABELS = {
  0: { label: 'Clear Sky', icon: '☀️', rain: 0, clouds: 0.05 },
  1: { label: 'Mainly Clear', icon: '🌤️', rain: 0, clouds: 0.2 },
  2: { label: 'Partly Cloudy', icon: '⛅', rain: 0, clouds: 0.45 },
  3: { label: 'Overcast', icon: '☁️', rain: 0, clouds: 0.8 },
  45: { label: 'Foggy', icon: '🌫️', rain: 0, clouds: 0.7 },
  48: { label: 'Misty', icon: '🌫️', rain: 0, clouds: 0.7 },
  51: { label: 'Light Drizzle', icon: '🌦️', rain: 0.3, clouds: 0.75 },
  53: { label: 'Drizzle', icon: '🌦️', rain: 0.45, clouds: 0.8 },
  55: { label: 'Heavy Drizzle', icon: '🌧️', rain: 0.6, clouds: 0.85 },
  61: { label: 'Light Rain', icon: '🌧️', rain: 0.55, clouds: 0.85 },
  63: { label: 'Rain', icon: '🌧️', rain: 0.8, clouds: 0.9 },
  65: { label: 'Heavy Rain', icon: '⛈️', rain: 1.0, clouds: 0.95 },
  80: { label: 'Rain Showers', icon: '🌦️', rain: 0.6, clouds: 0.8 },
  81: { label: 'Showers', icon: '🌧️', rain: 0.8, clouds: 0.9 },
  82: { label: 'Heavy Showers', icon: '⛈️', rain: 1.0, clouds: 0.95 },
  95: { label: 'Thunderstorm', icon: '⛈️', rain: 1.0, clouds: 1.0 },
};

export function getWaimateTime() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-NZ', {
    timeZone: 'Pacific/Auckland',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const hour = parseInt(parts.hour, 10) || 18;
  const minute = parseInt(parts.minute, 10) || 0;
  const decimalHour = hour + minute / 60;
  return {
    hh: String(hour).padStart(2, '0'),
    mm: String(minute).padStart(2, '0'),
    decimalHour,
    isNight: decimalHour < 6 || decimalHour >= 21.2,
    isTwilight: (decimalHour >= 5.5 && decimalHour < 7.2) || (decimalHour >= 19.5 && decimalHour < 21.5),
  };
}

export function computeSkyTheme(decimalHour, weather) {
  const cloudDim = 1 - (weather.clouds || 0) * 0.35;
  // NZ Summer Christmas: sunrise ~05:45, sunset ~21:15
  if (decimalHour >= 7.2 && decimalHour < 18.8) {
    return {
      phase: 'Day',
      skyTop: 0x3b82f6,
      skyBottom: 0xbae6fd,
      fog: 0x93c5fd,
      ambient: 0xffffff,
      ambientIntensity: 0.65 * cloudDim,
      sunColor: 0xfff7ed,
      sunIntensity: 1.15 * cloudDim,
      stars: 0,
      sunElevation: Math.sin(((decimalHour - 6) / 15) * Math.PI),
    };
  }
  if (decimalHour >= 18.8 && decimalHour < 21.4) {
    return {
      phase: 'Golden Dusk',
      skyTop: 0x1e1b4b,
      skyBottom: 0xf97316,
      fog: 0x4338ca,
      ambient: 0xfdba74,
      ambientIntensity: 0.55 * cloudDim,
      sunColor: 0xfb923c,
      sunIntensity: 0.85 * cloudDim,
      stars: 0.45,
      sunElevation: 0.18,
    };
  }
  if (decimalHour >= 5.2 && decimalHour < 7.2) {
    return {
      phase: 'Dawn',
      skyTop: 0x312e81,
      skyBottom: 0xf472b6,
      fog: 0x6366f1,
      ambient: 0xfbcfe8,
      ambientIntensity: 0.55 * cloudDim,
      sunColor: 0xfde68a,
      sunIntensity: 0.75 * cloudDim,
      stars: 0.3,
      sunElevation: 0.15,
    };
  }
  return {
    phase: 'Christmas Night',
    skyTop: 0x050816,
    skyBottom: 0x0f172a,
    fog: 0x0b1120,
    ambient: 0x93c5fd,
    ambientIntensity: 0.38,
    sunColor: 0xbfdbfe,
    sunIntensity: 0.42,
    stars: 1.0,
    sunElevation: -0.2,
  };
}

export async function fetchWaimateWeather() {
  const fallback = {
    tempC: 19,
    code: 1,
    label: 'Christmas Eve Breeze',
    icon: '🌤️',
    rain: 0,
    clouds: 0.2,
    windKmh: 12,
    live: false,
  };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${WAIMATE_LAT}&longitude=${WAIMATE_LON}&current=temperature_2m,weather_code,wind_speed_10m,cloud_cover&timezone=Pacific%2FAuckland`;
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return fallback;
    const data = await res.json();
    const c = data.current || {};
    const code = typeof c.weather_code === 'number' ? c.weather_code : 1;
    const meta = WMO_LABELS[code] || WMO_LABELS[2];
    return {
      tempC: Math.round(c.temperature_2m ?? 19),
      code,
      label: meta.label,
      icon: meta.icon,
      rain: meta.rain,
      clouds: typeof c.cloud_cover === 'number' ? c.cloud_cover / 100 : meta.clouds,
      windKmh: Math.round(c.wind_speed_10m ?? 10),
      live: true,
    };
  } catch {
    return fallback;
  }
}
