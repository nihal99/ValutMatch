import { db } from "../db.js";
import {
  foundItems,
  lostReports,
  matches,
  recoveryPasses,
  chatMessages,
} from "../../shared/schema.js";
import { eq, ne, and } from "drizzle-orm";
import { evaluateMatch } from "./aiEngine.js";
import { getZoneDefaults } from "../../shared/types.js";
import crypto from "crypto";

/**
 * Agent 2 Runner: Matches a newly created Lost Report against all eligible Vault Found Items.
 */
export async function runMatchingForLostReport(lostReportId: number): Promise<void> {
  const [lost] = await db
    .select()
    .from(lostReports)
    .where(eq(lostReports.id, lostReportId))
    .limit(1);

  if (!lost) return;

  const candidateFoundItems = await db
    .select()
    .from(foundItems)
    .where(ne(foundItems.status, "RECOVERED"));

  let hasStrongMatch = false;

  for (const found of candidateFoundItems) {
    const existing = await db
      .select({ id: matches.id })
      .from(matches)
      .where(
        and(
          eq(matches.lostReportId, lost.id),
          eq(matches.foundItemId, found.id)
        )
      )
      .limit(1);

    if (existing.length > 0) continue;

    const result = await evaluateMatch({
      lost: {
        category: lost.category,
        description: lost.description,
        identifyingClues: lost.identifyingClues,
        locationZone: lost.locationZone,
        latitude: lost.latitude,
        longitude: lost.longitude,
        lostTimestamp: lost.lostTimestamp,
      },
      found: {
        category: found.category,
        publicSummary: found.publicSummary,
        hiddenDetails: found.hiddenDetails,
        locationZone: found.locationZone,
        latitude: found.latitude,
        longitude: found.longitude,
        foundTimestamp: found.foundTimestamp,
      },
    });

    if (result.matchConfidence >= 45) {
      const notified = result.matchConfidence >= 65;
      if (notified) hasStrongMatch = true;

      await db.insert(matches).values({
        lostReportId: lost.id,
        foundItemId: found.id,
        matchConfidence: result.matchConfidence,
        reasoningSummary: result.reasoningSummary,
        semanticScore: result.semanticScore,
        temporalScore: result.temporalScore,
        spatialScore: result.spatialScore,
        notified,
        status: "PENDING",
      });

      if (notified && found.status === "IN_VAULT") {
        await db
          .update(foundItems)
          .set({ status: "MATCHED" })
          .where(eq(foundItems.id, found.id));
      }
    }
  }

  if (hasStrongMatch && lost.status === "ACTIVE") {
    await db
      .update(lostReports)
      .set({ status: "MATCHED" })
      .where(eq(lostReports.id, lost.id));
  }
}

/**
 * Agent 2 Runner: Matches a newly created Found Item against all ACTIVE/MATCHED Lost Reports.
 */
export async function runMatchingForFoundItem(foundItemId: number): Promise<void> {
  const [found] = await db
    .select()
    .from(foundItems)
    .where(eq(foundItems.id, foundItemId))
    .limit(1);

  if (!found || found.status === "RECOVERED") return;

  const candidateLostReports = await db
    .select()
    .from(lostReports)
    .where(ne(lostReports.status, "RECOVERED"));

  let hasStrongMatch = false;

  for (const lost of candidateLostReports) {
    const existing = await db
      .select({ id: matches.id })
      .from(matches)
      .where(
        and(
          eq(matches.lostReportId, lost.id),
          eq(matches.foundItemId, found.id)
        )
      )
      .limit(1);

    if (existing.length > 0) continue;

    const result = await evaluateMatch({
      lost: {
        category: lost.category,
        description: lost.description,
        identifyingClues: lost.identifyingClues,
        locationZone: lost.locationZone,
        latitude: lost.latitude,
        longitude: lost.longitude,
        lostTimestamp: lost.lostTimestamp,
      },
      found: {
        category: found.category,
        publicSummary: found.publicSummary,
        hiddenDetails: found.hiddenDetails,
        locationZone: found.locationZone,
        latitude: found.latitude,
        longitude: found.longitude,
        foundTimestamp: found.foundTimestamp,
      },
    });

    if (result.matchConfidence >= 45) {
      const notified = result.matchConfidence >= 65;
      if (notified) hasStrongMatch = true;

      await db.insert(matches).values({
        lostReportId: lost.id,
        foundItemId: found.id,
        matchConfidence: result.matchConfidence,
        reasoningSummary: result.reasoningSummary,
        semanticScore: result.semanticScore,
        temporalScore: result.temporalScore,
        spatialScore: result.spatialScore,
        notified,
        status: "PENDING",
      });

      if (notified && lost.status === "ACTIVE") {
        await db
          .update(lostReports)
          .set({ status: "MATCHED" })
          .where(eq(lostReports.id, lost.id));
      }
    }
  }

  if (hasStrongMatch && found.status === "IN_VAULT") {
    await db
      .update(foundItems)
      .set({ status: "MATCHED" })
      .where(eq(foundItems.id, found.id));
  }
}

/**
 * Agent 4: Coordination & Recovery Agent
 * Unlocks Masked Chat, recommends safe handoff desk, and creates a One-Time QR + 6-digit PIN Recovery Pass.
 */
export async function triggerAgent4Coordination(params: {
  foundItemId: number;
  claimantId: number;
  verificationAttemptId: number;
}) {
  const [found] = await db
    .select()
    .from(foundItems)
    .where(eq(foundItems.id, params.foundItemId))
    .limit(1);

  if (!found) {
    throw new Error("Found item not found for recovery coordination.");
  }

  // Check if pass already exists
  const [existingPass] = await db
    .select()
    .from(recoveryPasses)
    .where(eq(recoveryPasses.foundItemId, params.foundItemId))
    .limit(1);

  if (existingPass) return existingPass;

  const zoneInfo = getZoneDefaults(found.locationZone);
  const qrToken = `VM-PASS-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
  const handoverPin = String(crypto.randomInt(100000, 999999));

  const [createdPass] = await db
    .insert(recoveryPasses)
    .values({
      foundItemId: params.foundItemId,
      claimantId: params.claimantId,
      verificationAttemptId: params.verificationAttemptId,
      qrToken,
      handoverPin,
      recommendedLocation: zoneInfo.handoffDesk,
      status: "ACTIVE",
    })
    .returning();

  await db
    .update(foundItems)
    .set({ status: "CLAIMED" })
    .where(eq(foundItems.id, params.foundItemId));

  await db
    .update(matches)
    .set({ status: "VERIFIED" })
    .where(eq(matches.foundItemId, params.foundItemId));

  await db.insert(chatMessages).values({
    foundItemId: params.foundItemId,
    senderId: params.claimantId,
    senderMask: "Security Desk",
    content: `Ownership verified by Agent 3 Gatekeeper. Masked Recovery Channel is now open. Recommended safe handoff point: ${zoneInfo.handoffDesk}. Present your One-Time QR Code or 6-digit PIN at pickup.`,
  });

  return createdPass;
}
