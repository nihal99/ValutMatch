import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bot,
  CheckCircle2,
  KeyRound,
  Lock,
  MapPin,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
  ArrowRight,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useNavigate } from "react-router-dom";
import type { PublicFoundItemDTO, RecoveryPassDTO } from "@shared/types";
import type { VerificationQuestion } from "@shared/schema";
import { apiFetch } from "../utils/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { ConfidenceRing } from "./ConfidenceRing";

interface VerificationModalProps {
  item: PublicFoundItemDTO | null;
  onClose: () => void;
  onVerified?: () => void;
}

interface StartResponse {
  alreadyApproved?: boolean;
  attemptId?: number;
  attemptNumber?: number;
  remainingAttempts: number;
  questions?: VerificationQuestion[];
  recoveryPass?: RecoveryPassDTO;
}

interface SubmitResponse {
  decision: "APPROVED" | "MANUAL_REVIEW" | "REJECTED";
  verificationScore: number;
  aiReasoning: string;
  remainingAttempts: number;
  recoveryPass: RecoveryPassDTO | null;
}

export function VerificationModal({
  item,
  onClose,
  onVerified,
}: VerificationModalProps) {
  const { user, setAuthModalOpen } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [attemptId, setAttemptId] = useState<number | null>(null);
  const [attemptNumber, setAttemptNumber] = useState(1);
  const [remainingAttempts, setRemainingAttempts] = useState(3);
  const [questions, setQuestions] = useState<VerificationQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [recoveryPass, setRecoveryPass] = useState<RecoveryPassDTO | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const startSession = async (targetItem: PublicFoundItemDTO) => {
    setLoading(true);
    setErrorMsg(null);
    setResult(null);
    setAnswers({});
    try {
      const res = await apiFetch<StartResponse>(
        `/api/verify/${targetItem.id}/start`,
        { method: "POST" }
      );
      setRemainingAttempts(res.remainingAttempts);
      if (res.alreadyApproved && res.recoveryPass) {
        setRecoveryPass(res.recoveryPass);
        setResult({
          decision: "APPROVED",
          verificationScore: 95,
          aiReasoning: "Ownership already verified by Agent 3 Gatekeeper.",
          remainingAttempts: res.remainingAttempts,
          recoveryPass: res.recoveryPass,
        });
      } else if (res.questions && res.attemptId) {
        setAttemptId(res.attemptId);
        setAttemptNumber(res.attemptNumber ?? 1);
        setQuestions(res.questions);
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (item && user) {
      startSession(item);
    } else {
      setQuestions([]);
      setResult(null);
      setRecoveryPass(null);
      setErrorMsg(null);
    }
  }, [item, user]);

  if (!item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attemptId) return;

    setSubmitting(true);
    try {
      const payload = {
        attemptId,
        answers: questions.map((q) => ({
          id: q.id,
          answer: (answers[q.id] || "").trim(),
        })),
      };

      const res = await apiFetch<SubmitResponse>(
        `/api/verify/${item.id}/submit`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );

      setResult(res);
      setRemainingAttempts(res.remainingAttempts);
      if (res.recoveryPass) {
        setRecoveryPass(res.recoveryPass);
        notify("Ownership verified! One-Time Recovery Pass unlocked.", "success");
        onVerified?.();
      } else if (res.decision === "MANUAL_REVIEW") {
        notify("Claim routed to Security Desk for manual review.", "info");
      } else {
        notify("Verification score below threshold.", "error");
      }
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 14 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 14 }}
          className="vault-card w-full max-w-2xl rounded-2xl border border-indigo-500/30 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-white/10 bg-slate-900/90 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
                <Bot className="w-5 h-5 text-cyan-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  Agent 3: AI Ownership Gatekeeper
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono">
                    BLIND-VERIFY
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  {item.publicSummary} • {item.locationZone}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white transition-colors"
              aria-label="Close gatekeeper"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto space-y-5 flex-1">
            {!user ? (
              <div className="text-center py-8 space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mx-auto">
                  <Lock className="w-7 h-7 text-indigo-400" />
                </div>
                <div>
                  <h4 className="text-lg font-semibold text-white">
                    Sign In Required for Ownership Challenge
                  </h4>
                  <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">
                    To protect against guessing attacks (max 3 attempts per user), please sign in or use 1-click Demo Login before answering Agent 3&apos;s security questions.
                  </p>
                </div>
                <button
                  onClick={() => {
                    onClose();
                    setAuthModalOpen(true);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors"
                >
                  Open Sign In / Demo Access
                </button>
              </div>
            ) : loading ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-10 h-10 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-sm text-cyan-300 font-medium">
                  Agent 3 is inspecting encrypted vault attributes and crafting 3 security questions...
                </p>
              </div>
            ) : errorMsg ? (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-5 text-center space-y-3">
                <ShieldAlert className="w-8 h-8 text-rose-400 mx-auto" />
                <p className="text-sm text-rose-200">{errorMsg}</p>
              </div>
            ) : result ? (
              <div className="space-y-5">
                <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-5 flex flex-col sm:flex-row items-center gap-5">
                  <ConfidenceRing value={result.verificationScore} size={86} strokeWidth={7} />
                  <div className="flex-1 text-center sm:text-left">
                    <div className="flex items-center justify-center sm:justify-start gap-2 mb-1">
                      {result.decision === "APPROVED" && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                          <CheckCircle2 className="w-4 h-4" /> APPROVED (≥ 75%)
                        </span>
                      )}
                      {result.decision === "MANUAL_REVIEW" && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
                          <ShieldAlert className="w-4 h-4" /> MANUAL REVIEW (50–74%)
                        </span>
                      )}
                      {result.decision === "REJECTED" && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold">
                          <ShieldAlert className="w-4 h-4" /> REJECTED (&lt; 50%)
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-200 leading-relaxed">
                      {result.aiReasoning}
                    </p>
                  </div>
                </div>

                {recoveryPass && result.decision === "APPROVED" && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl bg-gradient-to-br from-emerald-950/60 to-slate-900 border border-emerald-500/35 p-5 space-y-4"
                  >
                    <div className="flex items-center gap-2 text-emerald-300 text-sm font-bold">
                      <ShieldCheck className="w-5 h-5" />
                      <span>Agent 4: One-Time Recovery Pass &amp; Masked Chat Unlocked</span>
                    </div>

                    <div className="grid sm:grid-cols-[auto_1fr] gap-5 items-center">
                      <div className="bg-white p-3 rounded-xl mx-auto sm:mx-0">
                        <QRCodeSVG value={recoveryPass.qrToken} size={120} />
                      </div>
                      <div className="space-y-2.5 text-sm">
                        <div className="flex items-center gap-2 text-slate-300">
                          <KeyRound className="w-4 h-4 text-cyan-400" />
                          <span>6-Digit Handover PIN:</span>
                          <span className="font-mono text-lg font-bold tracking-widest text-white bg-black/40 px-3 py-1 rounded-lg border border-white/10">
                            {recoveryPass.handoverPin}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-300">
                          <MapPin className="w-4 h-4 text-emerald-400" />
                          <span>Safe Handoff Location:</span>
                          <span className="font-semibold text-white">
                            {recoveryPass.recommendedLocation}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          Token: <span className="font-mono text-slate-300">{recoveryPass.qrToken}</span>
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        onClose();
                        navigate("/recovery");
                      }}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                    >
                      <span>Open Recovery Hub &amp; Anonymous Masked Chat</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </motion.div>
                )}

                {result.decision !== "APPROVED" && remainingAttempts > 0 && (
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-xs text-slate-400">
                      Remaining verification attempts for this item:{" "}
                      <strong className="text-white">{remainingAttempts} / 3</strong>
                    </span>
                    <button
                      onClick={() => startSession(item)}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
                    >
                      Try Again ({remainingAttempts} left)
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-400 bg-slate-900/70 px-3.5 py-2 rounded-xl border border-white/10">
                  <span>
                    Attempt <strong className="text-white">{attemptNumber} of 3</strong>
                  </span>
                  <span className="text-cyan-300">
                    Threshold: ≥ 75% Auto-Approve • 50–74% Security Review
                  </span>
                </div>

                {/* Chat-style Agent 3 Q&A */}
                <div className="space-y-4">
                  {questions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="rounded-xl bg-slate-900/80 border border-white/10 p-4 space-y-2.5"
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                          Q{idx + 1}
                        </span>
                        <p className="text-sm font-medium text-slate-100 leading-snug">
                          {q.question}
                        </p>
                      </div>
                      <input
                        type="text"
                        required
                        value={answers[q.id] || ""}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Type what only the true owner would know..."
                        className="w-full rounded-xl bg-slate-950/80 border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 transition-all"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {submitting
                      ? "Agent 3 Evaluating Answers..."
                      : "Submit Answers to AI Gatekeeper"}
                  </span>
                </button>
              </form>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
