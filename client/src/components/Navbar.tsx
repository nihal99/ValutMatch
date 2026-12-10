import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Shield,
  Search,
  MapPin,
  PlusCircle,
  MessageSquareLock,
  ShieldAlert,
  Award,
  LogOut,
  LogIn,
  Menu,
  X,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export function Navbar() {
  const { user, aiConfigured, setAuthModalOpen, logout } = useAuth();
  const { notify } = useToast();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: "/vault", label: "Blind Vault", icon: Shield },
    { to: "/report-found", label: "Report Found", icon: PlusCircle },
    { to: "/report-lost", label: "Report Lost", icon: Search },
    { to: "/map", label: "Hotspot Map", icon: MapPin },
    { to: "/recovery", label: "Recovery Hub", icon: MessageSquareLock },
  ];

  if (user?.role === "admin") {
    navItems.push({ to: "/admin", label: "Security Desk", icon: ShieldAlert });
  }

  const handleLogout = async () => {
    await logout();
    notify("Signed out safely.", "info");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070B14]/85 backdrop-blur-xl">
      {!aiConfigured && (
        <div className="bg-amber-500/10 border-b border-amber-500/25 px-4 py-1.5 text-center text-xs text-amber-200 flex items-center justify-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            <strong>AI Simulation Mode Active:</strong> Add{" "}
            <code className="px-1.5 py-0.5 rounded bg-black/40 font-mono text-amber-300">
              GEMINI_API_KEY
            </code>{" "}
            to <code className="font-mono">.env</code> for live Gemini 2.5 Flash multimodal vision &amp; grading.
          </span>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 p-[1px] shadow-lg shadow-indigo-500/20">
            <div className="w-full h-full rounded-[11px] bg-[#070B14] flex items-center justify-center">
              <Shield className="w-5 h-5 text-cyan-400" />
            </div>
          </div>
          <div>
            <span className="font-bold text-base tracking-tight text-white">
              VaultMatch <span className="text-cyan-400">AI</span>
            </span>
            <span className="hidden sm:block text-[10px] uppercase tracking-widest text-slate-400">
              Blind-Match Gatekeeper
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  active
                    ? "bg-indigo-600/20 text-cyan-300 border border-indigo-500/30"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Controls */}
        <div className="flex items-center gap-2.5">
          {user ? (
            <div className="flex items-center gap-2.5">
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-medium">
                <Award className="w-3.5 h-3.5" />
                <span>{user.karmaPoints} Karma</span>
              </div>
              <div className="hidden md:block text-right">
                <div className="text-xs font-semibold text-white leading-tight">
                  {user.displayName}
                </div>
                <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                  {user.role === "admin" ? "Security Desk" : "Verified Member"}
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setAuthModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-indigo-600/25 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In / Demo</span>
            </button>
          )}

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 rounded-lg bg-white/5 text-slate-300 hover:text-white"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#070B14] px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`px-3 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${
                  active
                    ? "bg-indigo-600/20 text-cyan-300 border border-indigo-500/30"
                    : "text-slate-300 hover:bg-white/5"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}
