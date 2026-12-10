import { Router } from "express";
import fs from "fs";
import path from "path";
import { db } from "../db.js";
import {
  foundItems,
  verificationAttempts,
  users,
  recoveryPasses,
} from "../../shared/schema.js";
import { desc, eq } from "drizzle-orm";
import { requireAdmin } from "../middleware/auth.js";
import { UPLOADS_DIR } from "../middleware/upload.js";
import { toAdminFoundItemDTO } from "../utils/dto.js";
import { adminReviewSchema, redeemHandoverSchema } from "../../shared/types.js";
import { triggerAgent4Coordination } from "../services/matching.js";
import { redeemHandoverPass } from "./recovery.js";

const router = Router();

router.get("/items", requireAdmin, async (_req, res) => {
  const rows = await db
    .select()
    .from(foundItems)
    .orderBy(desc(foundItems.createdAt));

  res.json({
    items: rows.map((row) =>
      toAdminFoundItemDTO({
        ...row,
        rawImageUrl: row.rawImageUrl ? `/api/admin/raw-image/${row.id}` : null,
      })
    ),
  });
});

router.get("/raw-image/:foundItemId", requireAdmin, async (req, res) => {
  const foundItemId = Number(req.params.foundItemId);
  if (!Number.isInteger(foundItemId) || foundItemId <= 0) {
    res.status(400).json({ error: "Invalid item ID." });
    return;
  }

  const [item] = await db
    .select({ rawImageUrl: foundItems.rawImageUrl })
    .from(foundItems)
    .where(eq(foundItems.id, foundItemId))
    .limit(1);

  if (!item?.rawImageUrl) {
    res.status(404).json({ error: "No image on file." });
    return;
  }

  const fullPath = path.join(UPLOADS_DIR, path.basename(item.rawImageUrl));
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: "Image asset missing from disk." });
    return;
  }

  res.sendFile(fullPath);
});

router.get("/reviews", requireAdmin, async (_req, res) => {
  const rows = await db
    .select({
      attempt: verificationAttempts,
      item: foundItems,
      claimant: {
        id: users.id,
        displayName: users.displayName,
        email: users.email,
      },
    })
    .from(verificationAttempts)
    .innerJoin(foundItems, eq(verificationAttempts.foundItemId, foundItems.id))
    .innerJoin(users, eq(verificationAttempts.claimantId, users.id))
    .where(eq(verificationAttempts.decision, "MANUAL_REVIEW"))
    .orderBy(desc(verificationAttempts.createdAt));

  const activePasses = await db
    .select()
    .from(recoveryPasses)
    .where(eq(recoveryPasses.status, "ACTIVE"))
    .orderBy(desc(recoveryPasses.createdAt));

  res.json({
    reviews: rows.map((r) => ({
      attempt: {
        ...r.attempt,
        createdAt: r.attempt.createdAt.toISOString(),
      },
      item: toAdminFoundItemDTO({
        ...r.item,
        rawImageUrl: r.item.rawImageUrl ? `/api/admin/raw-image/${r.item.id}` : null,
      }),
      claimant: r.claimant,
    })),
    activePasses: activePasses.map((p) => ({
      ...p,
      redeemedAt: p.redeemedAt ? p.redeemedAt.toISOString() : null,
      createdAt: p.createdAt.toISOString(),
    })),
  });
});

router.post("/reviews/:attemptId", requireAdmin, async (req, res) => {
  const attemptId = Number(req.params.attemptId);
  if (!Number.isInteger(attemptId) || attemptId <= 0) {
    res.status(400).json({ error: "Invalid attempt ID." });
    return;
  }

  const parsed = adminReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid decision" });
    return;
  }

  const [attempt] = await db
    .select()
    .from(verificationAttempts)
    .where(eq(verificationAttempts.id, attemptId))
    .limit(1);

  if (!attempt) {
    res.status(404).json({ error: "Verification attempt not found." });
    return;
  }

  const [updated] = await db
    .update(verificationAttempts)
    .set({
      decision: parsed.data.decision,
      aiReasoning:
        parsed.data.note?.trim() ||
        `Security Desk manual review decision: ${parsed.data.decision}`,
    })
    .where(eq(verificationAttempts.id, attemptId))
    .returning();

  let pass = null;
  if (parsed.data.decision === "APPROVED") {
    pass = await triggerAgent4Coordination({
      foundItemId: attempt.foundItemId,
      claimantId: attempt.claimantId,
      verificationAttemptId: attempt.id,
    });
  }

  res.json({ attempt: updated, recoveryPass: pass });
});

router.post("/handover/verify", requireAdmin, async (req, res) => {
  const parsed = redeemHandoverSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid PIN or QR token" });
    return;
  }

  const result = await redeemHandoverPass({
    pin: parsed.data.pin,
    qrToken: parsed.data.qrToken,
    actorId: req.user!.id,
    actorRole: "admin",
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
