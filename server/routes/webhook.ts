import { Router } from "express";
import { db } from "../db.js";
import { foundItems, matches, users } from "../../shared/schema.js";
import { eq } from "drizzle-orm";
import { botWebhookSchema, getZoneDefaults } from "../../shared/types.js";
import { analyzeFoundItem } from "../services/aiEngine.js";
import { runMatchingForFoundItem } from "../services/matching.js";
import { toPublicFoundItemDTO } from "../utils/dto.js";

const router = Router();

const SAMPLE_BOT_PAYLOADS = [
  {
    notes: "Found a silver Apple MacBook Pro 14-inch with a NASA sticker near the Library silent study pods, asset tag ending M44.",
    locationZone: "Library",
  },
  {
    notes: "Found a black Bellroy slim leather wallet with campus transit card ending 7712 at the Cafeteria patio.",
    locationZone: "Cafeteria",
  },
  {
    notes: "Found white Apple AirPods Pro case with a green carabiner clip by the Sports Complex front courts.",
    locationZone: "Sports Complex",
  },
];

router.post("/bot", async (req, res) => {
  const parsed = botWebhookSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid bot payload" });
    return;
  }

  const sample =
    SAMPLE_BOT_PAYLOADS[Math.floor(Math.random() * SAMPLE_BOT_PAYLOADS.length)];

  const notes = parsed.data.message || sample.notes;
  const zone = getZoneDefaults(parsed.data.locationZone || sample.locationZone);

  // Attribute bot intake to demo student reporter if present so finder karma & chat work cleanly
  const [demoFinder] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, "student@demo.com"))
    .limit(1);

  const aiAnalysis = await analyzeFoundItem({
    notes,
    locationZone: zone.name,
  });

  const [created] = await db
    .insert(foundItems)
    .values({
      reporterId: demoFinder?.id ?? null,
      category: aiAnalysis.category,
      publicSummary: aiAnalysis.publicSummary,
      hiddenDetails: aiAnalysis.hiddenDetails,
      sensitivityLevel: aiAnalysis.sensitivityLevel,
      rawImageUrl: null,
      locationZone: zone.name,
      latitude: zone.latitude + (Math.random() - 0.5) * 0.0005,
      longitude: zone.longitude + (Math.random() - 0.5) * 0.0005,
      foundTimestamp: new Date(),
      status: "IN_VAULT",
      sourceChannel: parsed.data.channel,
    })
    .returning();

  await runMatchingForFoundItem(created.id);

  const [refreshed] = await db
    .select()
    .from(foundItems)
    .where(eq(foundItems.id, created.id))
    .limit(1);

  const itemMatches = await db
    .select()
    .from(matches)
    .where(eq(matches.foundItemId, created.id));

  res.status(201).json({
    ok: true,
    channel: parsed.data.channel,
    item: toPublicFoundItemDTO(refreshed || created),
    matchesTriggered: itemMatches.length,
    highConfidenceMatches: itemMatches.filter((m) => m.matchConfidence >= 65).length,
  });
});

export default router;
