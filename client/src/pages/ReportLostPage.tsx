import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Sparkles,
  Search,
  MapPin,
  ShieldCheck,
  Radar,
  Lock,
  Upload,
} from "lucide-react";
import {
  getZoneDefaults,
  type LostReportDTO,
  type MatchDTO,
  type PublicFoundItemDTO,
} from "@shared/types";
import { CampusMapPicker } from "../components/CampusMapPicker";
import { ConfidenceRing } from "../components/ConfidenceRing";
import { VerificationModal } from "../components/VerificationModal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { apiFetch } from "../utils/api";

interface LostSubmitResponse {
  report: LostReportDTO;
  agent1UsedFallback: boolean;
  matches: MatchDTO[];
}

const EXAMPLE_PROMPTS = [
  "I left my navy blue Sony headphones on the 2nd floor of the Library around 2 PM today with a triangle sticker.",
  "Dropped my black Fossil leather wallet near the Main Auditorium; has a transit card ending 9104.",
  "Lost my silver Apple MacBook Air with a NASA sticker at the Engineering Quad study tables.",
];

export function ReportLostPage() {
  const { user, setAuthModalOpen } = useAuth();
  const { notify } = useToast();

  const defaultZone = getZoneDefaults("Library");
  const [rawPrompt, setRawPrompt] = useState("");
  const [zone, setZone] = useState(defaultZone.name);
  const [lat, setLat] = useState(defaultZone.latitude);
  const [lng, setLng] = useState(defaultZone.longitude);
  const [lostTime, setLostTime] = useState(() => {
    const d = new Date(Date.now() - 2 * 60 * 60 * 1000);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [refPhoto, setRefPhoto] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<LostSubmitResponse | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<PublicFoundItemDTO | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      notify("Please sign in (or use 1-Click Demo Login) to run AI Blind-Matching.", "info");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("rawPrompt", rawPrompt.trim());
      formData.append("locationZone", zone);
      formData.append("latitude", String(lat));
      formData.append("longitude", String(lng));
      formData.append("lostTimestamp", new Date(lostTime).toISOString());
      if (refPhoto) formData.append("referencePhoto", refPhoto);

      const res = await apiFetch<LostSubmitResponse>("/api/lost", {
        method: "POST",
        body: formData,
      });

      setResult(res);
      const strongCount = res.matches.filter((m) => m.matchConfidence >= 65).length;
      notify(
        strongCount > 0
          ? `Agent 2 found ${strongCount} high-confidence Vault match(es)!`
          : "Lost report logged. Agent 2 will alert you as soon as a match arrives.",
        strongCount > 0 ? "success" : "info"
      );
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div>
        <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-indigo-400">
          <Radar className="w-3.5 h-3.5" /> Agent 1 &amp; Agent 2: Conversational Intake + Blind Matching
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
          Report a Lost Item
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Describe what you lost naturally. Agent 1 structures your clues and Agent 2 immediately scans the sealed Vault.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 space-y-5">
          <div className="vault-card rounded-2xl p-5 space-y-4">
            <label className="block text-sm font-semibold text-white">
              Describe what you lost in your own words
            </label>
            <textarea
              required
              minLength={8}
              rows={4}
              value={rawPrompt}
              onChange={(e) => setRawPrompt(e.target.value)}
              placeholder='e.g. "I left my navy blue Sony headphones on the 2nd floor of the Library around 2 PM today..."'
              className="w-full rounded-xl bg-slate-950/75 border border-white/10 p-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />

            <div className="space-y-2">
              <span className="text-[11px] uppercase tracking-wider text-slate-400">
                Try a sample prompt:
              </span>
              <div className="flex flex-col gap-1.5">
                {EXAMPLE_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setRawPrompt(sample)}
                    className="text-left text-xs text-slate-300 hover:text-cyan-300 bg-slate-900/70 hover:bg-slate-900 border border-white/5 hover:border-cyan-500/30 rounded-lg px-3 py-2 transition-colors"
                  >
                    &ldquo;{sample}&rdquo;
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Approximate Time Lost
                </label>
                <input
                  type="datetime-local"
                  value={lostTime}
                  onChange={(e) => setLostTime(e.target.value)}
                  className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Optional Reference Photo
                </label>
                <label className="flex items-center gap-2 rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2 text-xs text-slate-300 cursor-pointer hover:border-indigo-400/50 truncate">
                  <Upload className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span className="truncate">
                    {refPhoto ? refPhoto.name : "Attach photo (optional)"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => setRefPhoto(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 transition-all"
          >
            <Search className="w-4 h-4" />
            <span>
              {submitting
                ? "Agent 1 & 2 Scanning Vault..."
                : "Parse Clues & Run AI Blind-Match"}
            </span>
          </button>
        </div>

        <div className="lg:col-span-6 vault-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <MapPin className="w-4 h-4 text-amber-400" />
            <span>Last Known Location &amp; Zone</span>
          </div>
          <CampusMapPicker
            zone={zone}
            latitude={lat}
            longitude={lng}
            onChange={(newZone, newLat, newLng) => {
              setZone(newZone);
              setLat(newLat);
              setLng(newLng);
            }}
            heightClass="h-72"
          />
        </div>
      </form>

      {/* Immediate Agent 2 Results */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-5 pt-2"
        >
          <div className="vault-card rounded-2xl p-5 border border-indigo-500/30 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono uppercase text-cyan-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Agent 1 Structured Extraction
              </div>
              <div className="text-base font-bold text-white">
                Category: {result.report.category} • Zone: {result.report.locationZone}
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {result.report.identifyingClues.map((clue) => (
                  <span
                    key={clue}
                    className="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-[11px] text-indigo-200 font-mono"
                  >
                    {clue}
                  </span>
                ))}
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-400">Matches Found</span>
              <div className="text-2xl font-extrabold font-mono text-white">
                {result.matches.length}
              </div>
            </div>
          </div>

          {result.matches.length === 0 ? (
            <div className="vault-card rounded-2xl p-8 text-center text-slate-400 text-sm">
              No vault items scored above 45% right now. Your report remains active—Agent 2 automatically checks every newly found item!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.matches.map((m) => (
                <div
                  key={m.id}
                  className="vault-card vault-card-hover rounded-2xl p-5 flex items-start gap-4"
                >
                  <ConfidenceRing value={m.matchConfidence} label="Match" />
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                        {m.foundItem?.category || "Vault Item"}
                      </span>
                      {m.matchConfidence >= 65 && (
                        <span className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" /> Alert Triggered
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-white">
                      {m.foundItem?.publicSummary || `Vault Item #${m.foundItemId}`}
                    </h3>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      {m.reasoningSummary}
                    </p>

                    <div className="flex items-center gap-3 text-[11px] text-slate-400 font-mono">
                      <span>Semantic {m.semanticScore}%</span>
                      <span>•</span>
                      <span>Spatial {m.spatialScore}%</span>
                      <span>•</span>
                      <span>Temporal {m.temporalScore}%</span>
                    </div>

                    {m.foundItem && (
                      <button
                        onClick={() => setVerifyTarget(m.foundItem!)}
                        className="mt-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Verify Ownership (Agent 3)</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      <VerificationModal
        item={verifyTarget}
        onClose={() => setVerifyTarget(null)}
      />
    </div>
  );
}
