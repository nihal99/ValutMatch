import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { CheckCircle2, MapPin, Search, Sparkles } from 'lucide-react';
import type { MatchRecord } from '@shared/schema';
import { ITEM_CATEGORIES } from '@shared/schema';
import { validateUploadFile } from '@shared/security';
import { getVenueEnvironment, getVenueZone, type EnvironmentId } from '@shared/venues';
import { vaultApi } from '../lib/api';
import { ConfidenceRing } from '../components/ConfidenceRing';
import { VenueMap } from '../components/VenueMap';

interface ReportLostViewProps {
  environmentId: EnvironmentId;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onLostReported: (matchesCount: number) => void;
}

export default function ReportLostView({
  environmentId,
  isAuthenticated,
  onRequireAuth,
  onLostReported,
}: ReportLostViewProps) {
  const env = getVenueEnvironment(environmentId);
  const [zoneId, setZoneId] = useState(env.zones[0].id);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    setZoneId(env.zones[0].id);
    setCoords(null);
  }, [environmentId, env.zones]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('');
  const [description, setDescription] = useState('');
  const [brandHint, setBrandHint] = useState('');
  const [colorHint, setColorHint] = useState('');
  const [uniqueMarkHint, setUniqueMarkHint] = useState('');
  const [lostTimestamp, setLostTimestamp] = useState(() => {
    const d = new Date(Date.now() - 2 * 3_600_000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  });
  const [refImageDataUrl, setRefImageDataUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [matches, setMatches] = useState<MatchRecord[] | null>(null);

  const activeZone = getVenueZone(environmentId, zoneId);
  const effectiveCoords = coords ?? { lat: activeZone.lat, lng: activeZone.lng };

  const handleRefPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setRefImageDataUrl(undefined);
      return;
    }
    const check = validateUploadFile({ mimeType: file.type, sizeBytes: file.size });
    if (!check.valid) {
      setError(check.error ?? 'Invalid reference image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setRefImageDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setError(null);
    setSubmitting(true);

    try {
      const res = await vaultApi.createLostReport({
        environmentId,
        zoneId: activeZone.id,
        lat: effectiveCoords.lat,
        lng: effectiveCoords.lng,
        category: category || undefined,
        title,
        description,
        lostTimestamp: new Date(lostTimestamp).toISOString(),
        brandHint: brandHint || undefined,
        colorHint: colorHint || undefined,
        uniqueMarkHint: uniqueMarkHint || undefined,
        referenceImageUrl: refImageDataUrl,
      });
      setMatches(res.matches);
      onLostReported(res.matches.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit lost report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-labelledby="report-lost-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0F172A] p-6 space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Agent 1 &amp; Agent 2 · Conversational Loss Intake &amp; Spatio-Temporal Radar
          </p>
          <h2 id="report-lost-heading" className="text-xl font-bold text-slate-100">
            Report a Lost Item ({env.name})
          </h2>
          <p className="text-sm text-slate-300">
            Describe what you lost in plain language. Agent 2 immediately scores semantic, spatial,
            and temporal compatibility against sealed vault items.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="lost-title" className="block text-sm font-medium text-slate-100 mb-1">
                Short Item Title
              </label>
              <input
                id="lost-title"
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Space Gray MacBook Pro 14"
                className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-slate-100 placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              />
            </div>

            <div>
              <label htmlFor="lost-category" className="block text-sm font-medium text-slate-100 mb-1">
                Category (Optional — AI auto-detects)
              </label>
              <select
                id="lost-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <option value="">Auto-detect via Agent 1</option>
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="lost-zone" className="block text-sm font-medium text-slate-100 mb-1">
                Last Seen Venue Zone
              </label>
              <select
                id="lost-zone"
                value={activeZone.id}
                onChange={(e) => {
                  setZoneId(e.target.value);
                  setCoords(null);
                }}
                className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                {env.zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="lost-time" className="block text-sm font-medium text-slate-100 mb-1">
                Approximate Time Lost
              </label>
              <input
                id="lost-time"
                type="datetime-local"
                required
                value={lostTimestamp}
                onChange={(e) => setLostTimestamp(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              />
            </div>
          </div>

          <div>
            <label htmlFor="lost-description" className="block text-sm font-medium text-slate-100 mb-1">
              Natural Language Description &amp; Hidden Clues
            </label>
            <textarea
              id="lost-description"
              rows={3}
              required
              minLength={8}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe brand, stickers, lockscreen, contents, scratches, or where you sat..."
              className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-slate-100 placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="lost-brand" className="block text-xs font-medium text-slate-200 mb-1">
                Brand (Optional)
              </label>
              <input
                id="lost-brand"
                type="text"
                value={brandHint}
                onChange={(e) => setBrandHint(e.target.value)}
                placeholder="Apple / Herschel"
                className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-slate-100 placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              />
            </div>
            <div>
              <label htmlFor="lost-color" className="block text-xs font-medium text-slate-200 mb-1">
                Color (Optional)
              </label>
              <input
                id="lost-color"
                type="text"
                value={colorHint}
                onChange={(e) => setColorHint(e.target.value)}
                placeholder="Space Gray / Brown"
                className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-slate-100 placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              />
            </div>
            <div>
              <label htmlFor="lost-ref-photo" className="block text-xs font-medium text-slate-200 mb-1">
                Reference Photo (Optional)
              </label>
              <input
                id="lost-ref-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleRefPhoto}
                className="block w-full text-xs text-slate-200 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-800 file:px-2.5 file:py-1.5 file:text-xs file:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="lost-unique" className="block text-xs font-medium text-slate-200 mb-1">
              Unique Identifying Mark (Optional)
            </label>
            <input
              id="lost-unique"
              type="text"
              value={uniqueMarkHint}
              onChange={(e) => setUniqueMarkHint(e.target.value)}
              placeholder="e.g., NASA Mars sticker, initials A.R."
              className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-slate-100 placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Running Agent 2 Spatio-Temporal Scan...' : 'File Lost Report & Scan Vault'}
          </button>
        </form>

        {matches !== null && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-cyan-500/40 bg-[#0B1220] p-4 space-y-3"
          >
            <p className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Lost report logged. Agent 2 found {matches.length} candidate match(es) &ge; 65%.
            </p>
            {matches.map((m) => (
              <div
                key={m.id}
                className="rounded-lg border border-slate-800 bg-[#0F172A] p-3 flex items-center gap-4"
              >
                <ConfidenceRing score={m.totalScore} label="Spatio-temporal match" />
                <div className="text-xs text-slate-200 space-y-1">
                  <p className="font-semibold text-slate-100">
                    Vault Match #{m.foundItemId.slice(-6).toUpperCase()}
                  </p>
                  <p>{m.rationale}</p>
                  <p className="text-cyan-300">
                    Semantic {m.semanticScore}% · Spatial {m.spatialScore}% · Temporal{' '}
                    {m.temporalScore}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <aside className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0F172A] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            Pin Last Seen Map Location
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
          ariaLabel="Click map to pin last seen coordinates"
        />
      </aside>
    </section>
  );
}
