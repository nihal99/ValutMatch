import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, CheckCircle2, MapPin, Shield, Sparkles, Upload } from 'lucide-react';
import { validateUploadFile } from '@shared/security';
import { getVenueEnvironment, getVenueZone, type EnvironmentId } from '@shared/venues';
import { vaultApi } from '../lib/api';
import { VenueMap } from '../components/VenueMap';

interface ReportFoundViewProps {
  environmentId: EnvironmentId;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onItemCreated: (summary: string, matchesCount: number) => void;
}

export default function ReportFoundView({
  environmentId,
  isAuthenticated,
  onRequireAuth,
  onItemCreated,
}: ReportFoundViewProps) {
  const env = getVenueEnvironment(environmentId);
  const [zoneId, setZoneId] = useState(env.zones[0].id);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    setZoneId(env.zones[0].id);
    setCoords(null);
  }, [environmentId, env.zones]);
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [scanStatus, setScanStatus] = useState<string | null>(null);

  const activeZone = getVenueZone(environmentId, zoneId);
  const effectiveCoords = coords ?? { lat: activeZone.lat, lng: activeZone.lng };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }
    const validation = validateUploadFile({
      mimeType: file.type,
      sizeBytes: file.size,
      fileName: file.name,
    });
    if (!validation.valid) {
      setFileError(validation.error ?? 'Invalid file.');
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreviewUrl(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setFileError(null);
    setSubmitting(true);
    setScanStatus('Agent 1 (Intake & Vision) is analyzing evidence and redacting PII...');

    try {
      const formData = new FormData();
      formData.append('environmentId', environmentId);
      formData.append('zoneId', activeZone.id);
      formData.append('lat', String(effectiveCoords.lat));
      formData.append('lng', String(effectiveCoords.lng));
      if (notes.trim()) {
        formData.append('finderNotes', notes.trim());
      }
      if (selectedFile) {
        formData.append('photo', selectedFile);
      }

      const res = await vaultApi.createFoundItem(formData);
      setScanStatus(
        `Vaulted "${res.item.publicSummary}" via ${res.engineMode.toUpperCase()} engine. Agent 2 triggered ${res.matchesTriggered} match alert(s).`,
      );
      setNotes('');
      setSelectedFile(null);
      setPreviewUrl(null);
      onItemCreated(res.item.publicSummary, res.matchesTriggered);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Failed to vault found item.');
      setScanStatus(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-labelledby="report-found-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0F172A] p-6 space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Agent 1 · Multimodal Intake &amp; PII Redaction
          </p>
          <h2 id="report-found-heading" className="text-xl font-bold text-slate-100">
            Log Found Item into Blind Vault ({env.name})
          </h2>
          <p className="text-sm text-slate-300">
            Upload a photo (JPEG, PNG, WebP up to 5MB). Agent 1 automatically extracts private
            attributes into the sealed vault while publishing a zero-PII generic summary.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="found-photo" className="block text-sm font-medium text-slate-100 mb-1.5">
              Item Evidence Photo (JPEG, PNG, or WebP · max 5MB)
            </label>
            <div className="rounded-xl border border-dashed border-slate-700 bg-[#070B14] p-4 flex flex-col sm:flex-row items-center gap-4">
              <div className="flex-1 space-y-1">
                <input
                  id="found-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="block w-full text-xs text-slate-200 file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-500/20 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-cyan-200 hover:file:bg-cyan-500/30"
                />
                <p className="text-xs text-slate-300">
                  High-sensitivity photos (IDs, Wallets, Electronics) stay hidden from public users.
                </p>
              </div>
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Selected found item preview"
                  loading="lazy"
                  className="h-20 w-28 rounded-lg object-cover border border-slate-700"
                />
              ) : (
                <div className="h-20 w-28 rounded-lg border border-slate-800 bg-slate-900/60 flex items-center justify-center text-slate-400">
                  <Camera className="h-6 w-6" aria-hidden="true" />
                </div>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="found-zone" className="block text-sm font-medium text-slate-100 mb-1.5">
              Venue Zone Where Found
            </label>
            <select
              id="found-zone"
              value={activeZone.id}
              onChange={(e) => {
                setZoneId(e.target.value);
                setCoords(null);
              }}
              className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 py-2.5 text-sm text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {env.zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name} — {z.securityDesk}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="found-notes" className="block text-sm font-medium text-slate-100 mb-1.5">
              Private Observation Notes (Sealed for Agent 3 Gatekeeper)
            </label>
            <textarea
              id="found-notes"
              rows={3}
              required
              minLength={5}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Space Gray Apple MacBook with NASA Mars sticker near second-floor desk..."
              className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            />
          </div>

          {fileError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200"
            >
              {fileError}
            </p>
          )}

          {scanStatus && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200 flex items-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>{scanStatus}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Agent 1 Scanning & Sealing...' : 'Seal Item in Blind Vault (+50 Karma on Delivery)'}
          </button>
        </form>
      </div>

      <aside className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0F172A] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            Pin Exact Discovery Location
          </h3>
          <span className="text-xs font-mono text-cyan-300">
            {effectiveCoords.lat.toFixed(4)}, {effectiveCoords.lng.toFixed(4)}
          </span>
        </div>

        <VenueMap
          environmentId={environmentId}
          selectedCoords={effectiveCoords}
          onSelectCoords={setCoords}
          heightClass="h-80"
          ariaLabel="Click map to pin exact location where item was found"
        />

        <div className="rounded-xl border border-slate-800 bg-[#0B1220] p-3.5 text-xs text-slate-200 space-y-1">
          <p className="font-semibold text-cyan-300 flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            Recommended Drop-Off Desk
          </p>
          <p>{activeZone.securityDesk}</p>
          <p className="text-slate-300">Hours: {activeZone.deskHours}</p>
        </div>
      </aside>
    </section>
  );
}
