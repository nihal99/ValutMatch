import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  Search,
  PlusCircle,
  EyeOff,
  Cpu,
  KeyRound,
  QrCode,
  Sparkles,
  Lock,
  ArrowRight,
  Radar,
} from "lucide-react";
import { apiFetch } from "../utils/api";

interface StatsResponse {
  itemsProtected: number;
  matchesMade: number;
  successfulRecoveries: number;
}

const AGENTS = [
  {
    id: 1,
    code: "AGENT 1",
    title: "Intake & Vision Agent",
    subtitle: "Zero-Friction Privacy Extraction",
    icon: EyeOff,
    color: "text-cyan-400",
    bg: "bg-cyan-500/15 border-cyan-500/30",
    description:
      "When a finder uploads a photo, Gemini Vision extracts a safe generic public summary while sealing brand, OCR serials, stickers, and lockscreen clues inside encrypted hidden_details.",
    highlights: [
      "Raw photos NEVER appear in public API responses",
      "Auto-classifies HIGH vs STANDARD privacy sensitivity",
      "Parses natural-language lost prompts into structured clues",
    ],
  },
  {
    id: 2,
    code: "AGENT 2",
    title: "Spatio-Temporal Matcher",
    subtitle: "3-Dimensional Blind Matching",
    icon: Radar,
    color: "text-indigo-400",
    bg: "bg-indigo-500/15 border-indigo-500/30",
    description:
      "Automatically triggered on every new report. Evaluates semantic alignment against private vault attributes, temporal timeline validity, and Haversine spatial proximity.",
    highlights: [
      "Penalizes impossible timelines (found before lost)",
      "Computes 0–100% match confidence & reasoning",
      "Triggers instant match alerts at ≥ 65% confidence",
    ],
  },
  {
    id: 3,
    code: "AGENT 3",
    title: "Ownership Gatekeeper",
    subtitle: "Dynamic Zero-Knowledge Quiz",
    icon: KeyRound,
    color: "text-amber-400",
    bg: "bg-amber-500/15 border-amber-500/30",
    description:
      "Generates 3 targeted security questions from confidential vault facts and semantically grades claimant answers—fair to minor typos, ruthless against guessing.",
    highlights: [
      "≥ 75% Approved • 50–74% Manual Review • < 50% Rejected",
      "Hard rate-limit: max 3 verification attempts per item",
      "Ground truth never leaked even on rejection",
    ],
  },
  {
    id: 4,
    code: "AGENT 4",
    title: "Coordination & Recovery",
    subtitle: "Masked Chat & One-Time QR",
    icon: QrCode,
    color: "text-emerald-400",
    bg: "bg-emerald-500/15 border-emerald-500/30",
    description:
      "Upon approval, unlocks an anonymous masked chat between Verified Owner and Finder, recommends a staffed handoff desk, and issues a single-use QR + 6-digit PIN.",
    highlights: [
      "Emails & identities stay masked end-to-end",
      "Zone-aware safe handoff desk recommendations",
      "Awards +50 Good Samaritan Karma on handover",
    ],
  },
];

