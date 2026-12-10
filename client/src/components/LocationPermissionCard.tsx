import {
  Crosshair,
  ShieldCheck,
  MapPin,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  X,
} from "lucide-react";
import { formatDistanceLabel } from "@shared/types";
import { useLocationContext, type PreciseCoords } from "../context/LocationContext";
import { useToast } from "../context/ToastContext";

interface LocationPermissionCardProps {
  onLocationAcquired?: (coords: PreciseCoords) => void;
  purposeText?: string;
  compact?: boolean;
}

export function LocationPermissionCard({
  onLocationAcquired,
  purposeText = "Allow VaultMatch AI to access your precise GPS location to drop an exact pin where the item was lost or found and match items within meters of your exact spot.",
  compact = false,
}: LocationPermissionCardProps) {
  const {
    consent,
    browserPermission,
    coords,
    locating,
    error,
    requestPreciseLocation,
    dismissPrompt,
    clearLocation,
  } = useLocationContext();
  const { notify } = useToast();

  const handleAllow = async () => {
    const acquired = await requestPreciseLocation();
    if (acquired) {
      notify(
        `Precise GPS locked (±${acquired.accuracyMeters}m) near ${acquired.nearestZone.name}`,
        "success"
      );
      onLocationAcquired?.(acquired);
    }
  };

  if (coords && browserPermission === "granted") {
    return (
      <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <div className="text-xs leading-snug">
            <span className="font-semibold text-emerald-200">
              Precise Location Active
            </span>{" "}
            <span className="font-mono text-emerald-300/90">
              (±{coords.accuracyMeters}m)
            </span>
            <span className="text-slate-300 block sm:inline sm:ml-2">
              Nearest zone:{" "}
              <strong className="text-white">{coords.nearestZone.name}</strong> (
              {formatDistanceLabel(coords.distanceToZoneMeters)})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={locating}
            onClick={handleAllow}
            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-[11px] font-semibold text-emerald-200 inline-flex items-center gap-1 transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${locating ? "animate-spin" : ""}`} />
            <span>{locating ? "Updating..." : "Use My Spot"}</span>
          </button>
          <button
            type="button"
            onClick={clearLocation}
            title="Clear precise location"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (consent === "dismissed" && !error) {
    return (
      <div className="rounded-xl bg-slate-900/75 border border-white/10 px-3.5 py-2 flex items-center justify-between gap-3">
        <span className="text-xs text-slate-400 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-indigo-400" />
          Using manual map pin. Want meter-level GPS accuracy?
        </span>
        <button
          type="button"
          disabled={locating}
          onClick={handleAllow}
          className="px-3 py-1 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-500/40 text-xs font-semibold text-indigo-200 inline-flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{locating ? "Locating..." : "Enable Precise GPS"}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border ${
        error || browserPermission === "denied"
          ? "bg-amber-500/10 border-amber-500/30"
          : "bg-indigo-500/10 border-indigo-500/30"
      } ${compact ? "p-3.5" : "p-4"} space-y-3`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
            error || browserPermission === "denied"
              ? "bg-amber-500/15 border-amber-500/30"
              : "bg-cyan-500/15 border-cyan-500/30"
          }`}
        >
          {error || browserPermission === "denied" ? (
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          ) : (
            <Crosshair className="w-4 h-4 text-cyan-400" />
          )}
        </div>
        <div className="flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
              <span>Precise Location Permission</span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            </h4>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {error
              ? error
              : browserPermission === "denied"
              ? "Browser location access is currently blocked. Allow location for this site in your browser's address bar lock icon to use precise GPS, or drop a pin manually below."
              : purposeText}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pl-12">
        <button
          type="button"
          disabled={locating || browserPermission === "unsupported"}
          onClick={handleAllow}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-md shadow-indigo-600/20 transition-all"
        >
          <Crosshair className={`w-3.5 h-3.5 ${locating ? "animate-spin" : ""}`} />
          <span>
            {locating
              ? "Requesting GPS Lock..."
              : browserPermission === "denied"
              ? "Retry Precise Location"
              : "Allow Precise Location"}
          </span>
        </button>

        <button
          type="button"
          onClick={dismissPrompt}
          className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-medium transition-colors"
        >
          Not Now (Use Manual Pin)
        </button>
      </div>
    </div>
  );
}
