import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

// Fix default Leaflet marker icon paths in Vite bundles
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

export const foundPinIcon = L.divIcon({
  className: "vault-pin-found",
  html: `<div style="width:18px;height:18px;border-radius:9999px;background:#06B6D4;border:3px solid #070B14;box-shadow:0 0 12px rgba(6,182,212,0.85);"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

export const lostPinIcon = L.divIcon({
  className: "vault-pin-lost",
  html: `<div style="width:18px;height:18px;border-radius:9999px;background:#F59E0B;border:3px solid #070B14;box-shadow:0 0 12px rgba(245,158,11,0.85);"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

export const pickerPinIcon = L.divIcon({
  className: "vault-pin-picker",
  html: `<div style="width:22px;height:22px;border-radius:9999px;background:#6366F1;border:3px solid #F8FAFC;box-shadow:0 0 16px rgba(99,102,241,0.95);"></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

export const userGpsIcon = L.divIcon({
  className: "vault-pin-user-gps",
  html: `<div style="position:relative;width:20px;height:20px;display:flex;align-items:center;justify-content:center;"><div style="position:absolute;inset:0;border-radius:9999px;background:rgba(16,185,129,0.35);"></div><div style="width:12px;height:12px;border-radius:9999px;background:#10B981;border:2.5px solid #FFFFFF;box-shadow:0 0 12px rgba(16,185,129,0.95);"></div></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});
