import { useEffect, useRef } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  useMapEvents,
  useMap,
} from "react-leaflet";
import { CAMPUS_CENTER, VENUE_ZONES, getZoneDefaults } from "@shared/types";
import { pickerPinIcon, userGpsIcon } from "../utils/leafletSetup";
import { useLocationContext, type PreciseCoords } from "../context/LocationContext";
import { LocationPermissionCard } from "./LocationPermissionCard";

interface CampusMapPickerProps {
  zone: string;
  latitude: number;
  longitude: number;
  onChange: (zone: string, lat: number, lng: number) => void;
  heightClass?: string;
}

function MapClickHandler({
  onPick,
}: {
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function RecenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom(), { animate: true });
  }, [lat, lng, map]);
  return null;
}

export function CampusMapPicker({
  zone,
  latitude,
  longitude,
  onChange,
  heightClass = "h-64",
}: CampusMapPickerProps) {
  const { coords } = useLocationContext();
  const appliedInitialGpsRef = useRef(false);

  const applyPreciseCoords = (c: PreciseCoords) => {
    onChange(c.nearestZone.name, c.latitude, c.longitude);
  };

  useEffect(() => {
    if (coords && !appliedInitialGpsRef.current) {
      appliedInitialGpsRef.current = true;
      onChange(coords.nearestZone.name, coords.latitude, coords.longitude);
    }
  }, [coords]);

  const handleZoneChange = (newZone: string) => {
    const defaults = getZoneDefaults(newZone);
    onChange(defaults.name, defaults.latitude, defaults.longitude);
  };

  return (
    <div className="space-y-3">
      <LocationPermissionCard
        compact
        onLocationAcquired={applyPreciseCoords}
      />

      <div className="flex flex-wrap gap-2">
        {VENUE_ZONES.map((z) => (
          <button
            key={z.name}
            type="button"
            onClick={() => handleZoneChange(z.name)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              zone === z.name
                ? "bg-indigo-600/30 border-indigo-400 text-white"
                : "bg-slate-900/70 border-white/10 text-slate-300 hover:border-white/25"
            }`}
          >
            {z.name}
          </button>
        ))}
      </div>

      <div className={`rounded-xl overflow-hidden border border-white/10 ${heightClass}`}>
        <MapContainer
          center={[latitude || CAMPUS_CENTER[0], longitude || CAMPUS_CENTER[1]]}
          zoom={17}
          className="w-full h-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap lat={latitude} lng={longitude} />
          <MapClickHandler
            onPick={(lat, lng) => onChange(zone, Number(lat.toFixed(6)), Number(lng.toFixed(6)))}
          />
          {coords && (
            <>
              <Circle
                center={[coords.latitude, coords.longitude]}
                radius={Math.min(Math.max(coords.accuracyMeters, 15), 250)}
                pathOptions={{
                  color: "#10B981",
                  fillColor: "#10B981",
                  fillOpacity: 0.14,
                  weight: 1,
                }}
              />
              <Marker
                position={[coords.latitude, coords.longitude]}
                icon={userGpsIcon}
              />
            </>
          )}
          <Marker position={[latitude, longitude]} icon={pickerPinIcon} />
        </MapContainer>
      </div>
      <p className="text-[11px] text-slate-400">
        Selected Zone: <span className="text-cyan-300 font-medium">{zone}</span> • Exact Pin:{" "}
        <span className="font-mono text-slate-300">
          {latitude.toFixed(5)}, {longitude.toFixed(5)}
        </span>{" "}
        (click anywhere on map to adjust)
      </p>
    </div>
  );
}
