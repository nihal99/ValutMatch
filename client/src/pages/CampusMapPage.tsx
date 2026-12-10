import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import { MapPin, Flame, Shield, AlertTriangle, Navigation } from "lucide-react";
import {
  CAMPUS_CENTER,
  haversineDistanceMeters,
  formatDistanceLabel,
  type PublicFoundItemDTO,
  type VenueZone,
} from "@shared/types";
import { apiFetch } from "../utils/api";
import { foundPinIcon, lostPinIcon, userGpsIcon } from "../utils/leafletSetup";
import { useLocationContext } from "../context/LocationContext";
import { LocationPermissionCard } from "../components/LocationPermissionCard";

interface LostPin {
  id: number;
  category: string;
  locationZone: string;
  latitude: number;
  longitude: number;
  lostTimestamp: string;
  status: string;
}

interface HotspotZone extends VenueZone {
  lostCount: number;
  foundCount: number;
  totalActivity: number;
}

interface MapPinsResponse {
  foundPins: PublicFoundItemDTO[];
  lostPins: LostPin[];
  hotspots: HotspotZone[];
}

function FocusUserGps({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], 16, { animate: true });
  }, [lat, lng, map]);
  return null;
}

export function CampusMapPage() {
  const { coords } = useLocationContext();
  const [data, setData] = useState<MapPinsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [centerOnUser, setCenterOnUser] = useState(false);

  useEffect(() => {
    apiFetch<MapPinsResponse>("/api/items/map/pins")
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-cyan-400">
            <MapPin className="w-3.5 h-3.5" /> Spatio-Temporal Intelligence
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            Campus &amp; Venue Hotspot Map
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Privacy-safe clusters of Vault Found items and active Lost alerts across campus zones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-cyan-300">
            <span className="w-3 h-3 rounded-full bg-cyan-400 inline-block" /> Found in Vault
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <span className="w-3 h-3 rounded-full bg-amber-400 inline-block" /> Lost Alert
          </span>
          {coords && (
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="w-3 h-3 rounded-full bg-emerald-400 inline-block" /> Your Precise GPS
            </span>
          )}
        </div>
      </div>

      <LocationPermissionCard
        compact
        purposeText="Allow VaultMatch AI to access your precise GPS position to center the map on your exact location and show meter-level distances to nearby Vault items."
        onLocationAcquired={() => setCenterOnUser(true)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Map */}
        <div className="lg:col-span-8 vault-card rounded-2xl overflow-hidden h-[500px] border border-white/10">
          {loading ? (
            <div className="w-full h-full animate-pulse bg-slate-900/70" />
          ) : (
            <MapContainer
              center={
                centerOnUser && coords
                  ? [coords.latitude, coords.longitude]
                  : CAMPUS_CENTER
              }
              zoom={16}
              className="w-full h-full"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              {centerOnUser && coords && (
                <FocusUserGps lat={coords.latitude} lng={coords.longitude} />
              )}

              {coords && (
                <>
                  <Circle
                    center={[coords.latitude, coords.longitude]}
                    radius={Math.min(Math.max(coords.accuracyMeters, 15), 250)}
                    pathOptions={{
                      color: "#10B981",
                      fillColor: "#10B981",
                      fillOpacity: 0.14,
                      weight: 1.5,
                    }}
                  />
                  <Marker
                    position={[coords.latitude, coords.longitude]}
                    icon={userGpsIcon}
                  >
                    <Popup>
                      <div className="space-y-1 text-xs">
                        <div className="font-bold text-emerald-300">
                          Your Precise GPS Location
                        </div>
                        <div className="text-slate-300">
                          Accuracy: ±{coords.accuracyMeters} m
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                </>
              )}

              {data?.hotspots.map((hz) => (
                <Circle
                  key={hz.name}
                  center={[hz.latitude, hz.longitude]}
                  radius={55 + hz.totalActivity * 14}
                  pathOptions={{
                    color: hz.lostCount >= 2 ? "#F59E0B" : "#6366F1",
                    fillColor: hz.lostCount >= 2 ? "#F59E0B" : "#6366F1",
                    fillOpacity: 0.14,
                    weight: 1,
                  }}
                />
              ))}

              {data?.foundPins.map((pin) => {
                const dist = coords
                  ? haversineDistanceMeters(
                      coords.latitude,
                      coords.longitude,
                      pin.latitude,
                      pin.longitude
                    )
                  : null;
                return (
                  <Marker
                    key={`found-${pin.id}`}
                    position={[pin.latitude, pin.longitude]}
                    icon={foundPinIcon}
                  >
                    <Popup>
                      <div className="space-y-1 text-xs min-w-[170px]">
                        <div className="font-bold text-cyan-300">
                          Vault Found • {pin.category}
                        </div>
                        <div className="text-white font-medium">{pin.publicSummary}</div>
                        <div className="text-slate-400">Zone: {pin.locationZone}</div>
                        {dist !== null && (
                          <div className="text-emerald-300 font-mono">
                            {formatDistanceLabel(dist)} from your spot
                          </div>
                        )}
                        <div className="text-slate-400">Status: {pin.status}</div>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}

              {data?.lostPins.map((pin) => (
                <Marker
                  key={`lost-${pin.id}`}
                  position={[pin.latitude, pin.longitude]}
                  icon={lostPinIcon}
                >
                  <Popup>
                    <div className="space-y-1 text-xs min-w-[160px]">
                      <div className="font-bold text-amber-300">
                        Lost Report • {pin.category}
                      </div>
                      <div className="text-slate-300">Zone: {pin.locationZone}</div>
                      <div className="text-slate-400">
                        Reported:{" "}
                        {new Date(pin.lostTimestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          )}
        </div>

        {/* Hotspot Analytics Sidebar */}
        <div className="lg:col-span-4 vault-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-400" />
              <span>Hotspot Analytics</span>
            </h2>
            <span className="text-[11px] font-mono text-slate-400">BY ZONE</span>
          </div>

          <div className="space-y-3">
            {data?.hotspots.map((zone, idx) => {
              const dist = coords
                ? haversineDistanceMeters(
                    coords.latitude,
                    coords.longitude,
                    zone.latitude,
                    zone.longitude
                  )
                : null;
              return (
                <div
                  key={zone.name}
                  className="rounded-xl bg-slate-950/70 border border-white/10 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-md bg-indigo-500/20 text-indigo-300 text-[11px] font-mono font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="text-sm font-semibold text-white">
                        {zone.name}
                      </span>
                    </div>
                    {dist !== null ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono flex items-center gap-1">
                        <Navigation className="w-2.5 h-2.5" /> {formatDistanceLabel(dist)}
                      </span>
                    ) : (
                      zone.lostCount >= 2 && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> High Loss
                        </span>
                      )
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-slate-900/90 px-2.5 py-1.5 flex items-center justify-between">
                      <span className="text-slate-400">Found</span>
                      <span className="font-mono font-bold text-cyan-300">
                        {zone.foundCount}
                      </span>
                    </div>
                    <div className="rounded-lg bg-slate-900/90 px-2.5 py-1.5 flex items-center justify-between">
                      <span className="text-slate-400">Lost</span>
                      <span className="font-mono font-bold text-amber-300">
                        {zone.lostCount}
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Shield className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span className="truncate">Handoff: {zone.handoffDesk}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
