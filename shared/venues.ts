export type EnvironmentId = 'campus' | 'transit' | 'event';

export interface VenueZone {
  id: string;
  name: string;
  shortLabel: string;
  lat: number;
  lng: number;
  securityDesk: string;
  deskHours: string;
}

export interface VenueEnvironment {
  id: EnvironmentId;
  name: string;
  subtitle: string;
  center: [number, number];
  defaultZoom: number;
  zones: VenueZone[];
}

export const VENUE_ENVIRONMENTS: Record<EnvironmentId, VenueEnvironment> = {
  campus: {
    id: 'campus',
    name: 'University Campus',
    subtitle: 'Academic & Student Precinct',
    center: [37.4275, -122.1697],
    defaultZoom: 16,
    zones: [
      {
        id: 'library',
        name: 'Library',
        shortLabel: 'Central Library',
        lat: 37.4283,
        lng: -122.1694,
        securityDesk: 'Central Library Ground Security & Info Kiosk',
        deskHours: '07:00 – 23:00',
      },
      {
        id: 'student-union',
        name: 'Student Union',
        shortLabel: 'Student Union',
        lat: 37.4268,
        lng: -122.1708,
        securityDesk: 'Student Union Level 1 Safety Post',
        deskHours: '24/7 Campus Patrol Desk',
      },
      {
        id: 'main-auditorium',
        name: 'Main Auditorium',
        shortLabel: 'Main Auditorium',
        lat: 37.4289,
        lng: -122.1679,
        securityDesk: 'Auditorium Box Office Security Station',
        deskHours: '08:00 – 22:00',
      },
      {
        id: 'science-block',
        name: 'Science Block',
        shortLabel: 'Science Block',
        lat: 37.4271,
        lng: -122.1674,
        securityDesk: 'Science Wing Reception & Lab Safety Desk',
        deskHours: '07:30 – 21:00',
      },
      {
        id: 'sports-complex',
        name: 'Sports Complex',
        shortLabel: 'Sports Complex',
        lat: 37.4258,
        lng: -122.1688,
        securityDesk: 'Athletics Center Front Check-In Desk',
        deskHours: '06:00 – 22:30',
      },
      {
        id: 'north-gate',
        name: 'North Gate',
        shortLabel: 'North Gate',
        lat: 37.4296,
        lng: -122.1705,
        securityDesk: 'North Gatehouse Campus Security Booth',
        deskHours: '24/7 Gatehouse',
      },
    ],
  },
  transit: {
    id: 'transit',
    name: 'Public Transit / Mall',
    subtitle: 'Intermodal Hub & Retail Concourse',
    center: [37.7897, -122.4014],
    defaultZoom: 16,
    zones: [
      {
        id: 'terminal-concourse',
        name: 'Terminal Concourse',
        shortLabel: 'Terminal Concourse',
        lat: 37.7903,
        lng: -122.4018,
        securityDesk: 'Central Transit Lost & Found Booth (Gate B)',
        deskHours: '05:00 – 01:00',
      },
      {
        id: 'food-court',
        name: 'Food Court',
        shortLabel: 'Food Court',
        lat: 37.7894,
        lng: -122.4006,
        securityDesk: 'Level 2 Concierge & Security Desk',
        deskHours: '08:00 – 22:30',
      },
      {
        id: 'main-atrium',
        name: 'Main Atrium',
        shortLabel: 'Main Atrium',
        lat: 37.7899,
        lng: -122.4012,
        securityDesk: 'Atrium Customer Care & Security Kiosk',
        deskHours: '24/7 Hub Security',
      },
      {
        id: 'metro-platform',
        name: 'Metro Platform',
        shortLabel: 'Metro Platform',
        lat: 37.7889,
        lng: -122.4021,
        securityDesk: 'Station Master Control & Safety Booth',
        deskHours: '04:30 – 01:30',
      },
      {
        id: 'east-retail',
        name: 'East Retail',
        shortLabel: 'East Retail',
        lat: 37.7901,
        lng: -122.3996,
        securityDesk: 'East Wing Retail Security Post',
        deskHours: '09:00 – 22:00',
      },
      {
        id: 'pickup-bay',
        name: 'Pickup Bay',
        shortLabel: 'Pickup Bay',
        lat: 37.7886,
        lng: -122.4009,
        securityDesk: 'Curbside Transit Marshals Post',
        deskHours: '24/7 Curbside Patrol',
      },
    ],
  },
  event: {
    id: 'event',
    name: 'Large Event / Summit',
    subtitle: 'Global Tech & Innovation Arena',
    center: [37.7841, -122.4015],
    defaultZoom: 16,
    zones: [
      {
        id: 'keynote-hall',
        name: 'Keynote Hall',
        shortLabel: 'Keynote Hall',
        lat: 37.7848,
        lng: -122.4019,
        securityDesk: 'Hall A Security & Lost Property Desk',
        deskHours: '07:00 – 22:00',
      },
      {
        id: 'dining-pavilion',
        name: 'Dining Pavilion',
        shortLabel: 'Dining Pavilion',
        lat: 37.7836,
        lng: -122.4008,
        securityDesk: 'Pavilion Volunteer Info & Safety Hub',
        deskHours: '07:30 – 21:30',
      },
      {
        id: 'center-stage-arena',
        name: 'Center Stage Arena',
        shortLabel: 'Center Stage',
        lat: 37.7842,
        lng: -122.4014,
        securityDesk: 'Arena Command & Guest Safety Tent',
        deskHours: '24/7 Event Ops',
      },
      {
        id: 'tech-demo-floor',
        name: 'Tech Demo Floor',
        shortLabel: 'Tech Demo Floor',
        lat: 37.7839,
        lng: -122.4027,
        securityDesk: 'Expo Floor Exhibitor Help & Security Desk',
        deskHours: '08:00 – 20:00',
      },
      {
        id: 'vip-lounge',
        name: 'VIP Lounge',
        shortLabel: 'VIP Lounge',
        lat: 37.7849,
        lng: -122.4004,
        securityDesk: 'VIP Concierge & Credentialed Security Desk',
        deskHours: '07:30 – 23:00',
      },
      {
        id: 'badge-check-in',
        name: 'Badge Check-In',
        shortLabel: 'Badge Check-In',
        lat: 37.7832,
        lng: -122.4016,
        securityDesk: 'Main Registration Lost & Found Counter',
        deskHours: '06:30 – 21:00',
      },
    ],
  },
};

