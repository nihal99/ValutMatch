import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  UploadCloud,
  Lock,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  MapPin,
  FileImage,
  ArrowRight,
} from "lucide-react";
import { Link } from "react-router-dom";
import { getZoneDefaults, type PublicFoundItemDTO } from "@shared/types";
import { CampusMapPicker } from "../components/CampusMapPicker";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { apiFetch } from "../utils/api";

interface FoundSubmitResponse {
  item: PublicFoundItemDTO;
  agent1: {
    category: string;
    publicSummary: string;
    sensitivityLevel: "HIGH" | "STANDARD";
    usedFallback: boolean;
    privacyLocked: boolean;
  };
}

export function ReportFoundPage() {
  const { user, setAuthModalOpen } = useAuth();
  const { notify } = useToast();

  const defaultZone = getZoneDefaults("Library");
  const [zone, setZone] = useState(defaultZone.name);
  const [lat, setLat] = useState(defaultZone.latitude);
  const [lng, setLng] = useState(defaultZone.longitude);
  const [notes, setNotes] = useState("");
  const [foundTime, setFoundTime] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [submitted, setSubmitted] = useState<FoundSubmitResponse | null>(null);

  const handleFile = (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      notify("Only JPEG, PNG, or WebP images are supported (max 5MB).", "error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify("Image exceeds 5MB limit.", "error");
      return;
    }
    setPhotoFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      notify("Please sign in (or click 1-Click Demo Login) to lock an item in the Vault.", "info");
      return;
    }
    if (!photoFile && !notes.trim()) {
      notify("Please upload a photo or add descriptive notes for Agent 1 Vision.", "error");
      return;
    }

    setScanning(true);
    try {
      const formData = new FormData();
      if (photoFile) formData.append("photo", photoFile);
      formData.append("locationZone", zone);
      formData.append("latitude", String(lat));
      formData.append("longitude", String(lng));
      formData.append("foundTimestamp", new Date(foundTime).toISOString());
      if (notes.trim()) formData.append("notes", notes.trim());

      const res = await apiFetch<FoundSubmitResponse>("/api/items/found", {
        method: "POST",
        body: formData,
      });

      setSubmitted(res);
      notify("Item sealed inside Privacy Vault! Agent 2 matching completed.", "success");
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-cyan-400">
            <Sparkles className="w-3.5 h-3.5" /> Agent 1: Intake &amp; Vision Vault
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            Report a Found Item
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Upload a photo—Agent 1 extracts private details into the sealed vault and hides the raw image from public view.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold shrink-0">
          <Lock className="w-4 h-4" />
          <span>Privacy Vault Locked</span>
        </div>
      </div>

      {submitted ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="vault-card rounded-2xl p-6 sm:p-8 border border-emerald-500/30 space-y-6"
        >
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-semibold mb-2">
                <Lock className="w-3 h-3" /> Privacy Vault Sealed
              </div>
              <h2 className="text-xl font-bold text-white">
                {submitted.agent1.publicSummary}
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                Raw photo &amp; sensitive forensic clues are encrypted in{" "}
                <code className="text-cyan-300 font-mono">hidden_details</code> and will never appear in public feeds. Agent 2 has checked all active lost reports.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl bg-slate-950/60 border border-white/10 p-4">
              <div className="text-[11px] uppercase text-slate-400">Extracted Category</div>
              <div className="text-sm font-bold text-white mt-1">
                {submitted.agent1.category}
              </div>
            </div>
            <div className="rounded-xl bg-slate-950/60 border border-white/10 p-4">
              <div className="text-[11px] uppercase text-slate-400">Privacy Shield Level</div>
              <div className="text-sm font-bold text-cyan-300 mt-1">
                {submitted.agent1.sensitivityLevel} SENSITIVITY
              </div>
            </div>
            <div className="rounded-xl bg-slate-950/60 border border-white/10 p-4">
              <div className="text-[11px] uppercase text-slate-400">Location Zone</div>
              <div className="text-sm font-bold text-white mt-1">
                {submitted.item.locationZone}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/vault"
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <span>View in Blind Vault</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              onClick={() => {
                setSubmitted(null);
                setPhotoFile(null);
                setPreviewUrl(null);
                setNotes("");
              }}
              className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-sm font-semibold transition-colors"
            >
              Report Another Found Item
            </button>
          </div>
        </motion.div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Photo Dropzone + Notes */}
          <div className="lg:col-span-6 space-y-5">
            <div className="vault-card rounded-2xl p-5 space-y-4">
              <label className="block text-sm font-semibold text-white">
                Item Photo (Sealed from Public View)
              </label>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleFile(f);
                }}
                className={`relative rounded-2xl border-2 border-dashed transition-all overflow-hidden ${
                  dragging
                    ? "border-cyan-400 bg-cyan-500/10"
                    : "border-white/15 bg-slate-950/60 hover:border-indigo-400/50"
                }`}
              >
                {previewUrl ? (
                  <div className="relative h-64 w-full">
                    <img
                      src={previewUrl}
                      alt="Found item preview"
                      className="w-full h-full object-cover"
                    />
                    {scanning && (
                      <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px] flex flex-col items-center justify-center">
                        <div className="absolute left-0 right-0 h-0.5 bg-cyan-400 shadow-[0_0_16px_4px_rgba(6,182,212,0.8)] animate-scan-line" />
                        <div className="px-4 py-2 rounded-full bg-slate-900/90 border border-cyan-400/40 text-cyan-300 text-xs font-mono font-semibold flex items-center gap-2">
                          <Sparkles className="w-4 h-4 animate-pulse" />
                          <span>AI Vision Scanning &amp; Redacting...</span>
                        </div>
                      </div>
                    )}
                    {!scanning && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoFile(null);
                          setPreviewUrl(null);
                        }}
                        className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/75 text-xs text-slate-200 hover:text-white border border-white/15"
                      >
                        Change Photo
                      </button>
                    )}
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center h-64 cursor-pointer p-6 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mb-3">
                      <UploadCloud className="w-6 h-6 text-indigo-400" />
                    </div>
                    <p className="text-sm font-semibold text-white">
                      Drag &amp; drop a photo here, or click to browse
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      JPEG, PNG, or WebP up to 5MB • Protected by Privacy Vault
                    </p>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFile(f);
                      }}
                    />
                  </label>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Private Finder Notes (Stored only in encrypted hidden_details)
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional: e.g., Found under desk 14; has a small sticker on the case and USB-C cable inside..."
                  className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Time Found
                </label>
                <input
                  type="datetime-local"
                  value={foundTime}
                  onChange={(e) => setFoundTime(e.target.value)}
                  className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
          </div>

          {/* Right: Interactive Map & Submit */}
          <div className="lg:col-span-6 space-y-5">
            <div className="vault-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <MapPin className="w-4 h-4 text-cyan-400" />
                <span>Pin Exact Location &amp; Campus Zone</span>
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
                heightClass="h-64"
              />
            </div>

            <div className="vault-card rounded-2xl p-5 space-y-4">
              <div className="flex items-start gap-3 text-xs text-slate-300">
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Once submitted, Agent 1 seals your photo and notes, Agent 2 alerts matching owners, and you earn{" "}
                  <strong className="text-emerald-300">+50 Karma</strong> upon verified handover.
                </span>
              </div>

              <button
                type="submit"
                disabled={scanning}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 transition-all"
              >
                <FileImage className="w-4 h-4" />
                <span>
                  {scanning ? "Agent 1 Scanning & Locking Vault..." : "Scan & Lock Item in Vault"}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
