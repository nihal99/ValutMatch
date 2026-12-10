import { Router } from "express";
import rateLimit from "express-rate-limit";
import { db } from "../db.js";
import {
  foundItems,
  verificationAttempts,
  recoveryPasses,
} from "../../shared/schema.js";
import { and, desc, eq } from "drizzle-orm";
import { submitVerificationAnswersSchema } from "../../shared/types.js";
import { requireAuth } from "../middleware/auth.js";
import {
  generateSecurityQuestions,
  evaluateVerificationAnswers,
} from "../services/aiEngine.js";
import { triggerAgent4Coordination } from "../services/matching.js";

const router = Router();

const MAX_ATTEMPTS_PER_ITEM = 3;

const verifyRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many verification requests. Please wait before trying again." },
});

router.get("/:foundItemId/status", requireAuth, async (req, res) => {
  const foundItemId = Number(req.params.foundItemId);
  if (!Number.isInteger(foundItemId) || foundItemId <= 0) {
    res.status(400).json({ error: "Invalid item ID." });
    return;
  }

  const attempts = await db
    .select()
    .from(verificationAttempts)
    .where(
      and(
        eq(verificationAttempts.foundItemId, foundItemId),
        eq(verificationAttempts.claimantId, req.user!.id)
      )
    )
    .orderBy(desc(verificationAttempts.attemptNumber));

  const [pass] = await db
    .select()
    .from(recoveryPasses)
    .where(
      and(
        eq(recoveryPasses.foundItemId, foundItemId),
        eq(recoveryPasses.claimantId, req.user!.id)
      )
    )
    .limit(1);

  const completedCount = attempts.filter((a) => a.decision !== "PENDING").length;

  res.json({
    attemptsUsed: completedCount,
    remainingAttempts: Math.max(0, MAX_ATTEMPTS_PER_ITEM - completedCount),
    latestAttempt: attempts[0] ?? null,
    recoveryPass: pass ?? null,
  });
});

router.post("/:foundItemId/start", requireAuth, verifyRateLimiter, async (req, res) => {
  const foundItemId = Number(req.params.foundItemId);
  if (!Number.isInteger(foundItemId) || foundItemId <= 0) {
    res.status(400).json({ error: "Invalid item ID." });
    return;
  }

  const [foundItem] = await db
    .select()
    .from(foundItems)
    .where(eq(foundItems.id, foundItemId))
    .limit(1);

  if (!foundItem) {
    res.status(404).json({ error: "Vault item not found." });
    return;
  }

  if (foundItem.status === "RECOVERED") {
    res.status(409).json({ error: "This item has already been recovered." });
    return;
  }

  const existingAttempts = await db
    .select()
    .from(verificationAttempts)
    .where(
      and(
        eq(verificationAttempts.foundItemId, foundItemId),
        eq(verificationAttempts.claimantId, req.user!.id)
      )
    )
    .orderBy(desc(verificationAttempts.attemptNumber));

  const approvedAttempt = existingAttempts.find((a) => a.decision === "APPROVED");
  if (approvedAttempt) {
    const pass = await triggerAgent4Coordination({
      foundItemId,
      claimantId: req.user!.id,
      verificationAttemptId: approvedAttempt.id,
    });
    res.json({
      alreadyApproved: true,
      attempt: approvedAttempt,
      recoveryPass: pass,
      remainingAttempts: Math.max(0, MAX_ATTEMPTS_PER_ITEM - existingAttempts.length),
    });
    return;
  }

  // Reuse an unanswered PENDING attempt so refreshing doesn't burn an attempt
  const pendingAttempt = existingAttempts.find((a) => a.decision === "PENDING");
  if (pendingAttempt) {
    const completedCount = existingAttempts.filter((a) => a.decision !== "PENDING").length;
    res.json({
      alreadyApproved: false,
      attemptId: pendingAttempt.id,
      attemptNumber: pendingAttempt.attemptNumber,
      remainingAttempts: Math.max(0, MAX_ATTEMPTS_PER_ITEM - completedCount),
      questions: pendingAttempt.questions,
    });
    return;
  }

  const completedCount = existingAttempts.filter((a) => a.decision !== "PENDING").length;
  if (completedCount >= MAX_ATTEMPTS_PER_ITEM) {
    res.status(429).json({
      error:
        "Maximum 3 verification attempts reached for this item. Please contact the Security Desk if you believe this is an error.",
      remainingAttempts: 0,
    });
    return;
  }

  // Agent 3 generates 3 targeted security questions from private hiddenDetails
  const { questions } = await generateSecurityQuestions({
    category: foundItem.category,
    publicSummary: foundItem.publicSummary,
    hiddenDetails: foundItem.hiddenDetails,
  });

  const attemptNumber = existingAttempts.length + 1;

  const [createdAttempt] = await db
    .insert(verificationAttempts)
    .values({
      foundItemId,
      claimantId: req.user!.id,
      attemptNumber,
      questions,
      decision: "PENDING",
    })
    .returning();

  res.status(201).json({
    alreadyApproved: false,
    attemptId: createdAttempt.id,
    attemptNumber: createdAttempt.attemptNumber,
    remainingAttempts: MAX_ATTEMPTS_PER_ITEM - attemptNumber + 1,
    questions: createdAttempt.questions,
  });
});

