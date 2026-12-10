import { Router } from "express";
import fs from "fs";
import path from "path";
import { db } from "../db.js";
import { foundItems, lostReports, matches, recoveryPasses } from "../../shared/schema.js";
import { desc, eq, ne, sql } from "drizzle-orm";
import { createFoundItemSchema, VENUE_ZONES, getZoneDefaults } from "../../shared/types.js";
import { requireAuth } from "../middleware/auth.js";
import { imageUpload, UPLOADS_DIR } from "../middleware/upload.js";
import { analyzeFoundItem } from "../services/aiEngine.js";
import { runMatchingForFoundItem } from "../services/matching.js";
import { toPublicFoundItemDTO } from "../utils/dto.js";

const router = Router();

// Explicit public columns — NEVER select hiddenDetails or expose rawImageUrl in JSON
const publicColumns = {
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
};

router.get("/", async (req, res) => {
  const category = typeof req.query.category === "string" ? req.query.category : "";
  const zone = typeof req.query.zone === "string" ? req.query.zone : "";
  const status = typeof req.query.status === "string" ? req.query.status : "";
  const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";

  const rows = await db
    .select(publicColumns)
    .from(foundItems)
    .orderBy(desc(foundItems.createdAt));

  const filtered = rows.filter((row) => {
    if (category && category !== "ALL" && row.category !== category) return false;
    if (zone && zone !== "ALL" && row.locationZone !== zone) return false;
    if (status && status !== "ALL" && row.status !== status) return false;
    if (
      q &&
      !row.publicSummary.toLowerCase().includes(q) &&
      !row.category.toLowerCase().includes(q) &&
      !row.locationZone.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  res.json({ items: filtered.map(toPublicFoundItemDTO) });
});

router.get("/stats", async (_req, res) => {
  const [vaultCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(foundItems);
  const [matchCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(matches);
  const [recoveredCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(foundItems)
    .where(eq(foundItems.status, "RECOVERED"));
  const [redeemedCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(recoveryPasses)
    .where(eq(recoveryPasses.status, "REDEEMED"));

  res.json({
    itemsProtected: vaultCount?.count ?? 0,
    matchesMade: matchCount?.count ?? 0,
    successfulRecoveries: Math.max(recoveredCount?.count ?? 0, redeemedCount?.count ?? 0),
  });
});

router.get("/map/pins", async (_req, res) => {
  const foundRows = await db
    .select(publicColumns)
    .from(foundItems)
    .where(ne(foundItems.status, "RECOVERED"));

  const lostRows = await db
    .select({
      id: lostReports.id,
      category: lostReports.category,
      locationZone: lostReports.locationZone,
      latitude: lostReports.latitude,
      longitude: lostReports.longitude,
      lostTimestamp: lostReports.lostTimestamp,
      status: lostReports.status,
    })
    .from(lostReports)
    .where(ne(lostReports.status, "RECOVERED"));

  const allFound = await db
    .select({
      locationZone: foundItems.locationZone,
    })
    .from(foundItems);

  const allLost = await db
    .select({
      locationZone: lostReports.locationZone,
    })
    .from(lostReports);

  const hotspots = VENUE_ZONES.map((zone) => {
    const lostCount = allLost.filter((l) => l.locationZone === zone.name).length;
    const foundCount = allFound.filter((f) => f.locationZone === zone.name).length;
    return {
      ...zone,
      lostCount,
      foundCount,
      totalActivity: lostCount + foundCount,
    };
  }).sort((a, b) => b.totalActivity - a.totalActivity);

  res.json({
    foundPins: foundRows.map(toPublicFoundItemDTO),
    lostPins: lostRows.map((l) => ({
      id: l.id,
      category: l.category,
      locationZone: l.locationZone,
      latitude: l.latitude,
      longitude: l.longitude,
      lostTimestamp: l.lostTimestamp.toISOString(),
      status: l.status,
    })),
    hotspots,
  });
});

router.get("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid item ID." });
    return;
  }

  const [row] = await db
    .select(publicColumns)
    .from(foundItems)
    .where(eq(foundItems.id, id))
    .limit(1);

  if (!row) {
    res.status(404).json({ error: "Vault item not found." });
    return;
  }

  res.json({ item: toPublicFoundItemDTO(row) });
});

router.get("/:id/preview", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid item ID." });
    return;
  }

  const [row] = await db
    .select({
      sensitivityLevel: foundItems.sensitivityLevel,
      rawImageUrl: foundItems.rawImageUrl,
    })
    .from(foundItems)
    .where(eq(foundItems.id, id))
    .limit(1);

  if (!row) {
    res.status(404).json({ error: "Item not found." });
    return;
  }

  if (row.sensitivityLevel === "HIGH") {
    res.status(403).json({
      error: "Privacy Vault Locked: High-sensitivity items never expose image previews.",
    });
    return;
  }

  if (!row.rawImageUrl) {
    res.status(404).json({ error: "No preview available." });
    return;
  }

  const filename = path.basename(row.rawImageUrl);
  const fullPath = path.join(UPLOADS_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: "Preview asset not found." });
    return;
  }

  res.setHeader("X-Vault-Privacy", "blurred-standard-preview");
  res.sendFile(fullPath);
});

