import { Router } from "express";
import fs from "fs";
import { db } from "../db.js";
import { foundItems, lostReports, matches, recoveryPasses } from "../../shared/schema.js";
import { desc, eq, inArray } from "drizzle-orm";
import { createLostReportSchema, getZoneDefaults } from "../../shared/types.js";
import { requireAuth } from "../middleware/auth.js";
import { imageUpload } from "../middleware/upload.js";
import { parseLostItemPrompt } from "../services/aiEngine.js";
import { runMatchingForLostReport } from "../services/matching.js";
import { toPublicFoundItemDTO } from "../utils/dto.js";

const router = Router();

router.post(
  "/",
  requireAuth,
  imageUpload.single("referencePhoto"),
  async (req, res) => {
    const parsed = createLostReportSchema.safeParse(req.body);
    if (!parsed.success) {
      if (req.file) fs.unlink(req.file.path, () => {});
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid lost report" });
      return;
    }

    // Agent 1: Parse conversational lost description
    const aiParsed = await parseLostItemPrompt(parsed.data.rawPrompt);
    const zone = getZoneDefaults(parsed.data.locationZone || aiParsed.locationZone);

    const lostTimestamp = parsed.data.lostTimestamp
      ? new Date(parsed.data.lostTimestamp)
      : new Date(aiParsed.lostTimestampIso);

    const referenceImageUrl = req.file ? `/uploads/${req.file.filename}` : null;

    const [created] = await db
      .insert(lostReports)
      .values({
        userId: req.user!.id,
        rawPrompt: parsed.data.rawPrompt.trim(),
        category: aiParsed.category,
        description: aiParsed.description,
        identifyingClues: aiParsed.identifyingClues,
        referenceImageUrl,
        locationZone: zone.name,
        latitude: parsed.data.latitude ?? zone.latitude,
        longitude: parsed.data.longitude ?? zone.longitude,
        lostTimestamp: Number.isNaN(lostTimestamp.getTime()) ? new Date() : lostTimestamp,
        status: "ACTIVE",
      })
      .returning();

    // Agent 2: Immediate Multimodal & Spatio-Temporal Matching
    await runMatchingForLostReport(created.id);

    const [refreshedReport] = await db
      .select()
      .from(lostReports)
      .where(eq(lostReports.id, created.id))
      .limit(1);

    const foundMatches = await db
      .select()
      .from(matches)
      .where(eq(matches.lostReportId, created.id))
      .orderBy(desc(matches.matchConfidence));

    const foundIds = foundMatches.map((m) => m.foundItemId);
    const matchedItems =
      foundIds.length > 0
        ? await db
            .select({
              id: foundItems.id,
              category: foundItems.category,
              publicSummary: foundItems.publicSummary,
              sensitivityLevel: foundItems.sensitivityLevel,
              rawImageUrl: foundItems.rawImageUrl,
              locationZone: foundItems.locationZone,
              latitude: foundItems.latitude,
              longitude: foundItems.longitude,
              foundTimestamp: foundItems.foundTimestamp,
              status: foundItems.status,
              sourceChannel: foundItems.sourceChannel,
              createdAt: foundItems.createdAt,
            })
            .from(foundItems)
            .where(inArray(foundItems.id, foundIds))
        : [];

    const itemMap = new Map(matchedItems.map((i) => [i.id, toPublicFoundItemDTO(i)]));

    res.status(201).json({
      report: {
        ...refreshedReport,
        lostTimestamp: refreshedReport.lostTimestamp.toISOString(),
        createdAt: refreshedReport.createdAt.toISOString(),
      },
      agent1UsedFallback: aiParsed.usedFallback,
      matches: foundMatches.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
        foundItem: itemMap.get(m.foundItemId),
      })),
    });
  }
);

router.get("/mine", requireAuth, async (req, res) => {
  const reports = await db
    .select()
    .from(lostReports)
    .where(eq(lostReports.userId, req.user!.id))
    .orderBy(desc(lostReports.createdAt));

  const reportIds = reports.map((r) => r.id);
  const userMatches =
    reportIds.length > 0
      ? await db
          .select()
          .from(matches)
          .where(inArray(matches.lostReportId, reportIds))
          .orderBy(desc(matches.matchConfidence))
      : [];

  const foundIds = Array.from(new Set(userMatches.map((m) => m.foundItemId)));
  const matchedFoundRows =
    foundIds.length > 0
      ? await db
          .select({
            id: foundItems.id,
            category: foundItems.category,
            publicSummary: foundItems.publicSummary,
            sensitivityLevel: foundItems.sensitivityLevel,
            rawImageUrl: foundItems.rawImageUrl,
            locationZone: foundItems.locationZone,
            latitude: foundItems.latitude,
            longitude: foundItems.longitude,
            foundTimestamp: foundItems.foundTimestamp,
            status: foundItems.status,
            sourceChannel: foundItems.sourceChannel,
            createdAt: foundItems.createdAt,
          })
          .from(foundItems)
          .where(inArray(foundItems.id, foundIds))
      : [];

  const itemMap = new Map(matchedFoundRows.map((i) => [i.id, toPublicFoundItemDTO(i)]));

  const passes = await db
    .select()
    .from(recoveryPasses)
    .where(eq(recoveryPasses.claimantId, req.user!.id))
    .orderBy(desc(recoveryPasses.createdAt));

  res.json({
    reports: reports.map((r) => ({
      ...r,
      lostTimestamp: r.lostTimestamp.toISOString(),
      createdAt: r.createdAt.toISOString(),
    })),
    matches: userMatches.map((m) => ({
      ...m,
      createdAt: m.createdAt.toISOString(),
      foundItem: itemMap.get(m.foundItemId),
    })),
    passes: passes.map((p) => ({
      ...p,
      redeemedAt: p.redeemedAt ? p.redeemedAt.toISOString() : null,
      createdAt: p.createdAt.toISOString(),
    })),
  });
});

export default router;
