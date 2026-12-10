import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  Award,
  Bell,
  Building2,
  CheckCircle2,
  FlaskConical,
  KeyRound,
  LogIn,
  LogOut,
  MapPin,
  PackageCheck,
  PlusCircle,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { ITEM_CATEGORIES } from '@shared/schema';
import type { PublicVaultItemDTO } from '@shared/security';
import { ENVIRONMENT_LIST, getVenueEnvironment, type EnvironmentId } from '@shared/venues';
import { AuthModal } from './components/AuthModal';
import { ClaimGatekeeperModal } from './components/ClaimGatekeeperModal';
import { ConfidenceRing } from './components/ConfidenceRing';
import { VaultItemCard } from './components/VaultItemCard';
import { VenueMap } from './components/VenueMap';
import {
  vaultApi,
  type AuthUser,
  type EnrichedMatch,
  type TelemetryResponse,
} from './lib/api';

const ReportFoundView = lazy(() => import('./views/ReportFoundView'));
const ReportLostView = lazy(() => import('./views/ReportLostView'));
const RecoveryHubView = lazy(() => import('./views/RecoveryHubView'));
const SecurityAdminView = lazy(() => import('./views/SecurityAdminView'));
const QADashboardView = lazy(() => import('./views/QADashboardView'));

type ActiveTab =
  | 'overview'
  | 'report-found'
  | 'report-lost'
  | 'recovery-hub'
  | 'security-desk'
  | 'qa-tests';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [environmentId, setEnvironmentId] = useState<EnvironmentId>('campus');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [items, setItems] = useState<PublicVaultItemDTO[]>([]);
  const [telemetryData, setTelemetryData] = useState<TelemetryResponse | null>(null);
  const [matches, setMatches] = useState<EnrichedMatch[]>([]);
  const [unreadMatches, setUnreadMatches] = useState(0);
  const [bellOpen, setBellOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [claimTarget, setClaimTarget] = useState<PublicVaultItemDTO | null>(null);
  const [recoveryFocusItemId, setRecoveryFocusItemId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const activeEnv = useMemo(() => getVenueEnvironment(environmentId), [environmentId]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (!bellOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBellOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bellOpen]);

  const refreshWorkspace = useCallback(
    async (envId: EnvironmentId, currentUser: AuthUser | null) => {
      const [itemsRes, telemetryRes, matchesRes] = await Promise.allSettled([
        vaultApi.listItems({ environmentId: envId }),
        vaultApi.getTelemetry(envId),
        currentUser ? vaultApi.getMatches() : Promise.resolve({ matches: [], unreadCount: 0 }),
      ]);

      if (itemsRes.status === 'fulfilled') {
        setItems(itemsRes.value.items);
      }
      if (telemetryRes.status === 'fulfilled') {
        setTelemetryData(telemetryRes.value);
      }
      if (matchesRes.status === 'fulfilled') {
        setMatches(matchesRes.value.matches);
        setUnreadMatches(matchesRes.value.unreadCount);
      }
    },
    [],
  );

  useEffect(() => {
    let mounted = true;
    vaultApi
      .getMe()
      .then((res) => {
        if (!mounted) return;
        setUser(res.user);
        void refreshWorkspace(environmentId, res.user);
      })
      .catch(() => {
        if (mounted) {
          void refreshWorkspace(environmentId, null);
        }
      });
    return () => {
      mounted = false;
    };
  }, [environmentId, refreshWorkspace]);

  const handleEnvironmentSwitch = useCallback(
    (nextEnv: EnvironmentId) => {
      setEnvironmentId(nextEnv);
      showToast(`Switched deployment venue to ${getVenueEnvironment(nextEnv).name}`);
    },
    [showToast],
  );

  const handleQuickDemoSwitch = useCallback(
    async (role: 'USER' | 'ADMIN') => {
      try {
        const res = await vaultApi.demoLogin(role);
        setUser(res.user);
        await refreshWorkspace(environmentId, res.user);
        showToast(
          role === 'ADMIN'
            ? `Signed in as Security Admin (${res.user.name})`
            : `Signed in as Demo Student (${res.user.name})`,
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to switch demo role.');
      }
    },
    [environmentId, refreshWorkspace, showToast],
  );

  const handleLogout = useCallback(async () => {
    await vaultApi.logout().catch(() => undefined);
    setUser(null);
    setMatches([]);
    setUnreadMatches(0);
    await refreshWorkspace(environmentId, null);
    showToast('Signed out cleanly.');
  }, [environmentId, refreshWorkspace, showToast]);

  const handleClaimClick = useCallback(
    (item: PublicVaultItemDTO) => {
      if (!user) {
        setAuthModalOpen(true);
        showToast('Please sign in or use 1-Click Demo Student to verify ownership.');
        return;
      }
      setClaimTarget(item);
    },
    [user, showToast],
  );

  const handleRecoveryClick = useCallback((item: PublicVaultItemDTO) => {
    setRecoveryFocusItemId(item.id);
    setActiveTab('recovery-hub');
  }, []);

  const handleMarkMatchRead = useCallback(
    async (matchId: string) => {
      try {
        await vaultApi.markMatchRead(matchId);
        setMatches((prev) =>
          prev.map((m) => (m.id === matchId ? { ...m, notified: true } : m)),
        );
        setUnreadMatches((prev) => Math.max(0, prev - 1));
      } catch {
        // Ignore transient notification read error
      }
    },
    [],
  );

  const filteredItems = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (
        q &&
        !item.publicSummary.toLowerCase().includes(q) &&
        !item.zoneName.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, categoryFilter, statusFilter, deferredSearch]);

  const telemetry = telemetryData?.telemetry;
  const geminiConfigured = telemetryData?.system.geminiConfigured ?? false;

  const navTabs: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof ShieldCheck;
  }> = [
    { id: 'overview', label: 'Overview & Vault', icon: ShieldCheck },
    { id: 'report-found', label: 'Report Found', icon: PlusCircle },
    { id: 'report-lost', label: 'Report Lost', icon: Search },
    { id: 'recovery-hub', label: 'Recovery Hub', icon: KeyRound },
    { id: 'security-desk', label: 'Security Desk', icon: Shield },
    { id: 'qa-tests', label: 'QA Tests', icon: FlaskConical },
  ];

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-cyan-400 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-950"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#070B14]/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-400 flex items-center justify-center text-slate-950 shadow-lg shadow-cyan-500/20">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-slate-100 leading-none">
                VaultMatch <span className="text-cyan-400">AI</span>
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                Blind-Match &amp; 4-Agent Gatekeeper
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0F172A] px-2.5 py-1.5">
              <Building2 className="h-4 w-4 text-cyan-400 shrink-0" aria-hidden="true" />
              <label htmlFor="env-switcher" className="sr-only">
                Deployment Environment
              </label>
              <select
                id="env-switcher"
                value={environmentId}
                onChange={(e) => handleEnvironmentSwitch(e.target.value as EnvironmentId)}
                className="bg-transparent text-xs font-semibold text-slate-100 focus-visible:outline-none"
              >
                {ENVIRONMENT_LIST.map((env) => (
                  <option key={env.id} value={env.id} className="bg-[#0F172A] text-slate-100">
                    {env.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((prev) => !prev)}
                aria-label={`Match notifications (${unreadMatches} unread)`}
                aria-expanded={bellOpen}
                className="relative rounded-xl border border-slate-700 bg-[#0F172A] p-2 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadMatches > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 h-5 min-w-[20px] rounded-full bg-emerald-400 px-1 text-[11px] font-bold text-slate-950 flex items-center justify-center">
                    {unreadMatches}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div
                  role="region"
                  aria-label="Agent 2 match notifications"
                  className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-700 bg-[#0F172A] p-4 shadow-2xl z-50 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                      Agent 2 Match Alerts (&ge; 65%)
                    </h2>
                    <button
                      type="button"
                      onClick={() => setBellOpen(false)}
                      className="text-xs text-slate-300 hover:text-slate-100"
                    >
                      Close
                    </button>
                  </div>
                  {!user ? (
                    <p className="text-xs text-slate-300">
                      Sign in to view personalized match notifications.
                    </p>
                  ) : matches.length === 0 ? (
                    <p className="text-xs text-slate-300">No active match alerts yet.</p>
                  ) : (
                    <ul className="space-y-2 max-h-64 overflow-y-auto">
                      {matches.map((match) => (
                        <li
                          key={match.id}
                          className={`rounded-xl border p-2.5 text-xs space-y-1.5 ${
                            match.notified
                              ? 'border-slate-800 bg-[#0B1220]'
                              : 'border-emerald-500/40 bg-emerald-950/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-100">
                              {match.foundItem?.publicSummary ?? 'Matched Vault Item'}
                            </span>
                            <ConfidenceRing score={match.totalScore} size={38} />
                          </div>
                          <p className="text-[11px] text-slate-300">{match.rationale}</p>
                          <div className="flex items-center justify-between gap-2">
                            {match.foundItem && match.foundItem.status === 'VAULTED' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setBellOpen(false);
                                  handleClaimClick(match.foundItem!);
                                }}
                                className="text-[11px] font-semibold text-cyan-300 hover:underline"
                              >
                                Verify Ownership →
                              </button>
                            )}
                            {!match.notified && (
                              <button
                                type="button"
                                onClick={() => handleMarkMatchRead(match.id)}
                                className="text-[11px] text-slate-300 hover:text-slate-100 ml-auto"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="hidden md:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleQuickDemoSwitch('USER')}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  user?.role === 'USER'
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-[#0F172A] text-slate-200 hover:border-cyan-500/50'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Demo Student
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemoSwitch('ADMIN')}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  user?.role === 'ADMIN'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-[#0F172A] text-slate-200 hover:border-amber-500/50'
                }`}
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Security Admin
              </button>
            </div>

            {user ? (
              <div className="flex items-center gap-2">
                <span className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  {user.karma} Karma
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label={`Sign out ${user.name}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{user.name}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Sign In
              </button>
            )}
          </div>
        </div>

        <nav aria-label="Primary navigation" className="border-t border-slate-800/80 bg-[#0B1220]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 flex items-center gap-1.5 overflow-x-auto py-2">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    isActive
                      ? 'bg-cyan-500 text-slate-950 shadow-sm'
                      : 'text-slate-200 hover:bg-slate-800/80 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {!geminiConfigured && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-cyan-500/30 bg-cyan-950/30 px-4 py-2 text-center text-xs text-cyan-200"
        >
          <Sparkles className="inline h-3.5 w-3.5 mr-1.5 text-cyan-300" aria-hidden="true" />
          <strong>Deterministic AI Simulation Engine Active:</strong> Set{' '}
          <code className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-cyan-100">
            GEMINI_API_KEY
          </code>{' '}
          in <code className="rounded bg-slate-900 px-1.5 py-0.5 font-mono">.env</code> to enable
          live <code className="font-mono">gemini-2.5-flash</code> multimodal inference.
        </div>
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-cyan-500/50 bg-[#0F172A] px-4 py-3 text-xs font-medium text-slate-100 shadow-2xl flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 space-y-6 focus:outline-none">
        {activeTab === 'overview' && (
          <>
            <section aria-labelledby="telemetry-heading" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 id="telemetry-heading" className="text-xl font-bold text-slate-100">
                    {activeEnv.name} · Live Blind-Vault Telemetry
                  </h2>
                  <p className="text-xs text-slate-300">
                    {activeEnv.subtitle} · 6 Monitored Zones · Zero-Knowledge Public DTO Enforcement
                  </p>
                </div>
                <span className="rounded-full border border-slate-700 bg-[#0F172A] px-3 py-1 text-xs text-slate-200">
                  DB Engine: <strong className="text-cyan-300">{telemetryData?.system.dbMode ?? 'memory'}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-4 space-y-1">
                  <p className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <PackageCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    Items Found &amp; Delivered Successfully
                  </p>
                  <p className="text-2xl font-extrabold text-slate-100">
                    {telemetry?.itemsDelivered ?? 0}{' '}
                    <span className="text-sm font-medium text-slate-300">
                      / {telemetry?.totalFound ?? 0} ({telemetry?.deliveryRatePercent ?? 0}%)
                    </span>
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-4 space-y-1">
                  <p className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                    Lost Items Received Back
                  </p>
                  <p className="text-2xl font-extrabold text-slate-100">
                    {telemetry?.lostItemsReceivedBack ?? 0}{' '}
                    <span className="text-sm font-medium text-slate-300">
                      / {telemetry?.totalLostReports ?? 0} reports
                    </span>
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-4 space-y-1">
                  <p className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    Active Sealed Vault Items
                  </p>
                  <p className="text-2xl font-extrabold text-slate-100">
                    {telemetry?.activeVaultedCount ?? 0}
                    <span className="text-sm font-medium text-slate-300 ml-1.5">awaiting owner</span>
                  </p>
                </div>

                <div className="rounded-2xl border border-cyan-500/30 bg-[#0F172A] p-4 space-y-1">
                  <p className="text-xs font-medium text-cyan-200 flex items-center gap-1.5">
                    <Award className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                    Personal Recovery Summary
                  </p>
                  {user ? (
                    <p className="text-xs text-slate-200 pt-1 leading-relaxed">
                      Found: <strong>{telemetry?.personal.itemsIFound ?? 0}</strong> · Delivered:{' '}
                      <strong className="text-emerald-300">
                        {telemetry?.personal.foundAndDelivered ?? 0}
                      </strong>{' '}
                      · Received:{' '}
                      <strong className="text-cyan-300">
                        {telemetry?.personal.lostItemsReceived ?? 0}
                      </strong>
                    </p>
                  ) : (
                    <p className="text-xs text-slate-300 pt-1">
                      Sign in or choose Demo Student to view personal stats.
                    </p>
                  )}
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <section aria-labelledby="vault-catalog-heading" className="lg:col-span-8 space-y-4">
                <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-4 flex flex-col sm:flex-row gap-3">
                  <div className="flex-1">
                    <label htmlFor="vault-search" className="sr-only">
                      Search vaulted items
                    </label>
                    <input
                      id="vault-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search generic summaries, zones, or categories..."
                      className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-slate-100 placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    />
                  </div>
                  <div>
                    <label htmlFor="vault-category-filter" className="sr-only">
                      Filter by category
                    </label>
                    <select
                      id="vault-category-filter"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      <option value="ALL">All Categories</option>
                      {ITEM_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="vault-status-filter" className="sr-only">
                      Filter by status
                    </label>
                    <select
                      id="vault-status-filter"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="VAULTED">Sealed in Vault</option>
                      <option value="CLAIM_IN_PROGRESS">Claim Approved</option>
                      <option value="RECOVERED">Recovered</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <h2 id="vault-catalog-heading" className="text-lg font-bold text-slate-100">
                    Blind-Vault Public Catalog ({filteredItems.length})
                  </h2>
                  <span className="text-xs text-slate-300">
                    Raw PII &amp; hidden clues stripped server-side
                  </span>
                </div>

                {filteredItems.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-8 text-center text-sm text-slate-300">
                    No vault items match your current filter in {activeEnv.name}.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredItems.map((item) => (
                      <VaultItemCard
                        key={item.id}
                        item={item}
                        currentUserId={user?.id}
                        onClaimClick={handleClaimClick}
                        onRecoveryClick={handleRecoveryClick}
                      />
                    ))}
                  </div>
                )}
              </section>

              <aside aria-label="Venue Spatial Radar" className="lg:col-span-4 space-y-4">
                <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-4 space-y-3">
                  <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                    {activeEnv.name} Spatial Radar
                  </h2>
                  <VenueMap
                    environmentId={environmentId}
                    items={filteredItems}
                    heightClass="h-72"
                    ariaLabel={`${activeEnv.name} map with 6 security zones and found items`}
                  />
                  <div className="space-y-1.5 pt-1">
                    <p className="text-xs font-semibold text-slate-200">
                      Monitored Safe Handoff Desks:
                    </p>
                    <ul className="space-y-1 text-xs text-slate-300">
                      {activeEnv.zones.map((z) => (
                        <li key={z.id} className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-200">{z.name}</span>
                          <span className="text-[11px] text-cyan-300 truncate">
                            {z.securityDesk}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </aside>
            </div>
          </>
        )}

        {activeTab !== 'overview' && (
          <Suspense
            fallback={
              <div role="status" aria-live="polite" className="py-16 text-center text-sm text-slate-300">
                Loading VaultMatch AI module...
              </div>
            }
          >
            {activeTab === 'report-found' && (
              <ReportFoundView
                environmentId={environmentId}
                isAuthenticated={Boolean(user)}
                onRequireAuth={() => setAuthModalOpen(true)}
                onItemCreated={(summary, matchesCount) => {
                  void refreshWorkspace(environmentId, user);
                  showToast(
                    `Sealed "${summary}" in Blind Vault (${matchesCount} owner match alert(s) dispatched).`,
                  );
                }}
              />
            )}

            {activeTab === 'report-lost' && (
              <ReportLostView
                environmentId={environmentId}
                isAuthenticated={Boolean(user)}
                onRequireAuth={() => setAuthModalOpen(true)}
                onLostReported={(matchesCount) => {
                  void refreshWorkspace(environmentId, user);
                  showToast(`Lost report logged. Agent 2 found ${matchesCount} match(es) >= 65%.`);
                }}
              />
            )}

            {activeTab === 'recovery-hub' && (
              <RecoveryHubView
                user={user}
                items={items}
                ledger={telemetryData?.ledger ?? []}
                initialSelectedItemId={recoveryFocusItemId}
                onRequireAuth={() => setAuthModalOpen(true)}
                onHandoverComplete={() => {
                  void refreshWorkspace(environmentId, user);
                  vaultApi.getMe().then((r) => setUser(r.user)).catch(() => undefined);
                }}
              />
            )}

            {activeTab === 'security-desk' && (
              <SecurityAdminView
                environmentId={environmentId}
                user={user}
                onSwitchToAdmin={() => handleQuickDemoSwitch('ADMIN')}
                onRefreshGlobal={() => void refreshWorkspace(environmentId, user)}
              />
            )}

            {activeTab === 'qa-tests' && <QADashboardView />}
          </Suspense>
        )}
      </main>

      <footer className="border-t border-slate-800 bg-[#0B1220] py-5 px-4 sm:px-6 text-xs text-slate-300">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            <strong>VaultMatch AI</strong> · Privacy-First 4-Agent Lost &amp; Found Architecture
          </p>
          <p>WCAG 2.1 AA Compliant · Zero-Knowledge Public DTOs · Drizzle PostgreSQL + Gemini 2.5</p>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          void refreshWorkspace(environmentId, loggedInUser);
          showToast(`Signed in as ${loggedInUser.name}`);
        }}
      />

      <ClaimGatekeeperModal
        item={claimTarget}
        onClose={() => setClaimTarget(null)}
        onApproved={(approvedItemId) => {
          void refreshWorkspace(environmentId, user);
          setRecoveryFocusItemId(approvedItemId);
          showToast('Ownership APPROVED by Agent 3! Recovery Pass & Masked Chat unlocked.');
        }}
      />
    </div>
  );
}
