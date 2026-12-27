import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, X } from 'lucide-react';
import type { BookingRecord } from '../types/smarttour';

interface QrTicketModalProps {
  booking: BookingRecord | null;
  onClose: () => void;
}

export function QrTicketModal({ booking, onClose }: QrTicketModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    if (!booking) return;
    QRCode.toDataURL(booking.qrPayload, {
      width: 240,
      margin: 2,
      color: { dark: '#18181b', light: '#ffffff' },
    })
      .then((url) => setDataUrl(url))
      .catch(() => setDataUrl(''));

    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, booking.qrPayload, {
        width: 220,
        margin: 1,
        color: { dark: '#18181b', light: '#ffffff' },
      }).catch(() => {});
    }
  }, [booking]);

  if (!booking) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `SmartTour-Ticket-${booking.orderId}.png`;
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Event QR ticket pass"
    >
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <p className="text-xs text-ink-subtle">SmartTour AI Digital Pass · {booking.mode}</p>
            <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
              {booking.eventTitle}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink transition-colors"
            aria-label="Close ticket modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center">
          <div className="rounded-lg border border-line bg-white p-3">
            <canvas ref={canvasRef} aria-label={`QR code for order ${booking.orderId}`} />
          </div>
          <p className="mt-2 font-mono text-xs text-ink-muted tabular-nums">
            {booking.orderId}
          </p>
        </div>

        <dl className="mt-5 divide-y divide-line border-y border-line text-sm">
          <div className="flex justify-between py-2.5">
            <dt className="text-ink-subtle">Attendee</dt>
            <dd className="font-medium text-ink">{booking.attendeeName}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-ink-subtle">City & Venue</dt>
            <dd className="text-right font-medium text-ink">
              {booking.city} · {booking.venue}
            </dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-ink-subtle">Schedule Reference</dt>
            <dd className="text-ink">{booking.dateLabel}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-ink-subtle">Tickets & Amount</dt>
            <dd className="font-mono tabular-nums font-medium text-ink">
              {booking.quantity} pass(es) · INR {booking.totalInr.toLocaleString('en-IN')}
            </dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-ink-subtle">Status</dt>
            <dd className="font-medium text-ink">{booking.status}</dd>
          </div>
          <div className="flex justify-between py-2.5 gap-3">
            <dt className="text-ink-subtle shrink-0">Payment Ref</dt>
            <dd className="font-mono text-xs text-ink-muted truncate">
              {booking.paymentId}
            </dd>
          </div>
        </dl>

        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink-muted hover:bg-surface-subtle transition-colors whitespace-nowrap"
          >
            Close
          </button>
          <button
            onClick={handleDownload}
            disabled={!dataUrl}
            className="inline-flex items-center gap-2 rounded-lg bg-lapis px-4 py-2 text-sm font-medium text-white hover:bg-lapis-hover disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Download QR Pass
          </button>
        </div>
      </div>
    </div>
  );
}
