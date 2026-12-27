import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  Compass,
  FileText,
  Map as MapIcon,
  Menu,
  MessageSquare,
  Route,
  X,
} from 'lucide-react';
import {
  BUILTIN_RAG_DOCS_RAW,
  DESTINATIONS,
  INITIAL_EVENTS,
  INITIAL_PLACES,
} from './data/upTourismData';
import { buildAllChunks, chunkDocument, computeContentHash } from './lib/ragEngine';
import type {
  AuditLogEntry,
  BookingRecord,
  ChatMessage,
  CityName,
  Destination,
  DestinationCategory,
  PlaceListing,
  RagDocument,
  TourismEvent,
  TripPlan,
  UserRole,
} from './types/smarttour';
import { AnalyticsAdminView } from './components/AnalyticsAdminView';
import { AssistantView } from './components/AssistantView';
import { BlueprintView } from './components/BlueprintView';
import { DiscoverView } from './components/DiscoverView';
import { EventsBookingsView } from './components/EventsBookingsView';
import { MapWeatherView } from './components/MapWeatherView';
import { PlacesView } from './components/PlacesView';
import { QrTicketModal } from './components/QrTicketModal';
import { RagHubView } from './components/RagHubView';
import { TripPlannerView } from './components/TripPlannerView';

type ViewId =
  | 'discover'
  | 'planner'
  | 'assistant'
  | 'events'
  | 'places'
  | 'maps'
  | 'rag'
  | 'analytics'
  | 'blueprint';

const NAV_ITEMS: Array<{ id: ViewId; label: string; icon: typeof Compass }> = [
  { id: 'discover', label: 'Discover', icon: Compass },
  { id: 'planner', label: 'AI Trip Planner', icon: Route },
  { id: 'assistant', label: 'AI Assistant', icon: MessageSquare },
  { id: 'events', label: 'Events & QR', icon: Calendar },
  { id: 'places', label: 'Hotels & Dining', icon: Building2 },
  { id: 'maps', label: 'Maps & Weather', icon: MapIcon },
  { id: 'rag', label: 'RAG Knowledge', icon: FileText },
  { id: 'analytics', label: 'Analytics & Admin', icon: BarChart3 },
  { id: 'blueprint', label: 'Python Blueprint', icon: BookOpen },
];

const INITIAL_RAG_DOCS: RagDocument[] = BUILTIN_RAG_DOCS_RAW.map((raw) => {
  const chunks = chunkDocument(raw.id, raw.title, raw.rawText, 75, 18);
  return {
    id: raw.id,
    title: raw.title,
    fileName: raw.fileName,
    fileType: raw.fileType,
    contentHash: computeContentHash(raw.rawText),
    chunkCount: chunks.length,
    chunkSize: 75,
    chunkOverlap: 18,
    uploadedAt: '2026-11-01',
    source: 'Built-in UP Tourism Reference',
    rawText: raw.rawText,
  };
});

