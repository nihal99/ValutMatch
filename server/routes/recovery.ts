import { Router } from "express";
import { db } from "../db.js";
import {
  foundItems,
  lostReports,
  matches,
  recoveryPasses,
  chatMessages,
  users,
} from "../../shared/schema.js";
import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";
import { sendChatMessageSchema, redeemHandoverSchema } from "../../shared/types.js";
import { toPublicFoundItemDTO } from "../utils/dto.js";

const router = Router();

async function verifyChatAccess(foundItemId: number, userId: number, role: "user" | "admin") {
  const [item] = await db
    .select()
    .from(foundItems)
    .where(eq(foundItems.id, foundItemId))
    .limit(1);

  if (!item) return { allowed: false as const, reason: "Item not found" };

  const [pass] = await db
    .select()
    .from(recoveryPasses)
    .where(eq(recoveryPasses.foundItemId, foundItemId))
    .limit(1);

  if (!pass) {
    return { allowed: false as const, reason: "Recovery chat is locked until Agent 3 approves ownership." };
  }

  if (role === "admin") {
    return { allowed: true as const, item, pass, mask: "Security Desk" as const };
  }
  if (pass.claimantId === userId) {
    return { allowed: true as const, item, pass, mask: "Verified Owner" as const };
  }
  if (item.reporterId === userId) {
    return { allowed: true as const, item, pass, mask: "Finder" as const };
  }

  return { allowed: false as const, reason: "You are not a verified participant for this item." };
}

router.get("/hub", requireAuth, async (req, res) => {
  const userId = req.user!.id;

  // Items where user is either the Verified Owner (claimant) OR the Finder
  const myFoundItems = await db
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
      reporterId: foundItems.reporterId,
    })
    .from(foundItems)
    .where(eq(foundItems.reporterId, userId))
    .orderBy(desc(foundItems.createdAt));

  const claimantPasses = await db
    .select()
    .from(recoveryPasses)
    .where(eq(recoveryPasses.claimantId, userId))
    .orderBy(desc(recoveryPasses.createdAt));

  const myFoundIds = myFoundItems.map((f) => f.id);
  const finderPasses =
    myFoundIds.length > 0
      ? await db
          .select()
          .from(recoveryPasses)
          .where(inArray(recoveryPasses.foundItemId, myFoundIds))
          .orderBy(desc(recoveryPasses.createdAt))
      : [];

  const allPassItemIds = Array.from(
    new Set([
      ...claimantPasses.map((p) => p.foundItemId),
      ...finderPasses.map((p) => p.foundItemId),
    ])
  );

  const passItems =
    allPassItemIds.length > 0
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
          .where(inArray(foundItems.id, allPassItemIds))
      : [];

  const itemMap = new Map(passItems.map((i) => [i.id, toPublicFoundItemDTO(i)]));

  res.json({
    claimantPasses: claimantPasses.map((p) => ({
      ...p,
      redeemedAt: p.redeemedAt ? p.redeemedAt.toISOString() : null,
      createdAt: p.createdAt.toISOString(),
      item: itemMap.get(p.foundItemId),
    })),
    finderRecoveries: finderPasses.map((p) => ({
      id: p.id,
      foundItemId: p.foundItemId,
      recommendedLocation: p.recommendedLocation,
      status: p.status,
      redeemedAt: p.redeemedAt ? p.redeemedAt.toISOString() : null,
      createdAt: p.createdAt.toISOString(),
      item: itemMap.get(p.foundItemId),
    })),
    myFoundReports: myFoundItems.map(toPublicFoundItemDTO),
  });
});

router.get("/:foundItemId/chat", requireAuth, async (req, res) => {
  const foundItemId = Number(req.params.foundItemId);
  if (!Number.isInteger(foundItemId) || foundItemId <= 0) {
    res.status(400).json({ error: "Invalid item ID." });
    return;
  }

  const access = await verifyChatAccess(foundItemId, req.user!.id, req.user!.role);
  if (!access.allowed) {
    res.status(403).json({ error: access.reason });
    return;
  }

  const msgs = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.foundItemId, foundItemId))
    .orderBy(asc(chatMessages.createdAt));

  res.json({
    myMask: access.mask,
    recommendedLocation: access.pass.recommendedLocation,
    messages: msgs.map((m) => ({
      id: m.id,
      foundItemId: m.foundItemId,
      senderMask: m.senderMask,
      content: m.content,
      isMine: m.senderId === req.user!.id && m.senderMask === access.mask,
      createdAt: m.createdAt.toISOString(),
    })),
  });
});

