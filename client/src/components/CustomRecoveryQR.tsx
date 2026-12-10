import { memo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Clock, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import { buildGoogleMapsUrl } from '@shared/venues';

interface CustomRecoveryQRProps {
  qrPayload: string;
  recoveryPin: string | null;
  safeHandoffDesk: string;
  deskHours: string;
  zoneName: string;
  lat?: number;
  lng?: number;
}

/**
 * Memoized SVG QR Pass + 6-digit Handover PIN display for Agent 4 recovery coordination.
 */
export const CustomRecoveryQR = memo(function CustomRecoveryQR({
  qrPayload,
  recoveryPin,
  safeHandoffDesk,
  deskHours,
  zoneName,
  lat,
  lng,
}: CustomRecoveryQRProps) {
  const directionsUrl =
    typeof lat === 'number' && typeof lng === 'number'
      ? buildGoogleMapsUrl(lat, lng, 'directions')
      : null;
  return (
    <div className="rounded-xl border border-emerald-500/40 bg-[#0B1220] p-4 flex flex-col sm:flex-row items-center gap-5">
      <div className="rounded-xl bg-white p-3 shrink-0 shadow-md">
        <QRCodeSVG
          value={qrPayload}
          size={132}
          level="M"
          role="img"
          aria-label={`One-time Recovery Pass QR code for ${zoneName}`}
        />
      </div>

      <div className="space-y-2.5 text-sm text-slate-200 flex-1">
        <div className="flex items-center gap-2 text-emerald-300 font-semibold">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>One-Time Recovery Pass Active</span>
        </div>

        {recoveryPin ? (
          <div className="rounded-lg border border-cyan-500/40 bg-[#0F172A] px-3 py-2 flex items-center justify-between gap-4">
            <span className="text-xs uppercase tracking-wider text-slate-300">
              6-Digit Handover PIN
            </span>
            <span className="font-mono text-xl font-bold tracking-[0.25em] text-cyan-300">
              {recoveryPin}
            </span>
          </div>
        ) : (
          <p className="text-xs text-slate-300">
            The 6-digit Handover PIN is displayed exclusively on the Verified Owner&apos;s pass.
          </p>
        )}

        <div className="space-y-1 text-xs text-slate-200">
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>
              <strong>Safe Handoff Desk:</strong> {safeHandoffDesk}
            </span>
          </p>
          <p className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>
              <strong>Desk Hours:</strong> {deskHours}
            </span>
          </p>
          {directionsUrl && (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 pt-1 font-semibold text-cyan-300 hover:text-cyan-200 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
            >
              Walking Directions in Google Maps
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
});
