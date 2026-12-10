import React, { useEffect, useState } from "react";
import {
  ShieldAlert,
  Eye,
  CheckCircle2,
  XCircle,
  KeyRound,
  Bot,
  Lock,
  Sparkles,
} from "lucide-react";
import type { AdminFoundItemDTO, RecoveryPassDTO } from "@shared/types";
import type { VerificationQuestion, VerificationAnswer } from "@shared/schema";
import { apiFetch } from "../utils/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

interface ManualReviewRow {
  attempt: {
    id: number;
    foundItemId: number;
    verificationScore: number | null;
    questions: VerificationQuestion[];
    answers: VerificationAnswer[] | null;
    aiReasoning: string | null;
    createdAt: string;
  };
  item: AdminFoundItemDTO;
  claimant: {
    id: number;
    displayName: string;
    email: string;
  };
}

export function AdminDeskPage() {
  const { user, setAuthModalOpen } = useAuth();
  const { notify } = useToast();

  const [items, setItems] = useState<AdminFoundItemDTO[]>([]);
  const [reviews, setReviews] = useState<ManualReviewRow[]>([]);
  const [activePasses, setActivePasses] = useState<RecoveryPassDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [pinInput, setPinInput] = useState("");
  const [botChannel, setBotChannel] = useState<"TELEGRAM_BOT" | "WHATSAPP_BOT">("TELEGRAM_BOT");
  const [botBusy, setBotBusy] = useState(false);

  const loadAdminData = async () => {
    if (user?.role !== "admin") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [itemsRes, reviewsRes] = await Promise.all([
        apiFetch<{ items: AdminFoundItemDTO[] }>("/api/admin/items"),
        apiFetch<{ reviews: ManualReviewRow[]; activePasses: RecoveryPassDTO[] }>(
          "/api/admin/reviews"
        ),
      ]);
      setItems(itemsRes.items);
      setReviews(reviewsRes.reviews);
      setActivePasses(reviewsRes.activePasses);
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [user]);

  const handleReviewDecision = async (
    attemptId: number,
    decision: "APPROVED" | "REJECTED"
  ) => {
    try {
      await apiFetch(`/api/admin/reviews/${attemptId}`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      notify(
        decision === "APPROVED"
          ? "Claim approved! Agent 4 Recovery Pass issued."
          : "Claim rejected.",
        decision === "APPROVED" ? "success" : "info"
      );
      loadAdminData();
    } catch (err) {
      notify((err as Error).message, "error");
    }
  };

  const handleVerifyHandoverPin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ ok: boolean; karmaAwarded: number }>(
        "/api/admin/handover/verify",
        {
          method: "POST",
          body: JSON.stringify({ pin: pinInput.trim() }),
        }
      );
      notify(
        `Handover verified! Case closed as RECOVERED (+${res.karmaAwarded} Karma to Finder).`,
        "success"
      );
      setPinInput("");
      loadAdminData();
    } catch (err) {
      notify((err as Error).message, "error");
    }
  };

  const simulateBotIntake = async () => {
    setBotBusy(true);
    try {
      const res = await apiFetch<{
        channel: string;
        item: { publicSummary: string; locationZone: string };
        matchesTriggered: number;
      }>("/api/webhook/bot", {
        method: "POST",
        body: JSON.stringify({ channel: botChannel }),
      });
      notify(
        `[${res.channel}] Ingested "${res.item.publicSummary}" at ${res.item.locationZone} (${res.matchesTriggered} AI match(es) checked).`,
        "success"
      );
      loadAdminData();
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setBotBusy(false);
    }
  };

  if (!user || user.role !== "admin") {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8 text-rose-400" />
        </div>
        <h1 className="text-2xl font-bold text-white">Security Desk Restricted</h1>
        <p className="text-sm text-slate-400">
          Only authorized Security Desk administrators can view unblurred vault photos, inspect{" "}
          <code className="font-mono text-cyan-300">hidden_details</code>, or approve manual reviews.
        </p>
        <button
          onClick={() => setAuthModalOpen(true)}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold"
        >
          Sign In as Demo Security Admin
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-cyan-400">
            <ShieldAlert className="w-3.5 h-3.5" /> Authorized Security Operations
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            Security Desk &amp; Vault Inspector
          </h1>
        </div>

        {/* Simulate Telegram / WhatsApp Bot Intake */}
        <div className="vault-card rounded-2xl p-3 flex flex-wrap items-center gap-2.5 border border-cyan-500/30">
          <select
            value={botChannel}
            onChange={(e) =>
              setBotChannel(e.target.value as "TELEGRAM_BOT" | "WHATSAPP_BOT")
            }
            className="rounded-xl bg-slate-950 border border-white/10 px-3 py-2 text-xs text-white"
          >
            <option value="TELEGRAM_BOT">Telegram Bot</option>
            <option value="WHATSAPP_BOT">WhatsApp Bot</option>
          </select>
          <button
            onClick={simulateBotIntake}
            disabled={botBusy}
            className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <Bot className="w-4 h-4" />
            <span>
              {botBusy ? "Ingesting via Webhook..." : "Simulate Telegram/WhatsApp Bot Intake"}
            </span>
          </button>
        </div>
      </div>

      {/* Handover PIN Verifier */}
      <section className="vault-card rounded-2xl p-5 border border-emerald-500/30 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 space-y-1">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-emerald-400" />
            <span>Verify 6-Digit Handover PIN to Close Case</span>
          </h2>
          <p className="text-xs text-slate-400">
            Active Recovery Passes waiting at Security Desk:{" "}
            <strong className="text-white">{activePasses.length}</strong>
            {activePasses.length > 0 && (
              <span className="ml-2 font-mono text-cyan-300">
                (Active PINs: {activePasses.map((p) => p.handoverPin).join(", ")})
              </span>
            )}
          </p>
        </div>
        <form
          onSubmit={handleVerifyHandoverPin}
          className="lg:col-span-5 flex items-center gap-2"
        >
          <input
            type="text"
            maxLength={6}
            required
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="6-digit PIN (e.g. 482910)"
            className="flex-1 rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm font-mono text-white"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
          >
            Verify &amp; Close
          </button>
        </form>
      </section>

      {/* Manual Review Queue */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span>Manual Review Queue ({reviews.length})</span>
        </h2>

        {reviews.length === 0 ? (
          <div className="vault-card rounded-2xl p-6 text-sm text-slate-400">
            No borderline claims (50–74%) awaiting manual review.
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((row) => (
              <div
                key={row.attempt.id}
                className="vault-card rounded-2xl p-5 border border-amber-500/30 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-white">
                      {row.item.publicSummary} • Claimant: {row.claimant.displayName} ({row.claimant.email})
                    </div>
                    <div className="text-xs text-amber-300 mt-0.5">
                      AI Gatekeeper Score: {row.attempt.verificationScore}% •{" "}
                      {row.attempt.aiReasoning}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleReviewDecision(row.attempt.id, "APPROVED")}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      onClick={() => handleReviewDecision(row.attempt.id, "REJECTED")}
                      className="px-3.5 py-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3.5 space-y-2">
                    <div className="font-bold text-cyan-300 uppercase">
                      Claimant Q&amp;A
                    </div>
                    {row.attempt.questions.map((q) => {
                      const ans =
                        row.attempt.answers?.find((a) => a.id === q.id)?.answer || "-";
                      return (
                        <div key={q.id}>
                          <div className="text-slate-400">{q.question}</div>
                          <div className="text-white font-medium">→ {ans}</div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3.5 space-y-1.5">
                    <div className="font-bold text-emerald-300 uppercase">
                      Confidential Vault Ground Truth
                    </div>
                    <pre className="text-[11px] font-mono text-slate-300 whitespace-pre-wrap">
                      {JSON.stringify(row.item.hiddenDetails, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Full Vault Inspector (Unblurred + Hidden Details) */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Eye className="w-5 h-5 text-cyan-400" />
          <span>Full Vault Inspector (Unblurred &amp; Private Ground Truth)</span>
        </h2>

        {loading ? (
          <div className="h-48 vault-card rounded-2xl animate-pulse" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {items.map((item) => (
              <div
                key={item.id}
                className="vault-card rounded-2xl overflow-hidden border border-white/10 flex flex-col sm:flex-row"
              >
                <div className="sm:w-44 h-44 sm:h-auto bg-slate-950 flex items-center justify-center shrink-0 border-b sm:border-b-0 sm:border-r border-white/10">
                  {item.rawImageUrl ? (
                    <img
                      src={item.rawImageUrl}
                      alt={item.publicSummary}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[11px] font-mono text-slate-500 px-3 text-center">
                      No Raw Image Uploaded
                    </span>
                  )}
                </div>
                <div className="p-4 flex-1 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white text-sm">
                      #{item.id} • {item.publicSummary}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-200 font-mono text-[10px]">
                      {item.status}
                    </span>
                  </div>
                  <div className="text-slate-400">
                    {item.category} • {item.locationZone} • {item.sensitivityLevel} •{" "}
                    {item.sourceChannel}
                  </div>
                  <div className="rounded-lg bg-slate-950/80 border border-white/10 p-2.5 font-mono text-[11px] text-cyan-200 space-y-1">
                    {item.hiddenDetails.brand && (
                      <div>Brand: {item.hiddenDetails.brand}</div>
                    )}
                    {item.hiddenDetails.color && (
                      <div>Color: {item.hiddenDetails.color}</div>
                    )}
                    {item.hiddenDetails.serialOrOcr && (
                      <div>OCR/ID: {item.hiddenDetails.serialOrOcr}</div>
                    )}
                    {item.hiddenDetails.distinguishingMarks &&
                      item.hiddenDetails.distinguishingMarks.length > 0 && (
                        <div>
                          Marks: {item.hiddenDetails.distinguishingMarks.join(", ")}
                        </div>
                      )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
