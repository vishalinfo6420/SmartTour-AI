import { useEffect, useMemo, useState } from 'react';
import { Cloud, Droplets, Navigation, RefreshCw, Wind } from 'lucide-react';
import { UP_CITIES } from '../data/upTourismData';
import { haversineKm } from '../lib/recommender';
import type { CityName, Destination, WeatherData } from '../types/smarttour';
import { LeafletMap, type MapMarkerItem } from './LeafletMap';

interface MapWeatherViewProps {
  destinations: Destination[];
  focusedDest: Destination | null;
}

export function MapWeatherView({ destinations, focusedDest }: MapWeatherViewProps) {
  const [selectedCity, setSelectedCity] = useState<CityName>(focusedDest?.city ?? 'Varanasi');
  const [originDestId, setOriginDestId] = useState<string>('dest-bara-imambara');
  const [targetDestId, setTargetDestId] = useState<string>(focusedDest?.id ?? 'dest-dashashwamedh');
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  useEffect(() => {
    if (focusedDest) {
      setSelectedCity(focusedDest.city);
      setTargetDestId(focusedDest.id);
    }
  }, [focusedDest]);

  const validOrigin =
    destinations.find((d) => d.id === originDestId) ?? destinations[0];
  const validTarget =
    destinations.find((d) => d.id === targetDestId) ?? destinations[2] ?? destinations[0];

  const fetchWeather = async (city: CityName) => {
    const info = UP_CITIES.find((c) => c.name === city);
    if (!info) return;
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const resp = await fetch(
        `/api/weather?lat=${info.lat}&lon=${info.lon}&city=${encodeURIComponent(info.name)}`
      );
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Weather service returned an error.');
      }
      setWeather(data as WeatherData);
    } catch (err) {
      setWeather(null);
      setWeatherError(err instanceof Error ? err.message : 'Unable to reach Open-Meteo.');
    } finally {
      setWeatherLoading(false);
    }
  };

  useEffect(() => {
    fetchWeather(selectedCity);
  }, [selectedCity]);

  const markers: MapMarkerItem[] = useMemo(() => {
    const routeIds = new Set([validOrigin.id, validTarget.id]);
    if (routeIds.size === 2 && validOrigin.id !== validTarget.id) {
      return [
        {
          id: validOrigin.id,
          label: validOrigin.name,
          sublabel: `Origin · ${validOrigin.city}`,
          lat: validOrigin.lat,
          lon: validOrigin.lon,
          kind: 'stop',
          orderNumber: 1,
        },
        {
          id: validTarget.id,
          label: validTarget.name,
          sublabel: `Destination · ${validTarget.city}`,
          lat: validTarget.lat,
          lon: validTarget.lon,
          kind: 'stop',
          orderNumber: 2,
        },
      ];
    }

    return destinations
      .filter((d) => d.city === selectedCity)
      .map((d) => ({
        id: d.id,
        label: d.name,
        sublabel: `${d.city} · ${d.category}`,
        lat: d.lat,
        lon: d.lon,
        kind: 'destination' as const,
      }));
  }, [destinations, selectedCity, validOrigin, validTarget]);

  const routeDistanceKm = haversineKm(
    validOrigin.lat,
    validOrigin.lon,
    validTarget.lat,
    validTarget.lon
  );
  const estRoadKm = Math.round(routeDistanceKm * 1.18);
  const estDriveHours = Math.max(0.2, estRoadKm / 52).toFixed(1);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">
            Maps, Routes & Live Weather
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Interactive OpenStreetMap layers, route distance estimation, and real-time Open-Meteo
            forecasts across Uttar Pradesh.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {UP_CITIES.map((c) => (
            <button
              key={c.name}
              onClick={() => setSelectedCity(c.name)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                selectedCity === c.name
                  ? 'bg-lapis text-white'
                  : 'bg-surface border border-line text-ink-muted hover:text-ink'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Map & Route Estimator */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-xl border border-line bg-surface p-5">
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs text-ink-subtle">
                Route Start Landmark
                <select
                  value={validOrigin.id}
                  onChange={(e) => setOriginDestId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
                >
                  {destinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.city} — {d.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs text-ink-subtle">
                Route End Landmark
                <select
                  value={validTarget.id}
                  onChange={(e) => setTargetDestId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
                >
                  {destinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.city} — {d.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <LeafletMap
              markers={markers}
              showRouteLine={validOrigin.id !== validTarget.id}
              heightClass="h-[440px]"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4 text-sm">
              <div className="flex items-center gap-2 text-ink">
                <Navigation className="h-4 w-4 text-lapis" />
                <span>
                  {validOrigin.city} to {validTarget.city}
                </span>
              </div>
              <div className="font-mono text-xs tabular-nums text-ink-muted">
                Straight line: {routeDistanceKm} km · Approx. road: {estRoadKm} km · Est. {estDriveHours} hrs drive
              </div>
            </div>
          </div>
        </div>

        {/* Live Open-Meteo Weather Column */}
        <div className="rounded-xl border border-line bg-surface p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                {selectedCity} Weather
              </h2>
              <p className="text-xs text-ink-subtle">Live Open-Meteo Forecast</p>
            </div>
            <button
              onClick={() => fetchWeather(selectedCity)}
              disabled={weatherLoading}
              className="rounded-lg border border-line p-2 text-ink-muted hover:bg-surface-subtle hover:text-ink disabled:opacity-50 transition-colors"
              aria-label="Refresh weather"
            >
              <RefreshCw className={`h-4 w-4 ${weatherLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {weatherLoading && !weather && (
            <div className="py-12 text-center text-sm text-ink-muted">
              Fetching live forecast from Open-Meteo...
            </div>
          )}

          {weatherError && (
            <div className="my-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              {weatherError}
            </div>
          )}

          {weather && (
            <div className="mt-5 space-y-5 flex-1 flex flex-col">
              <div className="flex items-baseline justify-between">
                <div>
                  <div className="font-mono text-4xl font-semibold tabular-nums text-ink">
                    {weather.current.temperatureC}°C
                  </div>
                  <div className="mt-1 text-sm text-ink-muted">{weather.current.condition}</div>
                </div>
                <Cloud className="h-9 w-9 text-lapis" />
              </div>

              <div className="grid grid-cols-2 gap-3 border-y border-line py-3.5 text-sm">
                <div className="flex items-center gap-2 text-ink-muted">
                  <Droplets className="h-4 w-4 text-ink-subtle" />
                  <span className="tabular-nums">{weather.current.humidity}% humidity</span>
                </div>
                <div className="flex items-center gap-2 text-ink-muted">
                  <Wind className="h-4 w-4 text-ink-subtle" />
                  <span className="tabular-nums">{weather.current.windSpeedKmh} km/h wind</span>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-medium text-ink-subtle">5-Day Outlook</h3>
                <ul className="mt-2 divide-y divide-line text-sm">
                  {weather.daily.map((day) => (
                    <li key={day.date} className="flex items-center justify-between py-2.5">
                      <div>
                        <div className="font-medium text-ink">{day.date}</div>
                        <div className="text-xs text-ink-subtle">{day.condition}</div>
                      </div>
                      <div className="text-right font-mono text-xs tabular-nums">
                        <div className="text-ink font-medium">
                          {day.tempMaxC}° / {day.tempMinC}°
                        </div>
                        <div className="text-ink-subtle">Rain {day.precipProbPct}%</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-auto pt-3 text-[11px] text-ink-subtle border-t border-line">
                {weather.source} · Updated {new Date(weather.fetchedAt).toLocaleTimeString()}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
