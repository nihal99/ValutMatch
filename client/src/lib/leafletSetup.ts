import L from 'leaflet';

const createPinSvgDataUrl = (fill: string): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="40" viewBox="0 0 28 40"><path d="M14 0C6.27 0 0 6.27 0 14c0 10.5 14 26 14 26s14-15.5 14-26C28 6.27 21.73 0 14 0z" fill="${fill}" stroke="#0F172A" stroke-width="2"/><circle cx="14" cy="14" r="5" fill="#F8FAFC"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

let iconsConfigured = false;

/**
 * Fixes Leaflet default marker icons for Vite production builds using inline SVG data URIs
 * so zero external CDN icon requests fail.
 */
export function ensureLeafletIcons(): void {
  if (iconsConfigured) return;
  iconsConfigured = true;

  const defaultIcon = L.icon({
    iconUrl: createPinSvgDataUrl('#22D3EE'),
    iconSize: [28, 40],
    iconAnchor: [14, 40],
    popupAnchor: [0, -34],
  });

  L.Marker.prototype.options.icon = defaultIcon;
}

export const VAULT_MARKER_ICONS = {
  zone: L.icon({
    iconUrl: createPinSvgDataUrl('#38BDF8'),
    iconSize: [24, 34],
    iconAnchor: [12, 34],
    popupAnchor: [0, -28],
  }),
  found: L.icon({
    iconUrl: createPinSvgDataUrl('#10B981'),
    iconSize: [28, 40],
    iconAnchor: [14, 40],
    popupAnchor: [0, -34],
  }),
  selected: L.icon({
    iconUrl: createPinSvgDataUrl('#F59E0B'),
    iconSize: [30, 42],
    iconAnchor: [15, 42],
    popupAnchor: [0, -36],
  }),
};
