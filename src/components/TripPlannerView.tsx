import { useEffect, useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Bookmark, Download, Trash2 } from 'lucide-react';
import { UP_CITIES } from '../data/upTourismData';
import type { CityName, Destination, TripPlan } from '../types/smarttour';
import { LeafletMap, type MapMarkerItem } from './LeafletMap';

const CHART_COLORS = ['#1e3a5f', '#b45309', '#0f766e', '#64748b', '#9f1239'];
const INTEREST_OPTIONS = [
  'Historical Monuments',
  'Spiritual & Ghats',
  'Local Cuisine',
  'Artisans & Markets',
  'Museums & Archives',
  'Family Friendly',
];

interface TripPlannerViewProps {
  destinations: Destination[];
  savedTrips: TripPlan[];
  initialCity?: CityName;
  onSaveTrip: (trip: TripPlan) => void;
  onDeleteTrip: (tripId: string) => void;
}

export function TripPlannerView({
  destinations,
  savedTrips,
  initialCity = 'Lucknow',
  onSaveTrip,
  onDeleteTrip,
}: TripPlannerViewProps) {
  const [startCity, setStartCity] = useState('Delhi');
  const [destCity, setDestCity] = useState<CityName>(initialCity);
  const [days, setDays] = useState(3);
  const [travelers, setTravelers] = useState(2);
  const [budgetInr, setBudgetInr] = useState(12000);
  const [transportMode, setTransportMode] = useState('Train + local e-rickshaw / cab');
  const [foodPreference, setFoodPreference] = useState('Vegetarian & regional specialties');
  const [accommodationTier, setAccommodationTier] = useState('Mid-Range');
  const [interests, setInterests] = useState<string[]>([
    'Historical Monuments',
    'Local Cuisine',
  ]);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTrip, setActiveTrip] = useState<TripPlan | null>(savedTrips[0] ?? null);

  useEffect(() => {
    if (initialCity) setDestCity(initialCity);
  }, [initialCity]);

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setError(null);

    const knownDestinations = destinations
      .filter((d) => d.city === destCity)
      .map((d) => ({
        name: d.name,
        category: d.category,
        lat: d.lat,
        lon: d.lon,
        timings: d.timings,
      }));

    try {
      const resp = await fetch('/api/trip-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startCity,
          destinationCity: destCity,
          days,
          travelers,
          budgetInr,
          interests,
          transportMode,
          foodPreference,
          accommodationTier,
          knownDestinations,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not generate itinerary.');

      const trip: TripPlan = {
        id: `trip-${Date.now()}`,
        title: data.title || `${days}-Day ${destCity} Itinerary`,
        startCity,
        destinationCity: destCity,
        days,
        travelers,
        budgetInr,
        interests: [...interests],
        transportMode,
        foodPreference,
        accommodationTier,
        createdAt: new Date().toISOString(),
        summary: data.summary || '',
        budgetBreakdown: data.budgetBreakdown,
        itinerary: data.itinerary || [],
        travelTips: data.travelTips || [],
      };

      setActiveTrip(trip);
      onSaveTrip(trip);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Itinerary generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const budgetChartData = useMemo(() => {
    if (!activeTrip) return [];
    const b = activeTrip.budgetBreakdown;
    return [
      { name: 'Accommodation', value: b.accommodationInr },
      { name: 'Food', value: b.foodInr },
      { name: 'Local Transport', value: b.localTransportInr },
      { name: 'Intercity Transit', value: b.intercityTransportInr },
      { name: 'Entry & Activities', value: b.entryAndActivitiesInr },
    ].filter((i) => i.value > 0);
  }, [activeTrip]);

  const mapMarkers: MapMarkerItem[] = useMemo(() => {
    if (!activeTrip) return [];
    const cityCenter = UP_CITIES.find((c) => c.name === activeTrip.destinationCity);
    const items: MapMarkerItem[] = [];
    let step = 1;
    for (const day of activeTrip.itinerary) {
      for (const act of day.activities) {
        if (typeof act.lat === 'number' && typeof act.lon === 'number') {
          items.push({
            id: `stop-${day.day}-${step}`,
            label: act.title,
            sublabel: `Day ${day.day} · ${act.time} · ${act.location}`,
            lat: act.lat,
            lon: act.lon,
            kind: 'stop',
            orderNumber: step,
          });
          step++;
        }
      }
    }
    if (items.length === 0 && cityCenter) {
      return [
        {
          id: cityCenter.name,
          label: cityCenter.name,
          sublabel: 'Itinerary city center',
          lat: cityCenter.lat,
          lon: cityCenter.lon,
          kind: 'city',
        },
      ];
    }
    return items;
  }, [activeTrip]);

  const exportTripJson = () => {
    if (!activeTrip) return;
    const blob = new Blob([JSON.stringify(activeTrip, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SmartTour-Trip-${activeTrip.destinationCity}-${activeTrip.days}d.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-line pb-4">
        <h1 className="font-serif text-3xl font-semibold text-ink">AI Trip Planner</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Generate personalized, budget-aware Uttar Pradesh itineraries powered by Gemini API with
          interactive route plotting and expense breakdowns.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-4 rounded-xl border border-line bg-surface p-5 space-y-4 h-fit"
        >
          <h2 className="font-serif text-xl font-semibold text-ink">Trip Parameters</h2>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs text-ink-subtle col-span-2">
              Starting City
              <input
                value={startCity}
                onChange={(e) => setStartCity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
              />
            </label>
            <label className="block text-xs text-ink-subtle col-span-2">
              Destination City
              <select
                value={destCity}
                onChange={(e) => setDestCity(e.target.value as CityName)}
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
              >
                {UP_CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-ink-subtle">
              Days
              <input
                type="number"
                min={1}
                max={7}
                value={days}
                onChange={(e) => setDays(Math.max(1, Math.min(7, Number(e.target.value) || 1)))}
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-mono tabular-nums text-ink"
              />
            </label>
            <label className="block text-xs text-ink-subtle">
              Travelers
              <input
                type="number"
                min={1}
                max={12}
                value={travelers}
                onChange={(e) =>
                  setTravelers(Math.max(1, Math.min(12, Number(e.target.value) || 1)))
                }
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-mono tabular-nums text-ink"
              />
            </label>
            <label className="block text-xs text-ink-subtle col-span-2">
              Total Budget Target (INR)
              <input
                type="number"
                min={2000}
                step={500}
                value={budgetInr}
                onChange={(e) => setBudgetInr(Math.max(2000, Number(e.target.value) || 5000))}
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-mono tabular-nums text-ink"
              />
            </label>
            <label className="block text-xs text-ink-subtle col-span-2">
              Transport Preference
              <input
                value={transportMode}
                onChange={(e) => setTransportMode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
              />
            </label>
            <label className="block text-xs text-ink-subtle col-span-2">
              Food Preference
              <input
                value={foodPreference}
                onChange={(e) => setFoodPreference(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
              />
            </label>
            <label className="block text-xs text-ink-subtle col-span-2">
              Accommodation Tier
              <select
                value={accommodationTier}
                onChange={(e) => setAccommodationTier(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
              >
                <option value="Budget / Dharamshala / Hostel">Budget / Hostel</option>
                <option value="Mid-Range">Mid-Range</option>
                <option value="Premium Heritage">Premium Heritage</option>
              </select>
            </label>
          </div>

          <div>
            <span className="block text-xs text-ink-subtle mb-2">Interests</span>
            <div className="flex flex-wrap gap-1.5">
              {INTEREST_OPTIONS.map((item) => (
                <button
                  type="button"
                  key={item}
                  onClick={() => toggleInterest(item)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    interests.includes(item)
                      ? 'bg-lapis text-white'
                      : 'bg-surface-subtle text-ink-muted hover:text-ink'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={generating}
            className="w-full rounded-lg bg-lapis px-4 py-2.5 text-sm font-semibold text-white hover:bg-lapis-hover disabled:opacity-50 transition-colors"
          >
            {generating ? 'Generating AI Itinerary...' : 'Generate Itinerary'}
          </button>

          {savedTrips.length > 0 && (
            <div className="border-t border-line pt-4">
              <h3 className="text-xs font-semibold text-ink-subtle mb-2">
                Saved Trips ({savedTrips.length})
              </h3>
              <ul className="space-y-1.5">
                {savedTrips.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setActiveTrip(t)}
                      className={`flex items-center gap-1.5 text-left truncate hover:text-lapis ${
                        activeTrip?.id === t.id ? 'font-semibold text-lapis' : 'text-ink-muted'
                      }`}
                    >
                      <Bookmark className="h-3 w-3 shrink-0" />
                      <span className="truncate">{t.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteTrip(t.id);
                        if (activeTrip?.id === t.id) setActiveTrip(null);
                      }}
                      className="text-ink-subtle hover:text-red-700 p-1"
                      aria-label={`Delete ${t.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>

        {/* Output */}
        <div className="lg:col-span-8 space-y-6">
          {!activeTrip ? (
            <div className="rounded-xl border border-line bg-surface p-12 text-center">
              <h2 className="font-serif text-2xl font-semibold text-ink">
                Plan your next journey across Uttar Pradesh
              </h2>
              <p className="mt-2 mx-auto max-w-md text-sm text-ink-muted">
                Choose a city, budget in INR, and interests on the left. SmartTour AI will build a
                day-wise schedule, estimate expenses, and plot every stop on the map.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-line bg-surface p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
                  <div>
                    <p className="text-xs text-ink-subtle">
                      {activeTrip.startCity} to {activeTrip.destinationCity} · {activeTrip.days} days ·{' '}
                      {activeTrip.travelers} traveler(s)
                    </p>
                    <h2 className="mt-1 font-serif text-2xl font-semibold text-ink">
                      {activeTrip.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      {activeTrip.summary}
                    </p>
                  </div>
                  <button
                    onClick={exportTripJson}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium text-ink hover:bg-surface-subtle whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export JSON
                  </button>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div>
                    <h3 className="text-xs font-semibold text-ink-subtle">
                      Estimated Budget Breakdown (INR)
                    </h3>
                    <div className="mt-2 h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={budgetChartData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={52}
                            outerRadius={80}
                            paddingAngle={2}
                          >
                            {budgetChartData.map((entry, idx) => (
                              <Cell
                                key={entry.name}
                                fill={CHART_COLORS[idx % CHART_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val) => `INR ${Number(val).toLocaleString('en-IN')}`}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <dl className="divide-y divide-line text-sm self-center">
                    {budgetChartData.map((row) => (
                      <div key={row.name} className="flex justify-between py-2">
                        <dt className="text-ink-muted">{row.name}</dt>
                        <dd className="font-mono tabular-nums text-ink">
                          INR {row.value.toLocaleString('en-IN')}
                        </dd>
                      </div>
                    ))}
                    <div className="flex justify-between py-2.5 font-semibold">
                      <dt className="text-ink">Total Estimated</dt>
                      <dd className="font-mono tabular-nums text-lapis">
                        INR {activeTrip.budgetBreakdown.totalEstimatedInr.toLocaleString('en-IN')}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              <LeafletMap
                markers={mapMarkers}
                showRouteLine={mapMarkers.length > 1}
                heightClass="h-[340px]"
              />

              <div className="space-y-4">
                {activeTrip.itinerary.map((day) => (
                  <section
                    key={day.day}
                    className="rounded-xl border border-line bg-surface p-5"
                  >
                    <div className="border-b border-line pb-3">
                      <p className="text-xs text-ink-subtle">Day {day.day}</p>
                      <h3 className="font-serif text-xl font-semibold text-ink">{day.title}</h3>
                    </div>
                    <ul className="mt-4 divide-y divide-line">
                      {day.activities.map((act, idx) => (
                        <li key={idx} className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between">
                          <div>
                            <p className="text-xs font-mono text-ink-subtle">
                              {act.time} · {act.location}
                            </p>
                            <p className="mt-0.5 text-sm font-semibold text-ink">{act.title}</p>
                            <p className="mt-1 text-sm text-ink-muted">{act.description}</p>
                          </div>
                          <div className="font-mono text-xs tabular-nums text-ink shrink-0 sm:pl-4">
                            ~INR {act.estimatedCostInr.toLocaleString('en-IN')}
                          </div>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 grid grid-cols-1 gap-2 border-t border-line pt-3 text-xs text-ink-muted sm:grid-cols-2">
                      <div>
                        <span className="font-medium text-ink">Meals:</span> {day.mealSuggestion}
                      </div>
                      <div>
                        <span className="font-medium text-ink">Stay:</span> {day.staySuggestion}
                      </div>
                    </div>
                  </section>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
