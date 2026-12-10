import {
  pgTable,
  serial,
  text,
  integer,
  doublePrecision,
  timestamp,
  jsonb,
  boolean,
} from "drizzle-orm/pg-core";

export interface HiddenDetails {
  brand?: string;
  color?: string;
  serialOrOcr?: string;
  distinguishingMarks?: string[];
  wallpaperOrContents?: string;
  securityHints?: string[];
  rawAnalysis?: string;
}

export interface VerificationQuestion {
  id: string;
  question: string;
}

export interface VerificationAnswer {
  id: string;
  answer: string;
}

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  role: text("role").$type<"user" | "admin">().notNull().default("user"),
  karmaPoints: integer("karma_points").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const foundItems = pgTable("found_items", {
  id: serial("id").primaryKey(),
  reporterId: integer("reporter_id").references(() => users.id, { onDelete: "set null" }),
  category: text("category").notNull(),
  publicSummary: text("public_summary").notNull(),
  hiddenDetails: jsonb("hidden_details").$type<HiddenDetails>().notNull(),
  sensitivityLevel: text("sensitivity_level").$type<"HIGH" | "STANDARD">().notNull(),
  rawImageUrl: text("raw_image_url"),
  locationZone: text("location_zone").notNull(),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  foundTimestamp: timestamp("found_timestamp").notNull(),
  status: text("status")
    .$type<"IN_VAULT" | "MATCHED" | "CLAIMED" | "RECOVERED">()
    .notNull()
    .default("IN_VAULT"),
  sourceChannel: text("source_channel")
    .$type<"WEB" | "TELEGRAM_BOT" | "WHATSAPP_BOT">()
    .notNull()
    .default("WEB"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const lostReports = pgTable("lost_reports", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  rawPrompt: text("raw_prompt").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  identifyingClues: jsonb("identifying_clues").$type<string[]>().notNull(),
  referenceImageUrl: text("reference_image_url"),
  locationZone: text("location_zone").notNull(),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  lostTimestamp: timestamp("lost_timestamp").notNull(),
  status: text("status")
    .$type<"ACTIVE" | "MATCHED" | "RECOVERED">()
    .notNull()
    .default("ACTIVE"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const matches = pgTable("matches", {
  id: serial("id").primaryKey(),
  lostReportId: integer("lost_report_id")
    .references(() => lostReports.id, { onDelete: "cascade" })
    .notNull(),
  foundItemId: integer("found_item_id")
    .references(() => foundItems.id, { onDelete: "cascade" })
    .notNull(),
  matchConfidence: integer("match_confidence").notNull(),
  reasoningSummary: text("reasoning_summary").notNull(),
  semanticScore: integer("semantic_score").notNull(),
  temporalScore: integer("temporal_score").notNull(),
  spatialScore: integer("spatial_score").notNull(),
  notified: boolean("notified").notNull().default(false),
  status: text("status")
    .$type<"PENDING" | "VERIFIED" | "DISMISSED">()
    .notNull()
    .default("PENDING"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const verificationAttempts = pgTable("verification_attempts", {
  id: serial("id").primaryKey(),
  foundItemId: integer("found_item_id")
    .references(() => foundItems.id, { onDelete: "cascade" })
    .notNull(),
  claimantId: integer("claimant_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  attemptNumber: integer("attempt_number").notNull(),
  questions: jsonb("questions").$type<VerificationQuestion[]>().notNull(),
  answers: jsonb("answers").$type<VerificationAnswer[] | null>(),
  verificationScore: integer("verification_score"),
  decision: text("decision")
    .$type<"PENDING" | "APPROVED" | "MANUAL_REVIEW" | "REJECTED">()
    .notNull()
    .default("PENDING"),
  aiReasoning: text("ai_reasoning"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const recoveryPasses = pgTable("recovery_passes", {
  id: serial("id").primaryKey(),
  foundItemId: integer("found_item_id")
    .references(() => foundItems.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  claimantId: integer("claimant_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  verificationAttemptId: integer("verification_attempt_id")
    .references(() => verificationAttempts.id, { onDelete: "cascade" })
    .notNull(),
  qrToken: text("qr_token").notNull().unique(),
  handoverPin: text("handover_pin").notNull(),
  recommendedLocation: text("recommended_location").notNull(),
  status: text("status").$type<"ACTIVE" | "REDEEMED">().notNull().default("ACTIVE"),
  redeemedAt: timestamp("redeemed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  foundItemId: integer("found_item_id")
    .references(() => foundItems.id, { onDelete: "cascade" })
    .notNull(),
  senderId: integer("sender_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  senderMask: text("sender_mask")
    .$type<"Verified Owner" | "Finder" | "Security Desk">()
    .notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
