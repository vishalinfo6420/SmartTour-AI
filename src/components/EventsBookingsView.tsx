import { useMemo, useState } from 'react';
import { Calendar, Plus, QrCode, Search, X } from 'lucide-react';
import { UP_CITIES } from '../data/upTourismData';
import type {
  BookingRecord,
  CityName,
  EventCategory,
  TourismEvent,
  UserRole,
} from '../types/smarttour';

const EVENT_CATEGORIES: Array<'All' | EventCategory> = [
  'All',
  'Festival',
  'Cultural Program',
  'Religious Event',
  'Exhibition',
  'Workshop',
  'Concert',
];

interface EventsBookingsViewProps {
  events: TourismEvent[];
  bookings: BookingRecord[];
  activeRole: UserRole;
  onCreateBooking: (booking: BookingRecord, eventId: string, quantity: number) => void;
  onCancelBooking: (bookingId: string) => void;
  onSubmitOrganizerEvent: (event: TourismEvent) => void;
  onOpenQr: (booking: BookingRecord) => void;
}

export function EventsBookingsView({
  events,
  bookings,
  activeRole,
  onCreateBooking,
  onCancelBooking,
  onSubmitOrganizerEvent,
  onOpenQr,
}: EventsBookingsViewProps) {
  const [tab, setTab] = useState<'events' | 'bookings' | 'organizer'>('events');
  const [cityFilter, setCityFilter] = useState<'All' | CityName>('All');
  const [catFilter, setCatFilter] = useState<'All' | EventCategory>('All');
  const [search, setSearch] = useState('');

  // Checkout modal state
  const [checkoutEvent, setCheckoutEvent] = useState<TourismEvent | null>(null);
  const [qty, setQty] = useState(1);
  const [attendeeName, setAttendeeName] = useState('Aarav Sharma');
  const [attendeeEmail, setAttendeeEmail] = useState('traveler@example.com');
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Organizer new event form state
  const [newTitle, setNewTitle] = useState('');
  const [newCity, setNewCity] = useState<CityName>('Lucknow');
  const [newVenue, setNewVenue] = useState('');
  const [newCat, setNewCat] = useState<EventCategory>('Cultural Program');
  const [newDateLabel, setNewDateLabel] = useState('');
  const [newPrice, setNewPrice] = useState(250);
  const [newCap, setNewCap] = useState(100);
  const [newDesc, setNewDesc] = useState('');
  const [formMsg, setFormMsg] = useState<string | null>(null);

  const visibleEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (activeRole === 'Tourist' && ev.status !== 'Approved') return false;
      if (cityFilter !== 'All' && ev.city !== cityFilter) return false;
      if (catFilter !== 'All' && ev.category !== catFilter) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.city.toLowerCase().includes(q) ||
        ev.venue.toLowerCase().includes(q)
      );
    });
  }, [events, activeRole, cityFilter, catFilter, search]);

  const handleConfirmBooking = async () => {
    if (!checkoutEvent) return;
    if (!attendeeName.trim() || !attendeeEmail.trim()) {
      setCheckoutError('Please enter attendee name and email.');
      return;
    }

    setCheckoutLoading(true);
    setCheckoutError(null);

    try {
      const idempotencyKey = `${checkoutEvent.id}-${attendeeEmail.trim()}-${qty}-${Date.now()}`;
      const orderResp = await fetch('/api/bookings/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: checkoutEvent.id,
          unitPriceInr: checkoutEvent.priceInr,
          quantity: qty,
          idempotencyKey,
        }),
      });
      const orderData = await orderResp.json();
      if (!orderResp.ok) throw new Error(orderData.error || 'Could not create order.');

      const verifyResp = await fetch('/api/bookings/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: orderData.orderId,
          eventId: checkoutEvent.id,
          quantity: qty,
        }),
      });
      const verifyData = await verifyResp.json();
      if (!verifyResp.ok) throw new Error(verifyData.error || 'Payment verification failed.');

      const qrPayload = `SMARTTOUR|${orderData.orderId}|${verifyData.verificationToken}|${checkoutEvent.city}|QTY:${qty}`;
      const record: BookingRecord = {
        id: `bk-${Date.now()}`,
        orderId: orderData.orderId,
        paymentId: verifyData.paymentId,
        verificationSignature: verifyData.verificationToken,
        eventId: checkoutEvent.id,
        eventTitle: checkoutEvent.title,
        city: checkoutEvent.city,
        venue: checkoutEvent.venue,
        dateLabel: checkoutEvent.dateLabel,
        attendeeName: attendeeName.trim(),
        attendeeEmail: attendeeEmail.trim(),
        quantity: qty,
        unitPriceInr: checkoutEvent.priceInr,
        totalInr: checkoutEvent.priceInr * qty,
        status: 'Confirmed',
        createdAt: new Date().toISOString(),
        qrPayload,
        mode: 'Test Mode (Simulated Razorpay)',
      };

      onCreateBooking(record, checkoutEvent.id, qty);
      setCheckoutEvent(null);
      setTab('bookings');
      onOpenQr(record);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Booking failed.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleOrganizerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newVenue.trim() || !newDateLabel.trim()) {
      setFormMsg('Title, venue, and schedule label are required.');
      return;
    }
    const cityInfo = UP_CITIES.find((c) => c.name === newCity) ?? UP_CITIES[0];
    const event: TourismEvent = {
      id: `evt-org-${Date.now()}`,
      title: newTitle.trim(),
      city: newCity,
      venue: newVenue.trim(),
      category: newCat,
      dateLabel: newDateLabel.trim(),
      monthIndex: 0,
      priceInr: Math.max(0, Number(newPrice) || 0),
      capacity: Math.max(10, Number(newCap) || 100),
      bookedCount: 0,
      description: newDesc.trim() || 'Organizer-submitted cultural event awaiting admin review.',
      organizerName: `${activeRole} Submission`,
      status: activeRole === 'Administrator' ? 'Approved' : 'Pending Review',
      dataOrigin: 'Organizer Submitted',
      lat: cityInfo.lat,
      lon: cityInfo.lon,
    };
    onSubmitOrganizerEvent(event);
    setNewTitle('');
    setNewVenue('');
    setNewDateLabel('');
    setNewDesc('');
    setFormMsg(
      activeRole === 'Administrator'
        ? 'Event published and approved.'
        : 'Event submitted for Administrator review.'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">
            Events, Festivals & QR Ticket Bookings
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Annual cultural reference calendar with server-side test-mode order creation, HMAC
            verification, and scannable digital QR passes.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-surface-subtle p-1">
          <button
            onClick={() => setTab('events')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'events' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            Event Calendar ({visibleEvents.length})
          </button>
          <button
            onClick={() => setTab('bookings')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'bookings' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            My QR Tickets ({bookings.length})
          </button>
          {(activeRole === 'Event Organizer' || activeRole === 'Administrator') && (
            <button
              onClick={() => setTab('organizer')}
              className={`inline-flex items-center gap-1 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'organizer'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              Submit Event
            </button>
          )}
        </div>
      </div>

      {tab === 'events' && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {EVENT_CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setCatFilter(c)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    catFilter === c
                      ? 'bg-ink text-white'
                      : 'border border-line bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value as 'All' | CityName)}
                className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink focus:border-lapis focus:outline-none"
              >
                <option value="All">All Cities</option>
                {UP_CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search events..."
                  className="w-44 rounded-lg border border-line bg-surface py-1.5 pl-8 pr-2.5 text-xs text-ink focus:border-lapis focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {visibleEvents.map((ev) => {
              const remaining = Math.max(0, ev.capacity - ev.bookedCount);
              return (
                <article
                  key={ev.id}
                  className="flex flex-col rounded-xl border border-line bg-surface p-5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-subtle">
                    <span>
                      {ev.city} · {ev.category} · {ev.dataOrigin}
                    </span>
                    <span className="font-medium text-ink">{ev.status}</span>
                  </div>
                  <h2 className="mt-2 font-serif text-xl font-semibold text-ink">
                    {ev.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    {ev.description}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-subtle">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      {ev.dateLabel}
                    </span>
                    <span>Venue: {ev.venue}</span>
                  </div>

                  <div className="mt-auto pt-4 mt-4 flex items-center justify-between border-t border-line">
                    <div className="font-mono text-sm tabular-nums text-ink">
                      {ev.priceInr === 0 ? 'Free Pass' : `INR ${ev.priceInr.toLocaleString('en-IN')}`}
                      <span className="ml-2 text-xs text-ink-subtle">
                        · {remaining} left (demo)
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setCheckoutEvent(ev);
                        setQty(1);
                        setCheckoutError(null);
                      }}
                      disabled={ev.status !== 'Approved' || remaining === 0}
                      className="rounded-lg bg-lapis px-4 py-2 text-xs font-medium text-white hover:bg-lapis-hover disabled:opacity-40 transition-colors whitespace-nowrap"
                    >
                      Book Pass
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'bookings' && (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          {bookings.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-ink-muted">You have not booked any demo passes yet.</p>
              <button
                onClick={() => setTab('events')}
                className="mt-3 rounded-lg bg-lapis px-4 py-2 text-sm font-medium text-white hover:bg-lapis-hover transition-colors"
              >
                Explore Events
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-surface-subtle text-xs text-ink-subtle">
                  <tr>
                    <th className="px-4 py-3 font-medium">Order Ref</th>
                    <th className="px-4 py-3 font-medium">Event & City</th>
                    <th className="px-4 py-3 font-medium">Attendee</th>
                    <th className="px-4 py-3 font-medium text-right">Amount</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {bookings.map((bk) => (
                    <tr key={bk.id} className="hover:bg-canvas transition-colors">
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-ink-muted">
                        {bk.orderId}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink">{bk.eventTitle}</div>
                        <div className="text-xs text-ink-subtle">
                          {bk.city} · {bk.quantity} pass(es)
                        </div>
                      </td>
                      <td className="px-4 py-3 text-ink-muted">{bk.attendeeName}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                        INR {bk.totalInr.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-ink">{bk.status}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => onOpenQr(bk)}
                            className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-subtle transition-colors whitespace-nowrap"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            QR Pass
                          </button>
                          {bk.status === 'Confirmed' && (
                            <button
                              onClick={() => onCancelBooking(bk.id)}
                              className="rounded-md px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'organizer' && (
        <form
          onSubmit={handleOrganizerSubmit}
          className="max-w-2xl rounded-xl border border-line bg-surface p-6 space-y-4"
        >
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">
              Submit Cultural or Heritage Event
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Events submitted by Event Organizers enter the Administrator verification queue.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-xs text-ink-subtle sm:col-span-2">
              Event Title
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
                placeholder="e.g., Varanasi Classical Sitar Recital"
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>
            <label className="block text-xs text-ink-subtle">
              City
              <select
                value={newCity}
                onChange={(e) => setNewCity(e.target.value as CityName)}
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
              Category
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as EventCategory)}
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
              >
                {EVENT_CATEGORIES.filter((c): c is EventCategory => c !== 'All').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-ink-subtle">
              Venue
              <input
                value={newVenue}
                onChange={(e) => setNewVenue(e.target.value)}
                required
                placeholder="e.g., Assi Ghat Amphitheatre"
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
              />
            </label>
            <label className="block text-xs text-ink-subtle">
              Date / Schedule Label
              <input
                value={newDateLabel}
                onChange={(e) => setNewDateLabel(e.target.value)}
                required
                placeholder="e.g., 14 March 2027 · 6:00 PM"
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
              />
            </label>
            <label className="block text-xs text-ink-subtle">
              Ticket Price (INR)
              <input
                type="number"
                min={0}
                value={newPrice}
                onChange={(e) => setNewPrice(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-mono tabular-nums text-ink"
              />
            </label>
            <label className="block text-xs text-ink-subtle">
              Capacity
              <input
                type="number"
                min={10}
                value={newCap}
                onChange={(e) => setNewCap(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-mono tabular-nums text-ink"
              />
            </label>
            <label className="block text-xs text-ink-subtle sm:col-span-2">
              Description
              <textarea
                rows={3}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Program summary, entry guidance, and organizer details..."
                className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
              />
            </label>
          </div>
          {formMsg && <p className="text-sm text-lapis font-medium">{formMsg}</p>}
          <button
            type="submit"
            className="rounded-lg bg-lapis px-5 py-2.5 text-sm font-medium text-white hover:bg-lapis-hover transition-colors"
          >
            Submit Event
          </button>
        </form>
      )}

      {/* Checkout Modal */}
      {checkoutEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Checkout test mode"
        >
          <div className="w-full max-w-md rounded-xl border border-line bg-surface p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between border-b border-line pb-3">
              <div>
                <p className="text-xs text-ink-subtle">Test Mode Checkout · Server HMAC Verified</p>
                <h3 className="mt-0.5 font-serif text-xl font-semibold text-ink">
                  {checkoutEvent.title}
                </h3>
              </div>
              <button
                onClick={() => setCheckoutEvent(null)}
                className="rounded-lg p-1 text-ink-muted hover:bg-surface-subtle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <label className="block text-xs text-ink-subtle">
                Attendee Full Name
                <input
                  value={attendeeName}
                  onChange={(e) => setAttendeeName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
                />
              </label>
              <label className="block text-xs text-ink-subtle">
                Attendee Email
                <input
                  type="email"
                  value={attendeeEmail}
                  onChange={(e) => setAttendeeEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
                />
              </label>
              <label className="block text-xs text-ink-subtle">
                Quantity
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
                  className="mt-1 w-24 rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-mono tabular-nums text-ink"
                />
              </label>
            </div>

            <div className="flex justify-between border-y border-line py-3 text-sm font-medium">
              <span>Total (Test Mode Simulation)</span>
              <span className="font-mono tabular-nums text-ink">
                INR {(checkoutEvent.priceInr * qty).toLocaleString('en-IN')}
              </span>
            </div>

            <p className="text-[11px] text-ink-subtle">
              No real card or payment is charged. This executes server-side order creation with an
              idempotency key, verifies an HMAC-SHA256 signature, and issues a scannable QR pass.
            </p>

            {checkoutError && (
              <p className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{checkoutError}</p>
            )}

            <div className="flex justify-end gap-3 pt-1">
              <button
                onClick={() => setCheckoutEvent(null)}
                className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink-muted hover:bg-surface-subtle"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmBooking}
                disabled={checkoutLoading}
                className="rounded-lg bg-lapis px-4 py-2 text-sm font-medium text-white hover:bg-lapis-hover disabled:opacity-50"
              >
                {checkoutLoading ? 'Verifying...' : 'Confirm & Issue QR'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