export const ENVIRONMENT_LIST: VenueEnvironment[] = Object.values(VENUE_ENVIRONMENTS);

/**
 * Retrieves a venue environment configuration by ID, falling back to `campus` if unknown.
 */
export function getVenueEnvironment(id: string): VenueEnvironment {
  if (id === 'transit' || id === 'event' || id === 'campus') {
    return VENUE_ENVIRONMENTS[id];
  }
  return VENUE_ENVIRONMENTS.campus;
}

/**
 * Looks up a venue zone within an environment by ID or case-insensitive name.
 */
export function getVenueZone(environmentId: EnvironmentId, zoneIdOrName: string): VenueZone {
  const env = getVenueEnvironment(environmentId);
  const needle = zoneIdOrName.trim().toLowerCase();
  const matched = env.zones.find(
    (z) => z.id.toLowerCase() === needle || z.name.toLowerCase() === needle,
  );
  return matched ?? env.zones[0];
}

/**
 * Calculates Haversine distance in meters between two WGS84 coordinates.
 */
export function calculateGeoDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number): number => (deg * Math.PI) / 180;
  const earthRadiusMeters = 6_371_000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusMeters * c);
}

/**
 * Builds an encoded Google Maps place or directions URL for a coordinate pair.
 */
export function buildGoogleMapsUrl(
  lat: number,
  lng: number,
  mode: 'view' | 'directions' = 'view',
): string {
  const coords = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  if (mode === 'directions') {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(coords)}&travelmode=walking`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coords)}`;
}
