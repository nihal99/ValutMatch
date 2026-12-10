import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Lock, Mail, User, ShieldCheck, X, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, login, register } = useAuth();
  const { notify } = useToast();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "login") {
        const u = await login(email, password);
        notify(`Welcome back, ${u.displayName}`, "success");
      } else {
        const u = await register(email, password, displayName);
        notify(`Vault account created for ${u.displayName}`, "success");
      }
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const quickLogin = async (demoEmail: string, demoPassword: string, label: string) => {
    setBusy(true);
    try {
      await login(demoEmail, demoPassword);
      notify(`Signed in as ${label}`, "success");
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {authModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            className="vault-card w-full max-w-md rounded-2xl p-6 shadow-2xl relative border border-white/10"
          >
            <button
              onClick={() => setAuthModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-indigo-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">
                  {mode === "login" ? "VaultMatch Identity Access" : "Create Vault Account"}
                </h2>
                <p className="text-xs text-slate-400">
                  Your real identity stays masked from other users during recovery.
                </p>
              </div>
            </div>

            {/* 1-Click Demo Logins */}
            <div className="mb-5 rounded-xl bg-slate-900/90 border border-cyan-500/20 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300 mb-2.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>1-Click Instant Demo Login</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => quickLogin("student@demo.com", "Demo@123", "Alex Mercer (Student)")}
                  className="px-3 py-2 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-500/40 text-xs font-medium text-indigo-200 transition-colors text-left"
                >
                  <div className="font-semibold text-white">Demo Student</div>
                  <div className="text-[11px] text-indigo-300 truncate">student@demo.com</div>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => quickLogin("admin@demo.com", "Admin@123", "Security Desk Admin")}
                  className="px-3 py-2 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/35 border border-cyan-500/40 text-xs font-medium text-cyan-200 transition-colors text-left"
                >
                  <div className="font-semibold text-white">Security Admin</div>
                  <div className="text-[11px] text-cyan-300 truncate">admin@demo.com</div>
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === "register" && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Display Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Jordan Taylor"
                      className="w-full rounded-xl bg-slate-950/70 border border-white/10 pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@campus.edu"
                    className="w-full rounded-xl bg-slate-950/70 border border-white/10 pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl bg-slate-950/70 border border-white/10 pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-sm transition-colors shadow-lg shadow-indigo-600/25"
              >
                {busy
                  ? "Authenticating..."
                  : mode === "login"
                  ? "Sign In to Vault"
                  : "Create Vault Account"}
              </button>
            </form>

            <div className="mt-4 text-center text-xs text-slate-400">
              {mode === "login" ? (
                <>
                  New to VaultMatch?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("register")}
                    className="text-cyan-400 hover:text-cyan-300 font-medium"
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already registered?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("login")}
                    className="text-cyan-400 hover:text-cyan-300 font-medium"
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