router.post("/:foundItemId/chat", requireAuth, async (req, res) => {
  const foundItemId = Number(req.params.foundItemId);
  if (!Number.isInteger(foundItemId) || foundItemId <= 0) {
    res.status(400).json({ error: "Invalid item ID." });
    return;
  }

  const parsed = sendChatMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid message" });
    return;
  }

  const access = await verifyChatAccess(foundItemId, req.user!.id, req.user!.role);
  if (!access.allowed) {
    res.status(403).json({ error: access.reason });
    return;
  }

  const [created] = await db
    .insert(chatMessages)
    .values({
      foundItemId,
      senderId: req.user!.id,
      senderMask: access.mask,
      content: parsed.data.content,
    })
    .returning();

  res.status(201).json({
    message: {
      id: created.id,
      foundItemId: created.foundItemId,
      senderMask: created.senderMask,
      content: created.content,
      isMine: true,
      createdAt: created.createdAt.toISOString(),
    },
  });
});

export async function redeemHandoverPass(params: {
  foundItemId?: number;
  pin?: string;
  qrToken?: string;
  actorId: number;
  actorRole: "user" | "admin";
}) {
  const condition = params.foundItemId
    ? eq(recoveryPasses.foundItemId, params.foundItemId)
    : params.qrToken
    ? eq(recoveryPasses.qrToken, params.qrToken.trim())
    : eq(recoveryPasses.handoverPin, params.pin!.trim());

  const [pass] = await db.select().from(recoveryPasses).where(condition).limit(1);

  if (!pass) {
    return { status: 404 as const, error: "Matching Recovery Pass not found." };
  }

  if (pass.status === "REDEEMED") {
    return { status: 409 as const, error: "This Recovery Pass has already been redeemed." };
  }

  const [item] = await db
    .select()
    .from(foundItems)
    .where(eq(foundItems.id, pass.foundItemId))
    .limit(1);

  if (!item) {
    return { status: 404 as const, error: "Found item record missing." };
  }

  if (params.actorRole !== "admin" && item.reporterId !== params.actorId) {
    return {
      status: 403 as const,
      error: "Only the Finder or Security Desk Admin can confirm handover with the 6-digit PIN / QR.",
    };
  }

  if (params.pin && pass.handoverPin !== params.pin.trim()) {
    return { status: 400 as const, error: "Invalid 6-digit Handover PIN." };
  }

  if (params.qrToken && pass.qrToken !== params.qrToken.trim()) {
    return { status: 400 as const, error: "Invalid QR Recovery Token." };
  }

  const now = new Date();
  const [updatedPass] = await db
    .update(recoveryPasses)
    .set({ status: "REDEEMED", redeemedAt: now })
    .where(eq(recoveryPasses.id, pass.id))
    .returning();

  await db
    .update(foundItems)
    .set({ status: "RECOVERED" })
    .where(eq(foundItems.id, pass.foundItemId));

  // Mark linked matched lost reports as RECOVERED
  const linkedMatches = await db
    .select({ lostReportId: matches.lostReportId })
    .from(matches)
    .where(
      and(
        eq(matches.foundItemId, pass.foundItemId),
        or(eq(matches.status, "VERIFIED"), eq(matches.status, "PENDING"))
      )
    );

  if (linkedMatches.length > 0) {
    await db
      .update(lostReports)
      .set({ status: "RECOVERED" })
      .where(
        inArray(
          lostReports.id,
          linkedMatches.map((m) => m.lostReportId)
        )
      );
  }

  let karmaAwarded = 0;
  if (item.reporterId) {
    await db
      .update(users)
      .set({ karmaPoints: sql`${users.karmaPoints} + 50` })
      .where(eq(users.id, item.reporterId));
    karmaAwarded = 50;
  }

  await db.insert(chatMessages).values({
    foundItemId: pass.foundItemId,
    senderId: params.actorId,
    senderMask: "Security Desk",
    content: `Handover confirmed via One-Time Recovery Pass. Item status updated to RECOVERED.${
      karmaAwarded > 0 ? " +50 Good Samaritan Karma points awarded to Finder!" : ""
    }`,
  });

  return {
    status: 200 as const,
    pass: {
      ...updatedPass,
      redeemedAt: updatedPass.redeemedAt ? updatedPass.redeemedAt.toISOString() : null,
      createdAt: updatedPass.createdAt.toISOString(),
    },
    karmaAwarded,
  };
}

router.post("/:foundItemId/redeem", requireAuth, async (req, res) => {
  const foundItemId = Number(req.params.foundItemId);
  if (!Number.isInteger(foundItemId) || foundItemId <= 0) {
    res.status(400).json({ error: "Invalid item ID." });
    return;
  }

  const parsed = redeemHandoverSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid PIN or QR token" });
    return;
  }

  const result = await redeemHandoverPass({
    foundItemId,
    pin: parsed.data.pin,
    qrToken: parsed.data.qrToken,
    actorId: req.user!.id,
    actorRole: req.user!.role,
  });

  if (result.status !== 200) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  res.json({
    ok: true,
    pass: result.pass,
    karmaAwarded: result.karmaAwarded,
  });
});

export default router;
