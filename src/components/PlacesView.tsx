import { useMemo, useState } from 'react';
import { Globe, RefreshCw, Search } from 'lucide-react';
import { UP_CITIES } from '../data/upTourismData';
import type { CityName, PlaceKind, PlaceListing } from '../types/smarttour';

interface PlacesViewProps {
  places: PlaceListing[];
  onAddOsmPlaces: (newPlaces: PlaceListing[]) => void;
}

export function PlacesView({ places, onAddOsmPlaces }: PlacesViewProps) {
  const [city, setCity] = useState<'All' | CityName>('All');
  const [kind, setKind] = useState<'All' | PlaceKind>('All');
  const [budget, setBudget] = useState<'All' | 'Budget' | 'Mid-Range' | 'Premium'>('All');
  const [query, setQuery] = useState('');
  const [liveCity, setLiveCity] = useState<CityName>('Lucknow');
  const [liveType, setLiveType] = useState<'hotel' | 'restaurant'>('hotel');
  const [fetchingOsm, setFetchingOsm] = useState(false);
  const [osmMessage, setOsmMessage] = useState<string | null>(null);
  const [osmError, setOsmError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return places.filter((p) => {
      if (city !== 'All' && p.city !== city) return false;
      if (kind !== 'All' && p.kind !== kind) return false;
      if (budget !== 'All' && p.budgetTier !== budget) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.cuisineOrType.toLowerCase().includes(q) ||
        p.area.toLowerCase().includes(q)
      );
    });
  }, [places, city, kind, budget, query]);

  const fetchLiveOverpass = async () => {
    const cityInfo = UP_CITIES.find((c) => c.name === liveCity);
    if (!cityInfo) return;
    setFetchingOsm(true);
    setOsmMessage(null);
    setOsmError(null);
    try {
      const resp = await fetch(
        `/api/places/overpass?lat=${cityInfo.lat}&lon=${cityInfo.lon}&type=${liveType}&city=${encodeURIComponent(liveCity)}`
      );
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Overpass API failed.');
      const incoming = (data.places ?? []) as PlaceListing[];
      onAddOsmPlaces(incoming);
      setCity(liveCity);
      setKind(liveType === 'hotel' ? 'Hotel' : 'Restaurant');
      setOsmMessage(
        `Synced ${incoming.length} live ${liveType} listing(s) near ${liveCity} from OpenStreetMap Overpass API (duplicates skipped).`
      );
    } catch (err) {
      setOsmError(err instanceof Error ? err.message : 'Unable to fetch OpenStreetMap data.');
    } finally {
      setFetchingOsm(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-line pb-4">
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Hotels & Restaurants Discovery
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Curated official-reference listings merged with live OpenStreetMap Overpass API queries,
          deduplication, and explicit source attribution.
        </p>
      </div>

      {/* Live Overpass API Connector */}
      <div className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Fetch Live OpenStreetMap Places (Overpass API)
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Pulls real nearby nodes within 4.5 km of city center without inventing ratings or prices.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={liveCity}
              onChange={(e) => setLiveCity(e.target.value as CityName)}
              className="rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink"
            >
              {UP_CITIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={liveType}
              onChange={(e) => setLiveType(e.target.value as 'hotel' | 'restaurant')}
              className="rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink"
            >
              <option value="hotel">Hotels & Guest Houses</option>
              <option value="restaurant">Restaurants</option>
            </select>
            <button
              onClick={fetchLiveOverpass}
              disabled={fetchingOsm}
              className="inline-flex items-center gap-2 rounded-lg bg-lapis px-4 py-2 text-xs font-medium text-white hover:bg-lapis-hover disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${fetchingOsm ? 'animate-spin' : ''}`} />
              {fetchingOsm ? 'Fetching OSM...' : 'Sync Live Places'}
            </button>
          </div>
        </div>
        {osmMessage && <p className="mt-3 text-xs font-medium text-lapis">{osmMessage}</p>}
        {osmError && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{osmError}</p>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-surface-subtle p-1">
            {(['All', 'Hotel', 'Restaurant'] as const).map((k) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  kind === k ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {k === 'All' ? 'All Places' : `${k}s`}
              </button>
            ))}
          </div>

          <select
            value={city}
            onChange={(e) => setCity(e.target.value as 'All' | CityName)}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink"
          >
            <option value="All">All Cities</option>
            {UP_CITIES.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={budget}
            onChange={(e) =>
              setBudget(e.target.value as 'All' | 'Budget' | 'Mid-Range' | 'Premium')
            }
            className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink"
          >
            <option value="All">All Budgets</option>
            <option value="Budget">Budget</option>
            <option value="Mid-Range">Mid-Range</option>
            <option value="Premium">Premium</option>
          </select>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, cuisine, area..."
            className="w-60 rounded-lg border border-line bg-surface py-1.5 pl-8 pr-3 text-xs text-ink focus:border-lapis focus:outline-none"
          />
        </div>
      </div>

      {/* Results grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((p) => (
          <article key={p.id} className="flex flex-col rounded-xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-2 text-xs text-ink-subtle">
              <span>
                {p.city} · {p.kind} · {p.budgetTier}
              </span>
              <span className="font-medium text-ink">
                {p.verified ? 'Verified' : 'Unverified OSM'}
              </span>
            </div>
            <h3 className="mt-1.5 font-serif text-lg font-semibold text-ink">{p.name}</h3>
            <p className="mt-1 text-xs text-ink-muted">{p.area}</p>
            <p className="mt-2 text-sm text-ink">{p.cuisineOrType}</p>
            <p className="mt-2 text-xs text-ink-subtle">{p.facilities.join(' · ')}</p>

            <div className="mt-auto pt-4 mt-4 flex items-center justify-between border-t border-line text-[11px] text-ink-subtle">
              <span className="truncate pr-2">
                {p.source} · {p.lastUpdated}
              </span>
              {p.website ? (
                <a
                  href={p.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-lapis hover:underline shrink-0"
                >
                  <Globe className="h-3 w-3" />
                  Site
                </a>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
