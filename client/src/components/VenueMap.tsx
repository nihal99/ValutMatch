import { memo, useEffect, useState } from 'react';
import { ExternalLink, Layers } from 'lucide-react';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import type { PublicVaultItemDTO } from '@shared/security';
import { buildGoogleMapsUrl, getVenueEnvironment, type EnvironmentId } from '@shared/venues';
import { ensureLeafletIcons, VAULT_MARKER_ICONS } from '../lib/leafletSetup';

export type MapLayerMode = 'google-road' | 'google-satellite' | 'google-terrain' | 'osm' | 'google-embed';

interface VenueMapProps {
  environmentId: EnvironmentId;
  items?: PublicVaultItemDTO[];
  selectedCoords?: { lat: number; lng: number } | null;
  onSelectCoords?: (coords: { lat: number; lng: number }) => void;
  heightClass?: string;
  ariaLabel?: string;
}

const GOOGLE_MAPS_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';

const LAYER_CONFIG: Record<
  Exclude<MapLayerMode, 'google-embed'>,
  { label: string; url: string; subdomains?: string[]; attribution: string }
> = {
  'google-road': {
    label: 'Google Maps',
    url: 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    attribution: '&copy; Google Maps',
  },
  'google-satellite': {
    label: 'Satellite',
    url: 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    attribution: '&copy; Google Satellite',
  },
  'google-terrain': {
    label: 'Terrain',
    url: 'https://mt{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    attribution: '&copy; Google Terrain',
  },
  osm: {
    label: 'OSM',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    subdomains: ['a', 'b', 'c'],
    attribution: '&copy; OpenStreetMap contributors',
  },
};

function MapViewportUpdater({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom, { animate: true });
  }, [map, center, zoom]);
  return null;
}

function MapClickHandler({
  onSelect,
}: {
  onSelect?: (coords: { lat: number; lng: number }) => void;
}) {
  useMapEvents({
    click(e) {
      if (onSelect) {
        onSelect({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      }
    },
  });
  return null;
}

/**
 * Interactive spatial radar connected to Google Maps (Roadmap, Satellite, Terrain,
 * optional Google Maps Embed API, and direct Google Maps directions links).
 */
export const VenueMap = memo(function VenueMap({
  environmentId,
  items = [],
  selectedCoords,
  onSelectCoords,
  heightClass = 'h-72',
  ariaLabel = 'Interactive Google Maps venue radar',
}: VenueMapProps) {
  ensureLeafletIcons();
  const [layerMode, setLayerMode] = useState<MapLayerMode>('google-road');
  const env = getVenueEnvironment(environmentId);

  const focusLat = selectedCoords?.lat ?? env.center[0];
  const focusLng = selectedCoords?.lng ?? env.center[1];
  const openGoogleMapsHref = buildGoogleMapsUrl(focusLat, focusLng, 'view');
  const activeTile =
    layerMode === 'google-embed' ? LAYER_CONFIG['google-road'] : LAYER_CONFIG[layerMode];

  const layerOptions: Array<{ id: MapLayerMode; label: string }> = [
    { id: 'google-road', label: 'Google Maps' },
    { id: 'google-satellite', label: 'Satellite' },
    { id: 'google-terrain', label: 'Terrain' },
    { id: 'osm', label: 'OSM' },
  ];
  if (GOOGLE_MAPS_KEY) {
    layerOptions.push({ id: 'google-embed', label: 'Google Embed' });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Map layer switcher"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-700 bg-[#070B14] p-1"
        >
          <Layers className="h-3.5 w-3.5 text-cyan-400 mx-1" aria-hidden="true" />
          {layerOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={layerMode === opt.id}
              onClick={() => setLayerMode(opt.id)}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                layerMode === opt.id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <a
          href={openGoogleMapsHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${env.name} in Google Maps (opens in new tab)`}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
        >
          Open in Google Maps
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>

      <div
        className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-700/80 bg-[#0B1220]`}
        role="region"
        aria-label={ariaLabel}
      >
        {layerMode === 'google-embed' && GOOGLE_MAPS_KEY ? (
          <iframe
            title={`Google Maps view of ${env.name}`}
            src={`https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&q=${focusLat},${focusLng}&zoom=${env.defaultZoom}`}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        ) : (
          <MapContainer
            center={env.center}
            zoom={env.defaultZoom}
            scrollWheelZoom={false}
            className="w-full h-full"
          >
            <MapViewportUpdater center={env.center} zoom={env.defaultZoom} />
            <MapClickHandler onSelect={onSelectCoords} />
            <TileLayer
              key={layerMode}
              attribution={activeTile.attribution}
              url={activeTile.url}
              subdomains={activeTile.subdomains ?? ['a', 'b', 'c']}
            />

            {env.zones.map((zone) => (
              <Marker
                key={zone.id}
                position={[zone.lat, zone.lng]}
                icon={VAULT_MARKER_ICONS.zone}
              >
                <Popup>
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-cyan-300">{zone.name}</p>
                    <p className="text-slate-200">{zone.securityDesk}</p>
                    <p className="text-slate-300">{zone.deskHours}</p>
                    <a
                      href={buildGoogleMapsUrl(zone.lat, zone.lng, 'directions')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-cyan-300 underline font-semibold pt-1"
                    >
                      Google Maps Directions →
                    </a>
                  </div>
                </Popup>
              </Marker>
            ))}

            {items.map((item) => (
              <Marker
                key={item.id}
                position={[item.lat, item.lng]}
                icon={VAULT_MARKER_ICONS.found}
              >
                <Popup>
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-emerald-300">{item.category}</p>
                    <p className="text-slate-100">{item.publicSummary}</p>
                    <p className="text-slate-300">Zone: {item.zoneName}</p>
                    <a
                      href={buildGoogleMapsUrl(item.lat, item.lng, 'view')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-cyan-300 underline font-semibold pt-1"
                    >
                      View Pin on Google Maps →
                    </a>
                  </div>
                </Popup>
              </Marker>
            ))}

            {selectedCoords && (
              <Marker
                position={[selectedCoords.lat, selectedCoords.lng]}
                icon={VAULT_MARKER_ICONS.selected}
              >
                <Popup>
                  <span className="text-xs font-semibold text-amber-300">
                    Selected Pin ({selectedCoords.lat.toFixed(4)}, {selectedCoords.lng.toFixed(4)})
                  </span>
                </Popup>
              </Marker>
            )}
          </MapContainer>
        )}
      </div>
    </div>
  );
});
