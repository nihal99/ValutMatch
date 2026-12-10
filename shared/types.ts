import { z } from "zod";
import type { HiddenDetails, VerificationQuestion, VerificationAnswer } from "./schema.js";

export const ITEM_CATEGORIES = [
  "Electronics",
  "ID Card",
  "Wallet",
  "Accessories",
  "Books",
  "Other",
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const SENSITIVITY_LEVELS = ["HIGH", "STANDARD"] as const;
export type SensitivityLevel = (typeof SENSITIVITY_LEVELS)[number];

export interface VenueZone {
  name: string;
  latitude: number;
  longitude: number;
  handoffDesk: string;
  description: string;
}

export const VENUE_ZONES: VenueZone[] = [
  {
    name: "Library",
    latitude: 37.8722,
    longitude: -122.2595,
    handoffDesk: "Library Help Counter (1st Floor)",
    description: "Central Library & Quiet Study Wing",
  },
  {
    name: "Cafeteria",
    latitude: 37.8712,
    longitude: -122.2582,
    handoffDesk: "Student Union Info Desk",
    description: "Commons Dining Hall & Espresso Bar",
  },
  {
    name: "Main Auditorium",
    latitude: 37.8728,
    longitude: -122.2572,
    handoffDesk: "Auditorium Security Booth",
    description: "Grand Lecture Hall & Event Atrium",
  },
  {
    name: "Sports Complex",
    latitude: 37.8702,
    longitude: -122.2602,
    handoffDesk: "Athletics Front Desk",
    description: "Fitness Center, Courts & Locker Wing",
  },
  {
    name: "Parking",
    latitude: 37.8734,
    longitude: -122.261,
    handoffDesk: "Main Security Desk (Gate A)",
    description: "North Transit Hub & Parking Structure",
  },
  {
    name: "Engineering Quad",
    latitude: 37.8718,
    longitude: -122.2565,
    handoffDesk: "Main Security Desk (Hall 4)",
    description: "Innovation Labs & Courtyard",
  },
];

export const CAMPUS_CENTER: [number, number] = [37.8719, -122.2586];

export function getZoneDefaults(zoneName: string): VenueZone {
  const found = VENUE_ZONES.find(
    (z) => z.name.toLowerCase() === zoneName.trim().toLowerCase()
  );
  return found ?? VENUE_ZONES[0];
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function findNearestVenueZone(
  latitude: number,
  longitude: number
): { zone: VenueZone; distanceMeters: number } {
  let best = VENUE_ZONES[0];
  let bestDist = haversineDistanceMeters(
    latitude,
    longitude,
    best.latitude,
    best.longitude
  );

  for (let i = 1; i < VENUE_ZONES.length; i++) {
    const z = VENUE_ZONES[i];
    const dist = haversineDistanceMeters(latitude, longitude, z.latitude, z.longitude);
    if (dist < bestDist) {
      best = z;
      bestDist = dist;
    }
  }
  return { zone: best, distanceMeters: bestDist };
}

export function formatDistanceLabel(meters: number): string {
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

// Strict Public DTO - NEVER includes rawImageUrl or hiddenDetails
export interface PublicFoundItemDTO {
  id: number;
  category: string;
  publicSummary: string;
  sensitivityLevel: "HIGH" | "STANDARD";
  hasBlurredPreview: boolean;
  previewUrl: string | null;
  locationZone: string;
  latitude: number;
  longitude: number;
  foundTimestamp: string;
  status: "IN_VAULT" | "MATCHED" | "CLAIMED" | "RECOVERED";
  sourceChannel: "WEB" | "TELEGRAM_BOT" | "WHATSAPP_BOT";
  createdAt: string;
}

export interface AdminFoundItemDTO extends PublicFoundItemDTO {
  rawImageUrl: string | null;
  hiddenDetails: HiddenDetails;
  reporterId: number | null;
}

export interface UserDTO {
  id: number;
  email: string;
  displayName: string;
  role: "user" | "admin";
  karmaPoints: number;
}

export interface LostReportDTO {
  id: number;
  userId: number;
  rawPrompt: string;
  category: string;
  description: string;
  identifyingClues: string[];
  referenceImageUrl: string | null;
  locationZone: string;
  latitude: number;
  longitude: number;
  lostTimestamp: string;
  status: "ACTIVE" | "MATCHED" | "RECOVERED";
  createdAt: string;
}

export interface MatchDTO {
  id: number;
  lostReportId: number;
  foundItemId: number;
  matchConfidence: number;
  reasoningSummary: string;
  semanticScore: number;
  temporalScore: number;
  spatialScore: number;
  notified: boolean;
  status: "PENDING" | "VERIFIED" | "DISMISSED";
  createdAt: string;
  foundItem?: PublicFoundItemDTO;
  lostReport?: LostReportDTO;
}

export interface VerificationAttemptDTO {
  id: number;
  foundItemId: number;
  claimantId: number;
  attemptNumber: number;
  questions: VerificationQuestion[];
  answers: VerificationAnswer[] | null;
  verificationScore: number | null;
  decision: "PENDING" | "APPROVED" | "MANUAL_REVIEW" | "REJECTED";
  aiReasoning: string | null;
  createdAt: string;
}

export interface RecoveryPassDTO {
  id: number;
  foundItemId: number;
  claimantId: number;
  verificationAttemptId: number;
  qrToken: string;
  handoverPin: string;
  recommendedLocation: string;
  status: "ACTIVE" | "REDEEMED";
  redeemedAt: string | null;
  createdAt: string;
  itemSummary?: string;
  itemCategory?: string;
}

export interface ChatMessageDTO {
  id: number;
  foundItemId: number;
  senderMask: "Verified Owner" | "Finder" | "Security Desk";
  content: string;
  isMine: boolean;
  createdAt: string;
}

// Zod Validation Schemas
export const registerSchema = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  displayName: z.string().min(2, "Display name must be at least 2 characters").max(60),
});

export const loginSchema = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

export const createFoundItemSchema = z.object({
  locationZone: z.string().min(2).max(80),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  foundTimestamp: z.string().optional(),
  notes: z.string().max(1000).optional(),
  // Optional overrides if user edits AI-extracted public fields before locking
  category: z.enum(ITEM_CATEGORIES).optional(),
  publicSummary: z.string().min(3).max(180).optional(),
});

export const createLostReportSchema = z.object({
  rawPrompt: z.string().min(8, "Please describe what you lost in a bit more detail").max(1200),
  locationZone: z.string().min(2).max(80).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  lostTimestamp: z.string().optional(),
});

export const submitVerificationAnswersSchema = z.object({
  attemptId: z.number().int().positive(),
  answers: z
    .array(
      z.object({
        id: z.string().min(1),
        answer: z.string().min(1, "Please answer each security question").max(400),
      })
    )
    .length(3, "All 3 security questions must be answered"),
});

export const sendChatMessageSchema = z.object({
  content: z.string().trim().min(1, "Message cannot be empty").max(800),
});

export const redeemHandoverSchema = z.object({
  pin: z.string().regex(/^\d{6}$/, "6-digit numeric PIN is required").optional(),
  qrToken: z.string().min(6).optional(),
}).refine((data) => Boolean(data.pin || data.qrToken), {
  message: "Either 6-digit PIN or QR token is required",
});

export const botWebhookSchema = z.object({
  channel: z.enum(["TELEGRAM_BOT", "WHATSAPP_BOT"]).default("TELEGRAM_BOT"),
  message: z.string().min(5).max(1000).optional(),
  locationZone: z.string().min(2).max(80).optional(),
});

export const adminReviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().max(400).optional(),
});
