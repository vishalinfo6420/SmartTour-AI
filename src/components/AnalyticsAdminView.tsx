import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MONTHLY_TOURISM_SEASONALITY } from '../data/upTourismData';
import type {
  AuditLogEntry,
  BookingRecord,
  Destination,
  PlaceListing,
  TourismEvent,
  TripPlan,
  UserRole,
} from '../types/smarttour';

interface AnalyticsAdminViewProps {
  destinations: Destination[];
  events: TourismEvent[];
  places: PlaceListing[];
  bookings: BookingRecord[];
  savedTrips: TripPlan[];
  auditLogs: AuditLogEntry[];
  activeRole: UserRole;
  onUpdateEventStatus: (eventId: string, status: 'Approved' | 'Rejected') => void;
  onVerifyPlace: (placeId: string) => void;
}

export function AnalyticsAdminView({
  destinations,
  events,
  places,
  bookings,
  savedTrips,
  auditLogs,
  activeRole,
  onUpdateEventStatus,
  onVerifyPlace,
}: AnalyticsAdminViewProps) {
  const cityBreakdown = useMemo(() => {
    const map = new Map<string, { city: string; destinations: number; places: number; events: number }>();
    for (const d of destinations) {
      const row = map.get(d.city) ?? { city: d.city, destinations: 0, places: 0, events: 0 };
      row.destinations++;
      map.set(d.city, row);
    }
    for (const p of places) {
      const row = map.get(p.city) ?? { city: p.city, destinations: 0, places: 0, events: 0 };
      row.places++;
      map.set(p.city, row);
    }
    for (const e of events) {
      const row = map.get(e.city) ?? { city: e.city, destinations: 0, places: 0, events: 0 };
      row.events++;
      map.set(e.city, row);
    }
    return Array.from(map.values());
  }, [destinations, places, events]);

  const confirmedRevenue = bookings
    .filter((b) => b.status === 'Confirmed')
    .reduce((sum, b) => sum + b.totalInr, 0);

  const pendingEvents = events.filter((e) => e.status === 'Pending Review');
  const unverifiedPlaces = places.filter((p) => !p.verified);

  return (
    <div className="space-y-8">
      <div className="border-b border-line pb-4">
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Analytics & Administration
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Live platform record counts, indicative Uttar Pradesh travel seasonality curves, and
          role-based moderation controls for events and OpenStreetMap places.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-5">
          <div className="text-xs text-ink-subtle">Destinations Indexed</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
            {destinations.length}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5">
          <div className="text-xs text-ink-subtle">Events (Pending)</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
            {events.length} <span className="text-sm text-ink-subtle">({pendingEvents.length})</span>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5">
          <div className="text-xs text-ink-subtle">Saved Trips / Bookings</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
            {savedTrips.length} / {bookings.length}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5">
          <div className="text-xs text-ink-subtle">Test-Mode Revenue</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
            INR {confirmedRevenue.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Indicative Seasonal Demand Index (UP)
          </h2>
          <p className="text-xs text-ink-subtle mt-0.5">
            Illustrative seasonal planning curve (winter peak Oct–Mar). Not live telemetry.
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={MONTHLY_TOURISM_SEASONALITY}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e2da" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#52525b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#52525b' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="heritageIndex"
                  name="Heritage Arc"
                  stroke="#1e3a5f"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="spiritualIndex"
                  name="Spiritual Circuits"
                  stroke="#b45309"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Catalog Coverage by City
          </h2>
          <p className="text-xs text-ink-subtle mt-0.5">
            Live counts across destinations, hotels/restaurants, and events in this workspace.
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cityBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e2da" />
                <XAxis dataKey="city" tick={{ fontSize: 11, fill: '#52525b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#52525b' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="destinations" name="Destinations" fill="#1e3a5f" radius={[4, 4, 0, 0]} />
                <Bar dataKey="places" name="Hotels & Dining" fill="#0f766e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="events" name="Events" fill="#b45309" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Admin Verification Queues */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <h2 className="font-serif text-lg font-semibold text-ink">
              Event Approval Queue
            </h2>
            <span className="text-xs text-ink-subtle">
              Active role: {activeRole}
            </span>
          </div>
          {pendingEvents.length === 0 ? (
            <p className="mt-4 text-sm text-ink-muted">No events pending review.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line text-sm">
              {pendingEvents.map((ev) => (
                <li key={ev.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="font-medium text-ink">{ev.title}</div>
                    <div className="text-xs text-ink-subtle">
                      {ev.city} · {ev.venue} · {ev.organizerName}
                    </div>
                  </div>
                  {activeRole === 'Administrator' ? (
                    <div className="flex gap-2">
                      <button
                        onClick={() => onUpdateEventStatus(ev.id, 'Approved')}
                        className="rounded-md bg-lapis px-3 py-1 text-xs font-medium text-white hover:bg-lapis-hover"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => onUpdateEventStatus(ev.id, 'Rejected')}
                        className="rounded-md border border-line px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-ink-subtle">Switch to Administrator to approve</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="font-serif text-lg font-semibold text-ink border-b border-line pb-3">
            Unverified OSM Place Queue ({unverifiedPlaces.length})
          </h2>
          {unverifiedPlaces.length === 0 ? (
            <p className="mt-4 text-sm text-ink-muted">
              All hospitality listings in this workspace are verified. Sync live OpenStreetMap
              places to inspect new unverified nodes.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line text-sm max-h-60 overflow-y-auto smarttour-scrollbar">
              {unverifiedPlaces.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="font-medium text-ink truncate">{p.name}</div>
                    <div className="text-xs text-ink-subtle">
                      {p.city} · {p.kind} · {p.source}
                    </div>
                  </div>
                  {activeRole === 'Administrator' ? (
                    <button
                      onClick={() => onVerifyPlace(p.id)}
                      className="rounded-md bg-lapis px-3 py-1 text-xs font-medium text-white hover:bg-lapis-hover shrink-0"
                    >
                      Verify
                    </button>
                  ) : (
                    <span className="text-xs text-ink-subtle shrink-0">Admin only</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Audit Log */}
      <div className="rounded-xl border border-line bg-surface overflow-hidden">
        <div className="border-b border-line px-5 py-3.5">
          <h2 className="font-serif text-lg font-semibold text-ink">Session Audit Log</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-subtle text-ink-subtle border-b border-line">
              <tr>
                <th className="px-4 py-2.5 font-medium">Timestamp</th>
                <th className="px-4 py-2.5 font-medium">Role</th>
                <th className="px-4 py-2.5 font-medium">Action</th>
                <th className="px-4 py-2.5 font-medium">Target</th>
                <th className="px-4 py-2.5 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {auditLogs.slice(0, 12).map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-ink-subtle whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </td>
                  <td className="px-4 py-2.5 text-ink whitespace-nowrap">{log.actorRole}</td>
                  <td className="px-4 py-2.5 font-medium text-ink whitespace-nowrap">{log.action}</td>
                  <td className="px-4 py-2.5 text-ink-muted whitespace-nowrap">{log.target}</td>
                  <td className="px-4 py-2.5 text-ink-muted">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
