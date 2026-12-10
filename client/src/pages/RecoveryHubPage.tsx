import React, { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  QrCode,
  KeyRound,
  MessageSquareLock,
  Send,
  ShieldCheck,
  MapPin,
  Sparkles,
  Lock,
  CheckCircle2,
  Award,
} from "lucide-react";
import type {
  LostReportDTO,
  MatchDTO,
  PublicFoundItemDTO,
  RecoveryPassDTO,
  ChatMessageDTO,
} from "@shared/types";
import { apiFetch } from "../utils/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { ConfidenceRing } from "../components/ConfidenceRing";
import { VerificationModal } from "../components/VerificationModal";

interface PassWithItem extends RecoveryPassDTO {
  item?: PublicFoundItemDTO;
}

interface FinderRecovery {
  id: number;
  foundItemId: number;
  recommendedLocation: string;
  status: "ACTIVE" | "REDEEMED";
  redeemedAt: string | null;
  item?: PublicFoundItemDTO;
}

interface HubResponse {
  claimantPasses: PassWithItem[];
  finderRecoveries: FinderRecovery[];
  myFoundReports: PublicFoundItemDTO[];
}

interface LostMineResponse {
  reports: LostReportDTO[];
  matches: MatchDTO[];
}

export function RecoveryHubPage() {
  const { user, setAuthModalOpen, refreshUser } = useAuth();
  const { notify } = useToast();

  const [hub, setHub] = useState<HubResponse | null>(null);
  const [lostData, setLostData] = useState<LostMineResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifyItem, setVerifyItem] = useState<PublicFoundItemDTO | null>(null);

  // Active masked chat state
  const [activeChatItemId, setActiveChatItemId] = useState<number | null>(null);
  const [chatMask, setChatMask] = useState<string>("Verified Owner");
  const [chatLocation, setChatLocation] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [msgInput, setMsgInput] = useState("");
  const [pinInputs, setPinInputs] = useState<Record<number, string>>({});

  const loadAll = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [hubRes, lostRes] = await Promise.all([
        apiFetch<HubResponse>("/api/recovery/hub"),
        apiFetch<LostMineResponse>("/api/lost/mine"),
      ]);
      setHub(hubRes);
      setLostData(lostRes);

      const firstChatId =
        hubRes.claimantPasses[0]?.foundItemId ??
        hubRes.finderRecoveries[0]?.foundItemId ??
        null;
      if (firstChatId && !activeChatItemId) {
        setActiveChatItemId(firstChatId);
      }
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user]);

  const loadChat = async (foundItemId: number) => {
    try {
      const res = await apiFetch<{
        myMask: string;
        recommendedLocation: string;
        messages: ChatMessageDTO[];
      }>(`/api/recovery/${foundItemId}/chat`);
      setChatMask(res.myMask);
      setChatLocation(res.recommendedLocation);
      setMessages(res.messages);
    } catch (err) {
      notify((err as Error).message, "error");
    }
  };

  useEffect(() => {
    if (activeChatItemId && user) {
      loadChat(activeChatItemId);
    }
  }, [activeChatItemId, user]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatItemId || !msgInput.trim()) return;
    try {
      const res = await apiFetch<{ message: ChatMessageDTO }>(
        `/api/recovery/${activeChatItemId}/chat`,
        {
          method: "POST",
          body: JSON.stringify({ content: msgInput.trim() }),
        }
      );
      setMessages((prev) => [...prev, res.message]);
      setMsgInput("");
    } catch (err) {
      notify((err as Error).message, "error");
    }
  };

  const handleFinderRedeem = async (foundItemId: number) => {
    const pin = (pinInputs[foundItemId] || "").trim();
    if (!/^\d{6}$/.test(pin)) {
      notify("Enter the owner's 6-digit Handover PIN.", "error");
      return;
    }
    try {
      const res = await apiFetch<{ ok: boolean; karmaAwarded: number }>(
        `/api/recovery/${foundItemId}/redeem`,
        {
          method: "POST",
          body: JSON.stringify({ pin }),
        }
      );
      notify(
        `Handover confirmed! Item marked RECOVERED (+${res.karmaAwarded} Karma awarded).`,
        "success"
      );
      await Promise.all([loadAll(), refreshUser()]);
      if (activeChatItemId === foundItemId) loadChat(foundItemId);
    } catch (err) {
      notify((err as Error).message, "error");
    }
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mx-auto">
          <MessageSquareLock className="w-8 h-8 text-indigo-400" />
        </div>
        <h1 className="text-2xl font-bold text-white">
          My Matches &amp; Recovery Hub
        </h1>
        <p className="text-sm text-slate-400">
          Sign in (or use 1-Click Demo Login) to view your AI Match Alerts, One-Time QR Recovery Passes, and Anonymous Masked Chats.
        </p>
        <button
          onClick={() => setAuthModalOpen(true)}
          className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors"
        >
          Sign In / Demo Access
        </button>
      </div>
    );
  }

  const chatRooms = [
    ...(hub?.claimantPasses.map((p) => ({
      foundItemId: p.foundItemId,
      label: p.item?.publicSummary || `Vault Item #${p.foundItemId}`,
      role: "Verified Owner",
    })) || []),
    ...(hub?.finderRecoveries
      .filter((f) => !hub.claimantPasses.some((p) => p.foundItemId === f.foundItemId))
      .map((f) => ({
        foundItemId: f.foundItemId,
        label: f.item?.publicSummary || `Vault Item #${f.foundItemId}`,
        role: "Finder",
      })) || []),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" /> Agent 2 &amp; Agent 4 Workspace
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            My Matches &amp; Recovery Hub
          </h1>
        </div>
        <div className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <Award className="w-4 h-4" />
          <span>Good Samaritan Karma: {user.karmaPoints} pts</span>
        </div>
      </div>

      {loading ? (
        <div className="h-56 vault-card rounded-2xl animate-pulse" />
      ) : (
        <>
          {/* Section 1: Unlocked QR Recovery Passes */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <QrCode className="w-5 h-5 text-emerald-400" />
              <span>One-Time QR Recovery Passes</span>
            </h2>

            {!hub?.claimantPasses.length ? (
              <div className="vault-card rounded-2xl p-6 text-sm text-slate-400">
                No Recovery Passes unlocked yet. Pass Agent 3&apos;s security quiz on a matched item below (or in the Blind Vault) to generate your QR + 6-digit PIN.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {hub.claimantPasses.map((pass) => (
                  <div
                    key={pass.id}
                    className="vault-card rounded-2xl p-5 border border-emerald-500/30 flex flex-col sm:flex-row gap-5 items-center"
                  >
                    <div className="bg-white p-3 rounded-xl shrink-0">
                      <QRCodeSVG value={pass.qrToken} size={116} />
                    </div>
                    <div className="flex-1 space-y-2 text-sm w-full">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">
                          {pass.item?.publicSummary || `Item #${pass.foundItemId}`}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                            pass.status === "REDEEMED"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                              : "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                          }`}
                        >
                          {pass.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-300">
                        <KeyRound className="w-4 h-4 text-cyan-400" />
                        <span>Handover PIN:</span>
                        <span className="font-mono font-bold text-base tracking-widest text-white bg-black/40 px-2.5 py-0.5 rounded-lg border border-white/10">
                          {pass.handoverPin}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{pass.recommendedLocation}</span>
                      </div>
                      <button
                        onClick={() => setActiveChatItemId(pass.foundItemId)}
                        className="mt-1 px-3 py-1.5 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-500/40 text-xs font-semibold text-indigo-200 transition-colors"
                      >
                        Open Masked Chat
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Finder Handover Confirmation */}
          {hub && hub.finderRecoveries.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-cyan-400" />
                <span>Finder Handover Confirmations (+50 Karma)</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {hub.finderRecoveries.map((rec) => (
                  <div
                    key={rec.id}
                    className="vault-card rounded-2xl p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-white">
                          {rec.item?.publicSummary || `Item #${rec.foundItemId}`}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          Desk: {rec.recommendedLocation}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                          rec.status === "REDEEMED"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {rec.status}
                      </span>
                    </div>

                    {rec.status === "ACTIVE" ? (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          maxLength={6}
                          value={pinInputs[rec.foundItemId] || ""}
                          onChange={(e) =>
                            setPinInputs((prev) => ({
                              ...prev,
                              [rec.foundItemId]: e.target.value,
                            }))
                          }
                          placeholder="Enter Owner's 6-digit PIN"
                          className="flex-1 rounded-xl bg-slate-950/75 border border-white/10 px-3 py-2 text-xs font-mono text-white"
                        />
                        <button
                          onClick={() => handleFinderRedeem(rec.foundItemId)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
                        >
                          Confirm Handover
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" /> Handover completed (+50 Karma)
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Section 2: Anonymous Masked Chat */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <MessageSquareLock className="w-5 h-5 text-indigo-400" />
              <span>Anonymous Masked Chat (Agent 4)</span>
            </h2>

            {chatRooms.length === 0 ? (
              <div className="vault-card rounded-2xl p-6 text-sm text-slate-400">
                Masked chats unlock automatically once Agent 3 verifies ownership of an item.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-4 space-y-2">
                  {chatRooms.map((room) => (
                    <button
                      key={room.foundItemId}
                      onClick={() => setActiveChatItemId(room.foundItemId)}
                      className={`w-full text-left p-4 rounded-xl border transition-colors ${
                        activeChatItemId === room.foundItemId
                          ? "bg-indigo-600/20 border-indigo-500/50 text-white"
                          : "vault-card text-slate-300 hover:border-white/20"
                      }`}
                    >
                      <div className="text-sm font-bold truncate">{room.label}</div>
                      <div className="text-[11px] text-cyan-300 font-mono mt-0.5">
                        Your Mask: {room.role}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="lg:col-span-8 vault-card rounded-2xl flex flex-col h-[380px] overflow-hidden">
                  <div className="px-5 py-3 border-b border-white/10 bg-slate-900/90 flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">
                      Masked Channel • Acting as{" "}
                      <span className="text-cyan-300">{chatMask}</span>
                    </span>
                    <span className="text-slate-400">{chatLocation}</span>
                  </div>

                  <div className="flex-1 p-4 overflow-y-auto space-y-3">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex flex-col ${
                          m.senderMask === "Security Desk"
                            ? "items-center"
                            : m.isMine
                            ? "items-end"
                            : "items-start"
                        }`}
                      >
                        <span className="text-[10px] font-mono text-slate-400 mb-1">
                          {m.senderMask}
                        </span>
                        <div
                          className={`max-w-md rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                            m.senderMask === "Security Desk"
                              ? "bg-cyan-500/10 border border-cyan-500/30 text-cyan-200 text-center"
                              : m.isMine
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-800 text-slate-100 border border-white/10"
                          }`}
                        >
                          {m.content}
                        </div>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={sendMessage}
                    className="p-3 border-t border-white/10 bg-slate-900/80 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={msgInput}
                      onChange={(e) => setMsgInput(e.target.value)}
                      placeholder="Coordinate pickup safely (your email & name stay hidden)..."
                      className="flex-1 rounded-xl bg-slate-950/80 border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              </div>
            )}
          </section>

          {/* Section 3: AI Match Alerts & My Lost Reports */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              <span>Active AI Match Alerts ({lostData?.matches.length ?? 0})</span>
            </h2>

            {!lostData?.matches.length ? (
              <div className="vault-card rounded-2xl p-6 text-sm text-slate-400">
                No AI matches found for your lost reports yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {lostData.matches.map((m) => (
                  <div
                    key={m.id}
                    className="vault-card rounded-2xl p-5 flex items-start gap-4"
                  >
                    <ConfidenceRing value={m.matchConfidence} label="Match" />
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono text-cyan-300">
                          {m.foundItem?.category} • {m.foundItem?.locationZone}
                        </span>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white/5 text-slate-300">
                          {m.status}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-white">
                        {m.foundItem?.publicSummary}
                      </div>
                      <p className="text-xs text-slate-300">{m.reasoningSummary}</p>

                      {m.foundItem && m.foundItem.status !== "RECOVERED" && (
                        <button
                          onClick={() => setVerifyItem(m.foundItem!)}
                          className="mt-1 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Verify Ownership</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <VerificationModal
        item={verifyItem}
        onClose={() => setVerifyItem(null)}
        onVerified={loadAll}
      />
    </div>
  );
}
