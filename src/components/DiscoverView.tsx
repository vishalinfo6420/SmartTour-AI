import { useMemo, useState } from 'react';
import { Bookmark, MapPin, Search, X } from 'lucide-react';
import { HERO_VARANASI_IMG, UP_CITIES } from '../data/upTourismData';
import { recommendDestinations } from '../lib/recommender';
import type { CityName, Destination, DestinationCategory } from '../types/smarttour';

const CATEGORIES: Array<'All' | DestinationCategory> = [
  'All',
  'Historical Places',
  'Religious Places',
  'Cultural Tourism',
  'Museums',
  'Nature and Wildlife',
  'Family Tourism',
];

interface DiscoverViewProps {
  destinations: Destination[];
  savedIds: string[];
  viewedCounts: Record<string, number>;
  selectedInterests: DestinationCategory[];
  onToggleInterest: (category: DestinationCategory) => void;
  onToggleSave: (destId: string) => void;
  onRecordView: (destId: string) => void;
  onPlanCity: (city: CityName) => void;
  onShowOnMap: (dest: Destination) => void;
}

export function DiscoverView({
  destinations,
  savedIds,
  viewedCounts,
  selectedInterests,
  onToggleInterest,
  onToggleSave,
  onRecordView,
  onPlanCity,
  onShowOnMap,
}: DiscoverViewProps) {
  const [cityFilter, setCityFilter] = useState<'All' | CityName>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | DestinationCategory>('All');
  const [query, setQuery] = useState('');
  const [activeDest, setActiveDest] = useState<Destination | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return destinations.filter((d) => {
      if (cityFilter !== 'All' && d.city !== cityFilter) return false;
      if (categoryFilter !== 'All' && d.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.city.toLowerCase().includes(q) ||
        d.shortDesc.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      );
    });
  }, [destinations, cityFilter, categoryFilter, query]);

  const recommendations = useMemo(
    () =>
      recommendDestinations(
        destinations,
        selectedInterests,
        cityFilter,
        savedIds,
        viewedCounts
      ).slice(0, 4),
    [destinations, selectedInterests, cityFilter, savedIds, viewedCounts]
  );

  const openDetail = (dest: Destination) => {
    onRecordView(dest.id);
    setActiveDest(dest);
  };

  return (
    <div className="space-y-10">
      {/* Editorial Hero Section */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-ink">
        <img
          src={HERO_VARANASI_IMG}
          alt="Sunrise over the sandstone ghats and wooden boats in Varanasi, Uttar Pradesh"
          referrerPolicy="no-referrer"
          className="h-[340px] w-full object-cover object-center lg:h-[400px]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15" />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 lg:p-10">
          <p className="text-xs font-medium text-white/80">
            Uttar Pradesh Heritage Edition · 7 Curated Cities · Live Maps & Weather
          </p>
          <h1 className="mt-2 max-w-2xl font-serif text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Intelligent Travel & Event Discovery Across Uttar Pradesh
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
            Explore historic monuments, riverfront rituals, verified heritage guides, and AI-planned
            itineraries covering Lucknow, Agra, Varanasi, Ayodhya, Mathura, Vrindavan, and Prayagraj.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={() => onPlanCity(cityFilter === 'All' ? 'Varanasi' : cityFilter)}
              className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-ink hover:bg-surface-subtle transition-colors whitespace-nowrap"
            >
              Plan an AI Itinerary
            </button>
            <button
              onClick={() => setCityFilter('All')}
              className="rounded-lg border border-white/40 bg-black/25 px-5 py-2.5 text-sm font-medium text-white hover:bg-black/45 transition-colors whitespace-nowrap"
            >
              Browse All 7 Cities
            </button>
          </div>
        </div>
      </section>

      {/* City Selector Strip */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink">Featured Cities</h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              Select a city to filter landmarks, recommendations, and travel routes.
            </p>
          </div>
          {cityFilter !== 'All' && (
            <button
              onClick={() => setCityFilter('All')}
              className="text-sm font-medium text-lapis hover:underline whitespace-nowrap"
            >
              Show all cities
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
          {UP_CITIES.map((c) => {
            const active = cityFilter === c.name;
            return (
              <button
                key={c.name}
                onClick={() => setCityFilter(active ? 'All' : c.name)}
                className={`group text-left rounded-xl border transition-colors overflow-hidden bg-surface ${
                  active ? 'border-lapis ring-1 ring-lapis' : 'border-line hover:border-ink-subtle'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-surface-subtle">
                  <img
                    src={c.image}
                    alt={`${c.name}, Uttar Pradesh`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-2.5">
                  <div className="text-sm font-semibold text-ink truncate">{c.name}</div>
                  <div className="text-[11px] text-ink-subtle truncate">{c.bestSeason}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Hybrid Content + Popularity + Interaction Recommender */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">
              Personalized Hybrid Recommendations
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Combines content-based category affinity, reference popularity, and your live session
              saves/views (cold-start safe).
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.filter((c): c is DestinationCategory => c !== 'All').map((cat) => {
              const selected = selectedInterests.includes(cat);
              return (
                <button
                  key={cat}
                  onClick={() => onToggleInterest(cat)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-lapis text-white'
                      : 'bg-surface-subtle text-ink-muted hover:text-ink'
                  }`}
                >
                  {cat.replace(' Places', '').replace(' Tourism', '')}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {recommendations.map((rec) => (
            <button
              key={rec.destination.id}
              onClick={() => openDetail(rec.destination)}
              className="group flex flex-col text-left rounded-xl border border-line bg-canvas p-4 hover:border-lapis transition-colors"
            >
              <div className="text-xs text-ink-subtle">
                {rec.destination.city} · Match <span className="font-mono tabular-nums text-ink">{rec.score}%</span>
              </div>
              <div className="mt-1.5 font-serif text-lg font-semibold text-ink group-hover:text-lapis transition-colors">
                {rec.destination.name}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted line-clamp-2">
                {rec.reasons[0]}
              </p>
              <div className="mt-auto pt-3 text-[11px] font-mono tabular-nums text-ink-subtle">
                Content {rec.contentScore} · Popularity {rec.popularityScore} · Session {rec.interactionBoost}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Search & Directory Grid */}
      <section>
        <div className="flex flex-col gap-4 border-b border-line pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Destination Directory
            </h2>
            <p className="text-sm text-ink-muted tabular-nums">
              Showing {filtered.length} of {destinations.length} landmarks
              {cityFilter !== 'All' ? ` in ${cityFilter}` : ' across Uttar Pradesh'}
            </p>
          </div>
          <div className="relative w-full md:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search monument, city, or theme..."
              className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-subtle focus:border-lapis focus:outline-none"
            />
          </div>
        </div>

        {/* Interactive category filter bar */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-ink text-white'
                  : 'bg-surface border border-line text-ink-muted hover:text-ink'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="mt-8 rounded-xl border border-line bg-surface p-10 text-center">
            <p className="text-sm text-ink-muted">No destinations match your current filters.</p>
            <button
              onClick={() => {
                setCityFilter('All');
                setCategoryFilter('All');
                setQuery('');
              }}
              className="mt-3 rounded-lg bg-lapis px-4 py-2 text-sm font-medium text-white hover:bg-lapis-hover transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((dest) => {
              const isSaved = savedIds.includes(dest.id);
              return (
                <article
                  key={dest.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition-colors hover:border-ink-subtle"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-surface-subtle">
                    <img
                      src={dest.image}
                      alt={`${dest.name} in ${dest.city}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center justify-between gap-2 text-xs text-ink-subtle">
                      <span>
                        {dest.city} · {dest.category}
                      </span>
                      <button
                        onClick={() => onToggleSave(dest.id)}
                        className={`rounded-md p-1 transition-colors ${
                          isSaved
                            ? 'text-saffron'
                            : 'text-ink-subtle hover:text-ink'
                        }`}
                        aria-label={isSaved ? `Remove ${dest.name} from saved` : `Save ${dest.name}`}
                      >
                        <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <h3 className="mt-1.5 font-serif text-xl font-semibold text-ink">
                      {dest.name}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted line-clamp-2">
                      {dest.shortDesc}
                    </p>
                    <p className="mt-3 text-xs text-ink-subtle">
                      Best time: {dest.bestTime} · {dest.recommendedHours} hrs typical visit
                    </p>
                    <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4 mt-5">
                      <button
                        onClick={() => openDetail(dest)}
                        className="text-sm font-medium text-lapis hover:underline whitespace-nowrap"
                      >
                        View Details
                      </button>
                      <button
                        onClick={() => onShowOnMap(dest)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink whitespace-nowrap"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        Map
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Destination Detail Modal */}
      {activeDest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeDest.name}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-line bg-surface shadow-xl smarttour-scrollbar">
            <div className="relative h-64 w-full bg-surface-subtle">
              <img
                src={activeDest.image}
                alt={activeDest.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <button
                onClick={() => setActiveDest(null)}
                className="absolute right-4 top-4 rounded-lg bg-black/60 p-2 text-white hover:bg-black/80 transition-colors"
                aria-label="Close destination detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 space-y-5">
              <div>
                <p className="text-xs text-ink-subtle">
                  {activeDest.city} · {activeDest.category} · {activeDest.dataSource}
                </p>
                <h3 className="mt-1 font-serif text-2xl font-semibold text-ink">
                  {activeDest.name}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                  {activeDest.history}
                </p>
              </div>

              <dl className="grid grid-cols-1 gap-4 border-y border-line py-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-ink-subtle">Address</dt>
                  <dd className="mt-1 text-ink">{activeDest.address}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-subtle">Timings</dt>
                  <dd className="mt-1 text-ink">{activeDest.timings}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-subtle">Entry Fee Guidance</dt>
                  <dd className="mt-1 text-ink">{activeDest.entryFeeNote}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-subtle">Coordinates</dt>
                  <dd className="mt-1 font-mono text-xs tabular-nums text-ink">
                    {activeDest.lat.toFixed(4)}° N, {activeDest.lon.toFixed(4)}° E
                  </dd>
                </div>
              </dl>

              <div>
                <h4 className="text-sm font-semibold text-ink">Nearby Attractions</h4>
                <p className="mt-1 text-sm text-ink-muted">
                  {activeDest.nearbyAttractions.join(' · ')}
                </p>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-ink">Travel Tips</h4>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-ink-muted">
                  {activeDest.travelTips.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
                <button
                  onClick={() => {
                    onShowOnMap(activeDest);
                    setActiveDest(null);
                  }}
                  className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-surface-subtle transition-colors whitespace-nowrap"
                >
                  Open on Map
                </button>
                <button
                  onClick={() => {
                    onPlanCity(activeDest.city);
                    setActiveDest(null);
                  }}
                  className="rounded-lg bg-lapis px-4 py-2 text-sm font-medium text-white hover:bg-lapis-hover transition-colors whitespace-nowrap"
                >
                  Plan {activeDest.city} Trip
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