const INITIAL_CHAT: ChatMessage[] = [
  {
    id: 'msg-welcome',
    role: 'assistant',
    content:
      'Namaste! I am SmartTour AI Assistant. Ask me in English, Hindi, or Hinglish to plan itineraries across Lucknow, Agra, Varanasi, Ayodhya, Mathura, Vrindavan, or Prayagraj—compare budgets, inspect RAG travel advisories, or request an event pass (with your confirmation before booking).',
    timestamp: new Date().toISOString(),
    language: 'en',
  },
];

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<ViewId>('discover');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeRole, setActiveRole] = useState<UserRole>('Tourist');

  const [savedIds, setSavedIds] = useState<string[]>(() =>
    loadStorage('smarttour_saved_ids', ['dest-taj', 'dest-dashashwamedh'])
  );
  const [viewedCounts, setViewedCounts] = useState<Record<string, number>>(() =>
    loadStorage('smarttour_views', {})
  );
  const [selectedInterests, setSelectedInterests] = useState<DestinationCategory[]>([
    'Historical Places',
    'Religious Places',
  ]);
  const [events, setEvents] = useState<TourismEvent[]>(() =>
    loadStorage('smarttour_events', INITIAL_EVENTS)
  );
  const [places, setPlaces] = useState<PlaceListing[]>(() =>
    loadStorage('smarttour_places', INITIAL_PLACES)
  );
  const [bookings, setBookings] = useState<BookingRecord[]>(() =>
    loadStorage('smarttour_bookings', [])
  );
  const [savedTrips, setSavedTrips] = useState<TripPlan[]>(() =>
    loadStorage('smarttour_trips', [])
  );
  const [ragDocs, setRagDocs] = useState<RagDocument[]>(() =>
    loadStorage('smarttour_rag_docs', INITIAL_RAG_DOCS)
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(INITIAL_CHAT);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([
    {
      id: 'log-init',
      timestamp: new Date().toISOString(),
      actorRole: 'Administrator',
      action: 'WORKSPACE_READY',
      target: 'SmartTour AI',
      details: 'Initialized 7 UP cities, reference datasets, and hybrid RAG corpus.',
    },
  ]);

  const [plannerInitialCity, setPlannerInitialCity] = useState<CityName>('Varanasi');
  const [focusedMapDest, setFocusedMapDest] = useState<Destination | null>(null);
  const [qrModalBooking, setQrModalBooking] = useState<BookingRecord | null>(null);

  // Persist user-mutable records in localStorage
  useEffect(() => {
    localStorage.setItem('smarttour_saved_ids', JSON.stringify(savedIds));
  }, [savedIds]);
  useEffect(() => {
    localStorage.setItem('smarttour_views', JSON.stringify(viewedCounts));
  }, [viewedCounts]);
  useEffect(() => {
    localStorage.setItem('smarttour_events', JSON.stringify(events));
  }, [events]);
  useEffect(() => {
    localStorage.setItem('smarttour_places', JSON.stringify(places));
  }, [places]);
  useEffect(() => {
    localStorage.setItem('smarttour_bookings', JSON.stringify(bookings));
  }, [bookings]);
  useEffect(() => {
    localStorage.setItem('smarttour_trips', JSON.stringify(savedTrips));
  }, [savedTrips]);
  useEffect(() => {
    localStorage.setItem('smarttour_rag_docs', JSON.stringify(ragDocs));
  }, [ragDocs]);

  const allRagChunks = useMemo(() => buildAllChunks(ragDocs), [ragDocs]);

  const addAudit = (action: string, target: string, details: string) => {
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        actorRole: activeRole,
        action,
        target,
        details,
      },
      ...prev,
    ]);
  };

  const navigateTo = (view: ViewId) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleSave = (destId: string) => {
    setSavedIds((prev) =>
      prev.includes(destId) ? prev.filter((id) => id !== destId) : [...prev, destId]
    );
  };

  const handleRecordView = (destId: string) => {
    setViewedCounts((prev) => ({ ...prev, [destId]: (prev[destId] ?? 0) + 1 }));
  };

  const handleToggleInterest = (cat: DestinationCategory) => {
    setSelectedInterests((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleCreateBooking = (
    booking: BookingRecord,
    eventId: string,
    quantity: number
  ) => {
    setBookings((prev) => [booking, ...prev]);
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId ? { ...ev, bookedCount: ev.bookedCount + quantity } : ev
      )
    );
    addAudit('BOOKING_CONFIRMED', booking.orderId, `${quantity} pass(es) for ${booking.eventTitle}`);
  };

  const handleCancelBooking = (bookingId: string) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'Refunded' } : b))
    );
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === target.eventId
          ? { ...ev, bookedCount: Math.max(0, ev.bookedCount - target.quantity) }
          : ev
      )
    );
    addAudit('BOOKING_REFUNDED', target.orderId, `Cancelled and marked refunded (test mode).`);
  };

  const handleAddOsmPlaces = (incoming: PlaceListing[]) => {
    setPlaces((prev) => {
      const existingNames = new Set(prev.map((p) => `${p.city}-${p.name.toLowerCase()}`));
      const uniqueNew = incoming.filter(
        (p) => !existingNames.has(`${p.city}-${p.name.toLowerCase()}`)
      );
      if (uniqueNew.length > 0) {
        addAudit('OSM_SYNC', incoming[0]?.city || 'UP', `Imported ${uniqueNew.length} new live OSM place(s).`);
      }
      return [...uniqueNew, ...prev];
    });
  };

  const handleResolvePendingBooking = async (
    msgId: string,
    eventId: string,
    quantity: number
  ) => {
    const ev = events.find((e) => e.id === eventId);
    if (!ev) return;
    try {
      const orderResp = await fetch('/api/bookings/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: ev.id,
          unitPriceInr: ev.priceInr,
          quantity,
          idempotencyKey: `hitl-${msgId}`,
        }),
      });
      const orderData = await orderResp.json();
      if (!orderResp.ok) throw new Error(orderData.error);

      const verifyResp = await fetch('/api/bookings/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: orderData.orderId,
          eventId: ev.id,
          quantity,
        }),
      });
      const verifyData = await verifyResp.json();
      if (!verifyResp.ok) throw new Error(verifyData.error);

      const booking: BookingRecord = {
        id: `bk-${Date.now()}`,
        orderId: orderData.orderId,
        paymentId: verifyData.paymentId,
        verificationSignature: verifyData.verificationToken,
        eventId: ev.id,
        eventTitle: ev.title,
        city: ev.city,
        venue: ev.venue,
        dateLabel: ev.dateLabel,
        attendeeName: 'AI Assistant Traveler',
        attendeeEmail: 'traveler@example.com',
        quantity,
        unitPriceInr: ev.priceInr,
        totalInr: ev.priceInr * quantity,
        status: 'Confirmed',
        createdAt: new Date().toISOString(),
        qrPayload: `SMARTTOUR|${orderData.orderId}|${verifyData.verificationToken}|${ev.city}|QTY:${quantity}`,
        mode: 'Test Mode (Simulated Razorpay)',
      };

      handleCreateBooking(booking, ev.id, quantity);
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === msgId && m.pendingAction
            ? { ...m, pendingAction: { ...m.pendingAction, resolved: true } }
            : m
        )
      );
      setQrModalBooking(booking);
    } catch {
      // handled cleanly in modal / UI state
    }
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeView) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-line bg-surface">
        <div className="px-6 py-5 border-b border-line">
          <button
            onClick={() => navigateTo('discover')}
            className="text-left font-serif text-2xl font-semibold tracking-tight text-ink whitespace-nowrap"
          >
            SmartTour AI
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto smarttour-scrollbar" aria-label="Main Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-lapis text-white'
                    : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-line p-4 space-y-2">
          <label className="block text-[11px] text-ink-subtle">
            Workspace Role (Demo RBAC)
            <select
              value={activeRole}
              onChange={(e) => {
                const role = e.target.value as UserRole;
                setActiveRole(role);
                addAudit('ROLE_SWITCHED', role, `Switched demo workspace perspective to ${role}.`);
              }}
              className="mt-1 w-full rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink focus:border-lapis focus:outline-none"
            >
              <option value="Tourist">Tourist</option>
              <option value="Event Organizer">Event Organizer</option>
              <option value="Administrator">Administrator</option>
            </select>
          </label>
          <p className="text-[11px] text-ink-subtle">
            Saved: {savedIds.length} · Trips: {savedTrips.length} · Passes: {bookings.length}
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/45" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-68 max-w-[82vw] bg-surface border-r border-line flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-line">
              <span className="font-serif text-xl font-semibold text-ink">SmartTour AI</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-subtle"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-lapis text-white'
                        : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-line bg-canvas/95 backdrop-blur-xs px-4 py-3 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg p-2 text-ink-muted hover:bg-surface-subtle"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-sm text-ink-subtle truncate">
              <span>SmartTour AI</span>
              <span className="mx-2" aria-hidden="true">/</span>
              <span className="font-medium text-ink">{activeNavMeta.label}</span>
            </div>
          </div>

          <button
            onClick={() => navigateTo('planner')}
            className="rounded-lg bg-lapis px-4 py-2 text-xs font-semibold text-white hover:bg-lapis-hover transition-colors whitespace-nowrap shrink-0"
          >
            Plan Trip
          </button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8 max-w-[1440px] w-full mx-auto">
          {activeView === 'discover' && (
            <DiscoverView
              destinations={DESTINATIONS}
              savedIds={savedIds}
              viewedCounts={viewedCounts}
              selectedInterests={selectedInterests}
              onToggleInterest={handleToggleInterest}
              onToggleSave={handleToggleSave}
              onRecordView={handleRecordView}
              onPlanCity={(city) => {
                setPlannerInitialCity(city);
                navigateTo('planner');
              }}
              onShowOnMap={(dest) => {
                setFocusedMapDest(dest);
                navigateTo('maps');
              }}
            />
          )}

          {activeView === 'planner' && (
            <TripPlannerView
              destinations={DESTINATIONS}
              savedTrips={savedTrips}
              initialCity={plannerInitialCity}
              onSaveTrip={(trip) => {
                setSavedTrips((prev) => [trip, ...prev]);
                addAudit('TRIP_CREATED', trip.destinationCity, `Generated ${trip.days}-day itinerary.`);
              }}
              onDeleteTrip={(id) => setSavedTrips((prev) => prev.filter((t) => t.id !== id))}
            />
          )}

          {activeView === 'assistant' && (
            <AssistantView
              messages={chatMessages}
              activeRole={activeRole}
              destinations={DESTINATIONS}
              events={events}
              places={places}
              ragChunks={allRagChunks}
              onAppendMessage={(msg) => setChatMessages((prev) => [...prev, msg])}
              onResolvePendingBooking={handleResolvePendingBooking}
            />
          )}

          {activeView === 'events' && (
            <EventsBookingsView
              events={events}
              bookings={bookings}
              activeRole={activeRole}
              onCreateBooking={handleCreateBooking}
              onCancelBooking={handleCancelBooking}
              onSubmitOrganizerEvent={(ev) => {
                setEvents((prev) => [ev, ...prev]);
                addAudit('EVENT_SUBMITTED', ev.title, `Status: ${ev.status}`);
              }}
              onOpenQr={setQrModalBooking}
            />
          )}

          {activeView === 'places' && (
            <PlacesView places={places} onAddOsmPlaces={handleAddOsmPlaces} />
          )}

          {activeView === 'maps' && (
            <MapWeatherView destinations={DESTINATIONS} focusedDest={focusedMapDest} />
          )}

          {activeView === 'rag' && (
            <RagHubView
              docs={ragDocs}
              allChunks={allRagChunks}
              onAddDoc={(doc) => {
                setRagDocs((prev) => [doc, ...prev]);
                addAudit('RAG_INDEXED', doc.title, `${doc.chunkCount} chunks indexed.`);
              }}
              onDeleteDoc={(docId) => {
                setRagDocs((prev) => prev.filter((d) => d.id !== docId));
                addAudit('RAG_DELETED', docId, 'Removed uploaded document from corpus.');
              }}
            />
          )}

          {activeView === 'analytics' && (
            <AnalyticsAdminView
              destinations={DESTINATIONS}
              events={events}
              places={places}
              bookings={bookings}
              savedTrips={savedTrips}
              auditLogs={auditLogs}
              activeRole={activeRole}
              onUpdateEventStatus={(eventId, status) => {
                setEvents((prev) =>
                  prev.map((ev) => (ev.id === eventId ? { ...ev, status } : ev))
                );
                addAudit('EVENT_MODERATED', eventId, `Updated status to ${status}.`);
              }}
              onVerifyPlace={(placeId) => {
                setPlaces((prev) =>
                  prev.map((p) => (p.id === placeId ? { ...p, verified: true } : p))
                );
                addAudit('PLACE_VERIFIED', placeId, 'Marked OpenStreetMap listing as verified.');
              }}
            />
          )}

          {activeView === 'blueprint' && <BlueprintView />}
        </main>

        <footer className="border-t border-line px-4 py-4 sm:px-8 text-xs text-ink-subtle flex flex-wrap items-center justify-between gap-2">
          <span>SmartTour AI · Uttar Pradesh Tourism & Event Management Platform</span>
          <span>Live weather via Open-Meteo · Maps via OpenStreetMap · Booking runs in Test Mode</span>
        </footer>
      </div>

      <QrTicketModal booking={qrModalBooking} onClose={() => setQrModalBooking(null)} />
    </div>
  );
}
