import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { findNearestVenueZone, type VenueZone } from "@shared/types";

export type GeoConsentStatus = "undecided" | "granted" | "dismissed" | "denied";
export type BrowserGeoPermission = "prompt" | "granted" | "denied" | "unsupported";

export interface PreciseCoords {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  nearestZone: VenueZone;
  distanceToZoneMeters: number;
  updatedAt: string;
}

interface LocationContextValue {
  consent: GeoConsentStatus;
  browserPermission: BrowserGeoPermission;
  coords: PreciseCoords | null;
  locating: boolean;
  error: string | null;
  requestPreciseLocation: () => Promise<PreciseCoords | null>;
  dismissPrompt: () => void;
  clearLocation: () => void;
}

const CONSENT_STORAGE_KEY = "vaultmatch_geo_consent";

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [consent, setConsent] = useState<GeoConsentStatus>(() => {
    const saved = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (saved === "granted" || saved === "dismissed" || saved === "denied") {
      return saved;
    }
    return "undecided";
  });

  const [browserPermission, setBrowserPermission] = useState<BrowserGeoPermission>(() =>
    typeof navigator !== "undefined" && "geolocation" in navigator
      ? "prompt"
      : "unsupported"
  );
  const [coords, setCoords] = useState<PreciseCoords | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPosition = useCallback((): Promise<PreciseCoords | null> => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setBrowserPermission("unsupported");
      setError("Geolocation is not supported by this browser.");
      return Promise.resolve(null);
    }

    setLocating(true);
    setError(null);

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const latitude = Number(pos.coords.latitude.toFixed(6));
          const longitude = Number(pos.coords.longitude.toFixed(6));
          const accuracyMeters = Math.round(pos.coords.accuracy || 15);
          const { zone, distanceMeters } = findNearestVenueZone(latitude, longitude);

          const nextCoords: PreciseCoords = {
            latitude,
            longitude,
            accuracyMeters,
            nearestZone: zone,
            distanceToZoneMeters: distanceMeters,
            updatedAt: new Date().toISOString(),
          };

          setCoords(nextCoords);
          setBrowserPermission("granted");
          setConsent("granted");
          localStorage.setItem(CONSENT_STORAGE_KEY, "granted");
          setLocating(false);
          resolve(nextCoords);
        },
        (geoErr) => {
          setLocating(false);
          if (geoErr.code === geoErr.PERMISSION_DENIED) {
            setBrowserPermission("denied");
            setConsent("denied");
            localStorage.setItem(CONSENT_STORAGE_KEY, "denied");
            setError(
              "Location permission was denied. Enable location access in your browser site settings or pick a pin manually on the map."
            );
          } else if (geoErr.code === geoErr.TIMEOUT) {
            setError("GPS lock timed out. Try again or drop a pin manually on the map.");
          } else {
            setError(
              "Unable to acquire precise GPS coordinates right now. You can drop a pin manually on the map."
            );
          }
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        }
      );
    });
  }, []);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("permissions" in navigator)) return;

    let mounted = true;
    navigator.permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (!mounted) return;
        setBrowserPermission(status.state);
        if (
          status.state === "granted" &&
          localStorage.getItem(CONSENT_STORAGE_KEY) === "granted"
        ) {
          fetchPosition();
        }
        status.onchange = () => {
          if (!mounted) return;
          setBrowserPermission(status.state);
        };
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [fetchPosition]);

  const requestPreciseLocation = useCallback(async () => {
    return fetchPosition();
  }, [fetchPosition]);

  const dismissPrompt = useCallback(() => {
    setConsent("dismissed");
    localStorage.setItem(CONSENT_STORAGE_KEY, "dismissed");
    setError(null);
  }, []);

  const clearLocation = useCallback(() => {
    setCoords(null);
    setConsent("undecided");
    localStorage.removeItem(CONSENT_STORAGE_KEY);
    setError(null);
  }, []);

  return (
    <LocationContext.Provider
      value={{
        consent,
        browserPermission,
        coords,
        locating,
        error,
        requestPreciseLocation,
        dismissPrompt,
        clearLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error("useLocationContext must be used within LocationProvider");
  return ctx;
}