router.post(
  "/found",
  requireAuth,
  imageUpload.single("photo"),
  async (req, res) => {
    const parsed = createFoundItemSchema.safeParse(req.body);
    if (!parsed.success) {
      if (req.file) fs.unlink(req.file.path, () => {});
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid submission" });
      return;
    }

    const zone = getZoneDefaults(parsed.data.locationZone);
    const foundTimestamp = parsed.data.foundTimestamp
      ? new Date(parsed.data.foundTimestamp)
      : new Date();

    if (Number.isNaN(foundTimestamp.getTime())) {
      if (req.file) fs.unlink(req.file.path, () => {});
      res.status(400).json({ error: "Invalid foundTimestamp date." });
      return;
    }

    let imageBuffer: Buffer | undefined;
    let mimeType: string | undefined;
    let rawImageUrl: string | null = null;

    if (req.file) {
      imageBuffer = fs.readFileSync(req.file.path);
      mimeType = req.file.mimetype;
      rawImageUrl = `/uploads/${req.file.filename}`;
    }

    // Agent 1: Intake & Vision Analysis
    const aiAnalysis = await analyzeFoundItem({
      imageBuffer,
      mimeType,
      originalFilename: req.file?.originalname,
      notes: parsed.data.notes,
      locationZone: zone.name,
    });

    const [created] = await db
      .insert(foundItems)
      .values({
        reporterId: req.user!.id,
        category: parsed.data.category || aiAnalysis.category,
        publicSummary: parsed.data.publicSummary || aiAnalysis.publicSummary,
        hiddenDetails: aiAnalysis.hiddenDetails,
        sensitivityLevel: aiAnalysis.sensitivityLevel,
        rawImageUrl,
        locationZone: zone.name,
        latitude: parsed.data.latitude ?? zone.latitude,
        longitude: parsed.data.longitude ?? zone.longitude,
        foundTimestamp,
        status: "IN_VAULT",
        sourceChannel: "WEB",
      })
      .returning(publicColumns);

    // Trigger Agent 2 Matching asynchronously or inline (inline ensures immediate consistency)
    await runMatchingForFoundItem(created.id);

    const [refreshed] = await db
      .select(publicColumns)
      .from(foundItems)
      .where(eq(foundItems.id, created.id))
      .limit(1);

    res.status(201).json({
      item: toPublicFoundItemDTO(refreshed || created),
      agent1: {
        category: (refreshed || created).category,
        publicSummary: (refreshed || created).publicSummary,
        sensitivityLevel: (refreshed || created).sensitivityLevel,
        usedFallback: aiAnalysis.usedFallback,
        privacyLocked: true,
      },
    });
  }
);

export default router;
