import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Lock,
  Search,
  MapPin,
  Clock,
  Shield,
  EyeOff,
  CheckCircle2,
  Bot,
  Crosshair,
  Navigation,
} from "lucide-react";
import {
  ITEM_CATEGORIES,
  VENUE_ZONES,
  haversineDistanceMeters,
  formatDistanceLabel,
  type PublicFoundItemDTO,
} from "@shared/types";
import { apiFetch } from "../utils/api";
import { VerificationModal } from "../components/VerificationModal";
import { useLocationContext } from "../context/LocationContext";
import { LocationPermissionCard } from "../components/LocationPermissionCard";

export function VaultFeedPage() {
  const { coords } = useLocationContext();
  const [items, setItems] = useState<PublicFoundItemDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [zone, setZone] = useState("ALL");
  const [sortNearest, setSortNearest] = useState(false);
  const [showPermissionPrompt, setShowPermissionPrompt] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PublicFoundItemDTO | null>(null);

  const loadItems = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== "ALL") params.set("category", category);
      if (zone !== "ALL") params.set("zone", zone);
      if (search.trim()) params.set("q", search.trim());
      const res = await apiFetch<{ items: PublicFoundItemDTO[] }>(
        `/api/items?${params.toString()}`
      );
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, [category, zone]);

  const handleToggleNearest = async () => {
    if (sortNearest) {
      setSortNearest(false);
      return;
    }
    if (coords) {
      setSortNearest(true);
      return;
    }
    setShowPermissionPrompt(true);
  };

  const filtered = items
    .filter((item) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        item.publicSummary.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.locationZone.toLowerCase().includes(q)
      );
    })
    .map((item) => ({
      item,
      distanceMeters: coords
        ? haversineDistanceMeters(
            coords.latitude,
            coords.longitude,
            item.latitude,
            item.longitude
          )
        : null,
    }))
    .sort((a, b) => {
      if (sortNearest && a.distanceMeters !== null && b.distanceMeters !== null) {
        return a.distanceMeters - b.distanceMeters;
      }
      return 0;
    });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-7">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-cyan-400">
            <Shield className="w-3.5 h-3.5" /> Zero-Leak Public Feed
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            Blind-Match Public Vault
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            High-value items hide all photos; standard items show blurred previews only. Click any item to challenge the Agent 3 AI Gatekeeper.
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleNearest}
          className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border transition-colors shrink-0 ${
            sortNearest && coords
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
              : "vault-card hover:border-cyan-400/50 text-slate-200"
          }`}
        >
          <Crosshair className="w-4 h-4 text-cyan-400" />
          <span>
            {sortNearest && coords
              ? "Sorted by Nearest to Me"
              : "Find Nearest Items (GPS)"}
          </span>
        </button>
      </div>

      {(showPermissionPrompt || coords) && (
        <LocationPermissionCard
          compact
          purposeText="Allow precise GPS access to calculate exact meter distances to found items near your current spot without exposing private finder details."
          onLocationAcquired={() => {
            setSortNearest(true);
            setShowPermissionPrompt(false);
          }}
        />
      )}

      {/* Filters */}
      <div className="vault-card rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search generic summaries, category, or zone..."
            className="w-full rounded-xl bg-slate-950/75 border border-white/10 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">All Categories</option>
            {ITEM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-4">
          <select
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">All Venue Zones</option>
            {VENUE_ZONES.map((z) => (
              <option key={z.name} value={z.name}>
                {z.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="vault-card rounded-2xl h-72 animate-pulse bg-slate-900/60"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="vault-card rounded-2xl p-12 text-center text-slate-400">
          No vault items match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map(({ item, distanceMeters }, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
              className="vault-card vault-card-hover rounded-2xl overflow-hidden flex flex-col"
            >
              {/* Privacy-First Visual Header */}
              <div className="relative h-40 bg-slate-950 flex items-center justify-center overflow-hidden border-b border-white/10">
                {item.sensitivityLevel === "STANDARD" && item.hasBlurredPreview && item.previewUrl ? (
                  <>
                    <img
                      src={item.previewUrl}
                      alt="Blurred item preview"
                      className="w-full h-full object-cover blur-xl scale-125 opacity-60 pointer-events-none select-none"
                    />
                    <div className="absolute inset-0 bg-slate-950/45 flex flex-col items-center justify-center gap-1.5">
                      <EyeOff className="w-6 h-6 text-cyan-300" />
                      <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-200">
                        Blurred Standard Preview
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 text-center px-4">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/35 flex items-center justify-center shadow-inner">
                      <Lock className="w-6 h-6 text-indigo-400" />
                    </div>
                    <span className="text-[11px] font-mono uppercase tracking-widest text-indigo-300">
                      HIGH-VALUE PRIVACY SHIELD
                    </span>
                    <span className="text-[10px] text-slate-500">
                      Photo &amp; serials sealed in Vault
                    </span>
                  </div>
                )}

                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="px-2.5 py-1 rounded-lg bg-black/70 border border-white/10 text-[11px] font-semibold text-white">
                    {item.category}
                  </span>
                  {item.sourceChannel !== "WEB" && (
                    <span className="px-2 py-1 rounded-lg bg-cyan-500/20 border border-cyan-500/30 text-[10px] font-mono text-cyan-300 inline-flex items-center gap-1">
                      <Bot className="w-3 h-3" />
                      {item.sourceChannel === "TELEGRAM_BOT" ? "TG" : "WA"}
                    </span>
                  )}
                </div>

                <div className="absolute top-3 right-3">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${
                      item.status === "RECOVERED"
                        ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                        : item.status === "CLAIMED"
                        ? "bg-amber-500/20 border-amber-500/40 text-amber-300"
                        : item.status === "MATCHED"
                        ? "bg-cyan-500/20 border-cyan-500/40 text-cyan-300"
                        : "bg-indigo-500/20 border-indigo-500/40 text-indigo-200"
                    }`}
                  >
                    {item.status.replace("_", " ")}
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <h3 className="text-base font-bold text-white leading-snug">
                    {item.publicSummary}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                      {item.locationZone}
                    </span>
                    {distanceMeters !== null && (
                      <span className="inline-flex items-center gap-1 text-emerald-300 font-mono">
                        <Navigation className="w-3 h-3" />
                        {formatDistanceLabel(distanceMeters)} away
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-indigo-400" />
                      {new Date(item.foundTimestamp).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>

                {item.status === "RECOVERED" ? (
                  <div className="w-full py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Recovered by Verified Owner</span>
                  </div>
                ) : (
                  <button
                    onClick={() => setSelectedItem(item)}
                    className="w-full py-2.5 rounded-xl bg-indigo-600/25 hover:bg-indigo-600 border border-indigo-500/40 text-indigo-100 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Verify Ownership</span>
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <VerificationModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onVerified={loadItems}
      />
    </div>
  );
}