router.post("/:foundItemId/submit", requireAuth, verifyRateLimiter, async (req, res) => {
  const foundItemId = Number(req.params.foundItemId);
  if (!Number.isInteger(foundItemId) || foundItemId <= 0) {
    res.status(400).json({ error: "Invalid item ID." });
    return;
  }

  const parsed = submitVerificationAnswersSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid answers" });
    return;
  }

  const [attempt] = await db
    .select()
    .from(verificationAttempts)
    .where(
      and(
        eq(verificationAttempts.id, parsed.data.attemptId),
        eq(verificationAttempts.foundItemId, foundItemId),
        eq(verificationAttempts.claimantId, req.user!.id)
      )
    )
    .limit(1);

  if (!attempt) {
    res.status(404).json({ error: "Verification session not found." });
    return;
  }

  if (attempt.decision !== "PENDING") {
    res.status(409).json({ error: "This verification attempt has already been graded." });
    return;
  }

  const [foundItem] = await db
    .select()
    .from(foundItems)
    .where(eq(foundItems.id, foundItemId))
    .limit(1);

  if (!foundItem) {
    res.status(404).json({ error: "Vault item not found." });
    return;
  }

  // Agent 3 semantically evaluates answers against secret ground truth
  const grade = await evaluateVerificationAnswers({
    foundItem: {
      category: foundItem.category,
      publicSummary: foundItem.publicSummary,
      hiddenDetails: foundItem.hiddenDetails,
    },
    questions: attempt.questions,
    answers: parsed.data.answers,
  });

  const [updatedAttempt] = await db
    .update(verificationAttempts)
    .set({
      answers: parsed.data.answers,
      verificationScore: grade.verificationScore,
      decision: grade.decision,
      aiReasoning: grade.aiReasoning,
    })
    .where(eq(verificationAttempts.id, attempt.id))
    .returning();

  let recoveryPass = null;
  if (grade.decision === "APPROVED") {
    recoveryPass = await triggerAgent4Coordination({
      foundItemId,
      claimantId: req.user!.id,
      verificationAttemptId: updatedAttempt.id,
    });
  }

  const allAttempts = await db
    .select({ id: verificationAttempts.id })
    .from(verificationAttempts)
    .where(
      and(
        eq(verificationAttempts.foundItemId, foundItemId),
        eq(verificationAttempts.claimantId, req.user!.id)
      )
    );

  res.json({
    attempt: updatedAttempt,
    decision: grade.decision,
    verificationScore: grade.verificationScore,
    aiReasoning: grade.aiReasoning,
    remainingAttempts: Math.max(0, MAX_ATTEMPTS_PER_ITEM - allAttempts.length),
    recoveryPass,
  });
});

export default router;