export function LandingPage() {
  const [stats, setStats] = useState<StatsResponse>({
    itemsProtected: 6,
    matchesMade: 3,
    successfulRecoveries: 0,
  });
  const [activeAgent, setActiveAgent] = useState(0);

  useEffect(() => {
    apiFetch<StatsResponse>("/api/items/stats")
      .then(setStats)
      .catch(() => {});
  }, []);

  const currentAgent = AGENTS[activeAgent];
  const AgentIcon = currentAgent.icon;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-16">
      {/* Hero */}
      <section className="relative text-center max-w-4xl mx-auto space-y-7">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-semibold"
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>4-Agent Privacy-First Lost &amp; Found Architecture</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-[1.08]"
        >
          Recover What Matters.{" "}
          <span className="bg-gradient-to-r from-indigo-400 via-cyan-300 to-emerald-400 bg-clip-text text-transparent">
            Expose Nothing Publicly.
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed"
        >
          VaultMatch AI seals found-item photos and sensitive serials inside an encrypted{" "}
          <strong className="text-white">Blind Vault</strong>. Our 4-agent Gemini pipeline matches lost reports, quizzes claimants as an{" "}
          <strong className="text-cyan-300">AI Gatekeeper</strong>, and unlocks one-time QR handovers.
        </motion.p>

        {/* Primary Action CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2"
        >
          <Link
            to="/report-lost"
            className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-xl shadow-indigo-600/25 transition-all"
          >
            <Search className="w-4 h-4" />
            <span>I Lost Something</span>
          </Link>
          <Link
            to="/report-found"
            className="w-full sm:w-auto px-7 py-3.5 rounded-2xl vault-card hover:border-cyan-400/50 text-white font-bold text-sm flex items-center justify-center gap-2.5 transition-all"
          >
            <PlusCircle className="w-4 h-4 text-cyan-400" />
            <span>I Found Something</span>
          </Link>
          <Link
            to="/vault"
            className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 transition-all"
          >
            <Lock className="w-4 h-4 text-indigo-400" />
            <span>Browse Blind Vault</span>
          </Link>
        </motion.div>

        {/* Live Counters */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6"
        >
          <div className="vault-card rounded-2xl p-5 text-left">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Items Protected in Vault
              </span>
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-3xl font-extrabold font-mono text-white mt-2">
              {stats.itemsProtected}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Raw photos &amp; serials strictly hidden
            </p>
          </div>

          <div className="vault-card rounded-2xl p-5 text-left">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                AI Matches Made
              </span>
              <Cpu className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-3xl font-extrabold font-mono text-white mt-2">
              {stats.matchesMade}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Semantic + spatio-temporal scoring
            </p>
          </div>

          <div className="vault-card rounded-2xl p-5 text-left">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Successful Recoveries
              </span>
              <QrCode className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-3xl font-extrabold font-mono text-white mt-2">
              {stats.successfulRecoveries}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Verified via One-Time QR &amp; PIN
            </p>
          </div>
        </motion.div>
      </section>

      {/* 4-Step Interactive Multi-Agent Pipeline */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-cyan-400">
              Multi-Agent Architecture
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
              Interactive 4-Agent Verification Pipeline
            </h2>
          </div>
          <Link
            to="/vault"
            className="text-xs font-semibold text-indigo-300 hover:text-cyan-300 inline-flex items-center gap-1"
          >
            Test Agent 3 Gatekeeper Live <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Step selector */}
          <div className="lg:col-span-5 space-y-2.5">
            {AGENTS.map((agent, idx) => {
              const Icon = agent.icon;
              const isSelected = idx === activeAgent;
              return (
                <button
                  key={agent.id}
                  onClick={() => setActiveAgent(idx)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center gap-3.5 ${
                    isSelected
                      ? "bg-slate-900/95 border-indigo-500/60 shadow-lg shadow-indigo-500/10"
                      : "vault-card hover:border-white/20 opacity-80 hover:opacity-100"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${agent.bg}`}
                  >
                    <Icon className={`w-5 h-5 ${agent.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                      {agent.code}
                    </div>
                    <div className="text-sm font-bold text-white truncate">
                      {agent.title}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {agent.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Agent Detail Panel */}
          <motion.div
            key={currentAgent.id}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-7 vault-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-6"
          >
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${currentAgent.bg}`}
                >
                  <AgentIcon className={`w-6 h-6 ${currentAgent.color}`} />
                </div>
                <div>
                  <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">
                    {currentAgent.code} • ACTIVE MODULE
                  </span>
                  <h3 className="text-2xl font-bold text-white">{currentAgent.title}</h3>
                </div>
              </div>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                {currentAgent.description}
              </p>

              <div className="space-y-2.5 pt-2">
                {currentAgent.highlights.map((h) => (
                  <div
                    key={h}
                    className="flex items-center gap-2.5 text-sm text-slate-200 bg-slate-950/60 border border-white/5 rounded-xl px-4 py-2.5"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{h}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-400">
                Powered by Gemini 2.5 Flash + Deterministic Fallback
              </span>
              <Link
                to={
                  activeAgent === 0
                    ? "/report-found"
                    : activeAgent === 1
                    ? "/report-lost"
                    : activeAgent === 2
                    ? "/vault"
                    : "/recovery"
                }
                className="px-4 py-2 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-500/40 text-xs font-semibold text-indigo-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Launch Step {currentAgent.id}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
